import {
  normalizeIndianPhone,
  type CustomerAddressCreateRequest,
  type CustomerAddressDto,
  type CustomerAddressListResponse,
  type CustomerAddressUpdateRequest,
  type CustomerAuthSessionResponse,
  type CustomerEmailOtpSendRequest,
  type CustomerEmailOtpVerifyRequest,
  type CustomerEmailRegisterRequest,
  type CustomerOtpSendRequest,
  type CustomerOtpSendResponse,
  type CustomerOtpVerifyRequest,
  type CustomerPasswordLoginRequest,
  type CustomerProfile,
  type CustomerUpdateProfileRequest,
  type WishlistAddRequest,
  type WishlistItemDto,
  type WishlistListQuery,
  type WishlistPageResponse
} from "@silver/api-contracts";
import type { WorkerBindings } from "../../bindings";
import type { CoreDb } from "../../db/core-client";
import { sha256Hex } from "../../lib/audit-chain";
import {
  computeActiveBlindIndex,
  computeCandidateBlindIndexes,
  encryptPii,
  hashPassword,
  loadKeyring,
  needsReencryption,
  signJwt,
  verifyPassword,
  type ParsedKeyring
} from "../../lib/crypto-keyring";
import { decodeKeysetCursor, encodeKeysetCursor } from "../../lib/cursor";
import { AppError } from "../../lib/errors";
import {
  issueRefreshTokenFamily,
  revokeRefreshFamilyByToken,
  rotateRefreshToken
} from "../../lib/refresh-tokens";
import { writeSecurityEvent } from "../../lib/security-events";
import { mergeGuestCartIntoCustomerCart } from "../cart/service";
import { dispatchOutboxMessage } from "../notifications/outbox.service";
import { mapProductCard } from "../catalogue/mapper";
import {
  getActiveRateSnapshot,
  getLatestRateSnapshot,
  getTaxSchedule
} from "../pricing/repository";
import { RateLimitLockedError } from "../staff/service";
import {
  customerAddressAad,
  customerFieldAad,
  decryptCustomerAddress,
  decryptCustomerProfile,
  mapWishlistItem,
  type EncryptedAddressPayload
} from "./mapper";
import {
  findActiveProductForWishlist,
  findAddressByIdForCustomer,
  findCustomerByEmailHashes,
  findCustomerById,
  findCustomerByPhoneHashes,
  findWishlistEntry,
  listAddressesForCustomer,
  listWishlistPageRows,
  lookupPincodeGeo,
  type CustomerRow
} from "./repository";

const ACCESS_TOKEN_TTL_SECONDS = 900; // 15 minutes
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_FAILURES = 5;
const AUTH_LOCKOUT_MS = 15 * 60 * 1000;
const OTP_MAX_SENDS_IN_WINDOW = 5;

const DUMMY_TIMING_HASH =
  "pbkdf2_sha256$1000$qlWqVapVqlWqVapVqlWqVQ$Rwesg1s89vVh_vBTiZqztulodNHpjjWbDkQSn05-nEs";

const PHONE_BLIND_DOMAIN = "customer-phone";
const EMAIL_BLIND_DOMAIN = "customer-email";

/** Unbiased 6-digit random OTP (`100000`..`999999`) via rejection sampling. */
function generateSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  const maxUnbiased = Math.floor(0x1_0000_0000 / 900_000) * 900_000;
  for (;;) {
    crypto.getRandomValues(buf);
    const val = buf[0]!;
    if (val < maxUnbiased) {
      return String(100_000 + (val % 900_000));
    }
  }
}

async function computeOtpHash(
  phone: string,
  challengeId: string,
  otpCode: string
): Promise<string> {
  return sha256Hex(`silver:customer-otp:v1:${phone}:${challengeId}:${otpCode}`);
}

async function customerLimiterKey(identifier: string): Promise<string> {
  const digest = await sha256Hex(`silver:customer-limiter:v1:${identifier}`);
  return `customer-auth:${digest.slice(0, 32)}`;
}

async function requireActiveCustomerRow(
  db: CoreDb,
  customerId: string
): Promise<CustomerRow> {
  const row = await findCustomerById(db, customerId);
  if (!row || row.isActive !== 1) {
    throw new AppError(401, "UNAUTHORIZED", "Customer account is inactive");
  }
  return row;
}

async function maybeLazyReencryptCustomerRow(args: {
  readonly coreD1: D1Database;
  readonly keyring: ParsedKeyring;
  readonly row: CustomerRow;
  readonly profile: CustomerProfile;
  readonly plainPan: string | null;
  readonly nowMs: number;
}): Promise<void> {
  const activePrefix = `${args.keyring.activeKid}.`;
  const staleHash =
    !args.row.phoneHash.startsWith(activePrefix) ||
    (args.row.emailHash !== null &&
      !args.row.emailHash.startsWith(activePrefix));
  const staleEnc =
    needsReencryption(args.keyring, args.row.phoneEnc) ||
    needsReencryption(args.keyring, args.row.fullNameEnc) ||
    (args.row.emailEnc !== null &&
      needsReencryption(args.keyring, args.row.emailEnc)) ||
    (args.row.panEnc !== null &&
      needsReencryption(args.keyring, args.row.panEnc));

  if (!staleHash && !staleEnc) {
    return;
  }

  const [phoneHash, emailHash, phoneEnc, fullNameEnc, emailEnc, panEnc] =
    await Promise.all([
      computeActiveBlindIndex(
        args.keyring,
        PHONE_BLIND_DOMAIN,
        args.profile.phone
      ),
      args.profile.email
        ? computeActiveBlindIndex(
            args.keyring,
            EMAIL_BLIND_DOMAIN,
            args.profile.email
          )
        : Promise.resolve(null),
      encryptPii(
        args.keyring,
        args.profile.phone,
        customerFieldAad(args.row.id, "phone")
      ),
      encryptPii(
        args.keyring,
        args.profile.fullName,
        customerFieldAad(args.row.id, "full_name")
      ),
      args.profile.email
        ? encryptPii(
            args.keyring,
            args.profile.email,
            customerFieldAad(args.row.id, "email")
          )
        : Promise.resolve(null),
      args.plainPan
        ? encryptPii(
            args.keyring,
            args.plainPan,
            customerFieldAad(args.row.id, "pan")
          )
        : Promise.resolve(null)
    ]);

  await args.coreD1
    .prepare(
      `UPDATE customers
       SET phone_hash = ?, email_hash = ?, phone_enc = ?, email_enc = ?,
           full_name_enc = ?, pan_enc = ?, updated_at_ms = ?
       WHERE id = ?`
    )
    .bind(
      phoneHash,
      emailHash,
      phoneEnc,
      emailEnc,
      fullNameEnc,
      panEnc,
      args.nowMs,
      args.row.id
    )
    .run();
}

export async function sendCustomerOtp(args: {
  readonly env: WorkerBindings;
  readonly input: CustomerOtpSendRequest;
  readonly rawIp?: string | null;
  readonly nowMs?: number;
}): Promise<CustomerOtpSendResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const normalizedPhone = normalizeIndianPhone(args.input.phone);
  if (args.rawIp?.trim()) {
    const ipHash = (await sha256Hex(`silver:ip:${args.rawIp.trim()}`)).slice(
      0,
      32
    );
    const ipOtpLimiter = args.env.AUTH_RATE_LIMITER_DO.getByName(
      `ip-otp:${ipHash}`
    );
    const ipBudget = await ipOtpLimiter.consumeRateBudget({
      nowMs,
      windowMs: AUTH_WINDOW_MS,
      maxRequests: 15
    });
    if (!ipBudget.ok) {
      throw new RateLimitLockedError(ipBudget.retryAfterSeconds);
    }
  }
  const limiterStub = args.env.AUTH_RATE_LIMITER_DO.getByName(
    await customerLimiterKey(normalizedPhone)
  );

  const otpCode = generateSixDigitOtp();
  const challengeId = `otp_${crypto.randomUUID()}`;
  const otpHash = await computeOtpHash(normalizedPhone, challengeId, otpCode);

  const issued = await limiterStub.issueOtpChallenge({
    challengeId,
    otpHash,
    nowMs,
    ttlMs: OTP_TTL_MS,
    sendWindowMs: AUTH_WINDOW_MS,
    maxSendsInWindow: OTP_MAX_SENDS_IN_WINDOW,
    cooldownMs: 30_000
  });

  if (!issued.ok) {
    throw new RateLimitLockedError(issued.retryAfterSeconds);
  }

  // Enqueue encrypted SMS_DLT outbox entry in DB_OPS_AUDIT (non-blocking local SQLite write, zero external HTTP call!)
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const outboxId = `ntf_${crypto.randomUUID()}`;
  const [recipientEnc, payloadJsonEnc] = await Promise.all([
    encryptPii(keyring, normalizedPhone, `outbox:${outboxId}:recipient`),
    encryptPii(
      keyring,
      JSON.stringify({ otpCode, expiresInMinutes: 5 }),
      `outbox:${outboxId}:payload`
    )
  ]);

  await args.env.DB_OPS_AUDIT.prepare(
    `INSERT INTO notification_outbox (
      id, channel, template_code, recipient_enc, payload_json_enc,
      dedupe_key, status, attempt_count, next_attempt_at_ms, last_error, sent_at_ms, created_at_ms
    ) VALUES (?, 'SMS_DLT', 'CUSTOMER_LOGIN_OTP', ?, ?, ?, 'PENDING', 0, ?, NULL, NULL, ?)`
  )
    .bind(
      outboxId,
      recipientEnc,
      payloadJsonEnc,
      `otp:${challengeId}`,
      nowMs,
      nowMs
    )
    .run();

  const includeDevCode = args.env.ENVIRONMENT === "test";

  return {
    challengeId,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    ...(includeDevCode ? { devOtpCode: otpCode } : {})
  };
}

export async function verifyCustomerOtp(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly input: CustomerOtpVerifyRequest;
  readonly fallbackGuestCartToken?: string;
  readonly requestId: string;
  readonly rawIp: string | null;
  readonly nowMs?: number;
}): Promise<CustomerAuthSessionResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const normalizedPhone = normalizeIndianPhone(args.input.phone);
  const limiterStub = args.env.AUTH_RATE_LIMITER_DO.getByName(
    await customerLimiterKey(normalizedPhone)
  );

  const candidateOtpHash = await computeOtpHash(
    normalizedPhone,
    args.input.challengeId,
    args.input.otpCode
  );
  const verified = await limiterStub.verifyOtpChallenge({
    challengeId: args.input.challengeId,
    candidateOtpHash,
    nowMs,
    windowMs: AUTH_WINDOW_MS,
    maxFailures: AUTH_MAX_FAILURES,
    lockoutMs: AUTH_LOCKOUT_MS
  });

  if (!verified.ok) {
    if (verified.justLocked) {
      await writeSecurityEvent(args.env.DB_OPS_AUDIT, {
        eventKind: "BRUTE_FORCE_LOCKOUT",
        severity: "HIGH",
        rawIp: args.rawIp,
        route: "/v1/auth/customer/otp/verify",
        requestId: args.requestId,
        nowMs,
        details: { recentFailures: verified.recentFailures }
      });
    }
    if (verified.reason === "LOCKED") {
      throw new RateLimitLockedError(verified.retryAfterSeconds);
    }
    throw new AppError(401, "UNAUTHORIZED", "Invalid or expired OTP code");
  }

  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const candidatePhoneHashes = await computeCandidateBlindIndexes(
    keyring,
    PHONE_BLIND_DOMAIN,
    normalizedPhone
  );
  let customerRow = await findCustomerByPhoneHashes(
    args.db,
    candidatePhoneHashes
  );
  let isNewCustomer = false;

  if (!customerRow) {
    isNewCustomer = true;
    const normalizedEmail = args.input.email
      ? args.input.email.trim().toLowerCase()
      : null;

    if (normalizedEmail) {
      const emailCandidates = await computeCandidateBlindIndexes(
        keyring,
        EMAIL_BLIND_DOMAIN,
        normalizedEmail
      );
      if (await findCustomerByEmailHashes(args.db, emailCandidates)) {
        throw new AppError(
          409,
          "CONFLICT",
          "Email address is already linked to another account"
        );
      }
    }

    customerRow = await insertCustomerRow({
      env: args.env,
      db: args.db,
      keyring,
      phoneValue: normalizedPhone,
      email: normalizedEmail,
      fullName: args.input.fullName?.trim() || "Silver Patron",
      password: args.input.password,
      nowMs
    });
  } else if (customerRow.isActive !== 1) {
    throw new AppError(401, "UNAUTHORIZED", "Customer account is inactive");
  }

  return issueCustomerSession({
    env: args.env,
    db: args.db,
    keyring,
    customerRow,
    isNewCustomer,
    rawGuestToken: args.input.guestCartToken?.trim() || args.fallbackGuestCartToken,
    nowMs
  });
}

export async function loginCustomerWithPassword(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly input: CustomerPasswordLoginRequest;
  readonly fallbackGuestCartToken?: string;
  readonly requestId: string;
  readonly rawIp: string | null;
  readonly nowMs?: number;
}): Promise<CustomerAuthSessionResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const rawIdentifier = args.input.identifier.trim();
  const isEmail = rawIdentifier.includes("@");
  const normalizedIdentifier = isEmail
    ? rawIdentifier.toLowerCase()
    : /^(?:\+91)?[6-9][0-9]{9}$/.test(rawIdentifier)
      ? normalizeIndianPhone(rawIdentifier)
      : rawIdentifier;

  const limiterStub = args.env.AUTH_RATE_LIMITER_DO.getByName(
    await customerLimiterKey(normalizedIdentifier)
  );
  const ipHash = args.rawIp?.trim()
    ? (await sha256Hex(`silver:ip:${args.rawIp.trim()}`)).slice(0, 32)
    : null;
  const ipLimiter = ipHash
    ? args.env.AUTH_RATE_LIMITER_DO.getByName(`ip-cust-login:${ipHash}`)
    : null;
  const [lockStatus, ipLockStatus] = await Promise.all([
    limiterStub.getLockStatus(nowMs),
    ipLimiter ? ipLimiter.getLockStatus(nowMs) : Promise.resolve(null)
  ]);
  if (lockStatus.locked) {
    throw new RateLimitLockedError(lockStatus.retryAfterSeconds);
  }
  if (ipLockStatus?.locked) {
    throw new RateLimitLockedError(ipLockStatus.retryAfterSeconds);
  }

  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  let customerRow: CustomerRow | undefined;
  if (isEmail) {
    const emailHashes = await computeCandidateBlindIndexes(
      keyring,
      EMAIL_BLIND_DOMAIN,
      normalizedIdentifier
    );
    customerRow = await findCustomerByEmailHashes(args.db, emailHashes);
  } else if (/^\+91[6-9][0-9]{9}$/.test(normalizedIdentifier)) {
    const phoneHashes = await computeCandidateBlindIndexes(
      keyring,
      PHONE_BLIND_DOMAIN,
      normalizedIdentifier
    );
    customerRow = await findCustomerByPhoneHashes(args.db, phoneHashes);
  }

  const targetHash =
    customerRow && customerRow.isActive === 1 && customerRow.passwordHash
      ? customerRow.passwordHash
      : DUMMY_TIMING_HASH;
  const passwordMatches = await verifyPassword(args.input.password, targetHash);

  if (
    !customerRow ||
    customerRow.isActive !== 1 ||
    !customerRow.passwordHash ||
    !passwordMatches
  ) {
    const [afterFail, ipAfterFail] = await Promise.all([
      limiterStub.recordFailure({
        nowMs,
        windowMs: AUTH_WINDOW_MS,
        maxFailures: AUTH_MAX_FAILURES,
        lockoutMs: AUTH_LOCKOUT_MS
      }),
      ipLimiter
        ? ipLimiter.recordFailure({
            nowMs,
            windowMs: AUTH_WINDOW_MS,
            maxFailures: 20,
            lockoutMs: AUTH_LOCKOUT_MS
          })
        : Promise.resolve(null)
    ]);
    if (afterFail.locked || ipAfterFail?.locked) {
      await writeSecurityEvent(args.env.DB_OPS_AUDIT, {
        eventKind: "BRUTE_FORCE_LOCKOUT",
        severity: "HIGH",
        actorId: customerRow?.id ?? null,
        rawIp: args.rawIp,
        route: "/v1/auth/customer/password/login",
        requestId: args.requestId,
        nowMs,
        details: {
          recentFailures: Math.max(
            afterFail.recentFailures,
            ipAfterFail?.recentFailures ?? 0
          )
        }
      });
      throw new RateLimitLockedError(
        ipAfterFail?.locked
          ? ipAfterFail.retryAfterSeconds
          : afterFail.retryAfterSeconds
      );
    }
    throw new AppError(401, "UNAUTHORIZED", "Invalid credentials");
  }

  await limiterStub.reset();

  return issueCustomerSession({
    env: args.env,
    db: args.db,
    keyring,
    customerRow,
    isNewCustomer: false,
    rawGuestToken: args.input.guestCartToken?.trim() || args.fallbackGuestCartToken,
    nowMs
  });
}

export async function refreshCustomerSession(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly rawRefreshToken: string;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<CustomerAuthSessionResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const rotated = await rotateRefreshToken({
    coreD1: args.env.DB_CORE,
    opsD1: args.env.DB_OPS_AUDIT,
    actorType: "CUSTOMER",
    rawToken: args.rawRefreshToken,
    requestId: args.requestId,
    route: "/v1/auth/customer/refresh",
    nowMs
  });

  const customerRow = await requireActiveCustomerRow(args.db, rotated.actorId);
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const { profile } = await decryptCustomerProfile(keyring, customerRow);

  const accessToken = await signJwt(keyring, {
    sub: customerRow.id,
    aud: "silver:customer",
    ttlSeconds: ACCESS_TOKEN_TTL_SECONDS,
    nowEpochSeconds: Math.floor(nowMs / 1000)
  });

  return {
    accessToken,
    refreshToken: rotated.newRawToken,
    expiresInSeconds: ACCESS_TOKEN_TTL_SECONDS,
    isNewCustomer: false,
    customer: profile,
    cartMerge: { merged: false, mergedItemCount: 0, cartId: null }
  };
}

export async function logoutCustomerSession(
  env: Pick<WorkerBindings, "DB_CORE">,
  rawRefreshToken: string | undefined
): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }
  await revokeRefreshFamilyByToken(env.DB_CORE, rawRefreshToken);
}

export async function getCustomerProfile(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
}): Promise<CustomerProfile> {
  const row = await requireActiveCustomerRow(args.db, args.customerId);
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const { profile } = await decryptCustomerProfile(keyring, row);
  return profile;
}

export async function updateCustomerProfile(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly input: CustomerUpdateProfileRequest;
  readonly nowMs?: number;
}): Promise<CustomerProfile> {
  const nowMs = args.nowMs ?? Date.now();
  const row = await requireActiveCustomerRow(args.db, args.customerId);
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const { profile: current, plainPan: currentPan } =
    await decryptCustomerProfile(keyring, row);

  const nextFullName =
    args.input.fullName !== undefined
      ? args.input.fullName.trim()
      : current.fullName;
  const nextEmail =
    args.input.email === undefined
      ? current.email
      : args.input.email
        ? args.input.email.trim().toLowerCase()
        : null;
  const nextPan =
    args.input.pan === undefined
      ? currentPan
      : args.input.pan
        ? args.input.pan.trim().toUpperCase()
        : null;

  if (nextEmail && nextEmail !== current.email) {
    const emailCandidates = await computeCandidateBlindIndexes(
      keyring,
      EMAIL_BLIND_DOMAIN,
      nextEmail
    );
    const existing = await findCustomerByEmailHashes(args.db, emailCandidates);
    if (existing && existing.id !== row.id) {
      throw new AppError(
        409,
        "CONFLICT",
        "Email address is already linked to another account"
      );
    }
  }

  // Always re-encrypt under `keyring.activeKid` on update (`Standard D2` lazy key rotation)
  const [phoneHash, emailHash, phoneEnc, emailEnc, fullNameEnc, panEnc, pwHash] =
    await Promise.all([
      computeActiveBlindIndex(keyring, PHONE_BLIND_DOMAIN, current.phone),
      nextEmail
        ? computeActiveBlindIndex(keyring, EMAIL_BLIND_DOMAIN, nextEmail)
        : Promise.resolve(null),
      encryptPii(
        keyring,
        current.phone,
        customerFieldAad(row.id, "phone")
      ),
      nextEmail
        ? encryptPii(keyring, nextEmail, customerFieldAad(row.id, "email"))
        : Promise.resolve(null),
      encryptPii(
        keyring,
        nextFullName,
        customerFieldAad(row.id, "full_name")
      ),
      nextPan
        ? encryptPii(keyring, nextPan, customerFieldAad(row.id, "pan"))
        : Promise.resolve(null),
      args.input.password
        ? hashPassword(args.input.password)
        : Promise.resolve(row.passwordHash)
    ]);

  await args.env.DB_CORE.prepare(
    `UPDATE customers
     SET phone_hash = ?, email_hash = ?, phone_enc = ?, email_enc = ?,
         full_name_enc = ?, pan_enc = ?, password_hash = ?, updated_at_ms = ?
     WHERE id = ?`
  )
    .bind(
      phoneHash,
      emailHash,
      phoneEnc,
      emailEnc,
      fullNameEnc,
      panEnc,
      pwHash,
      nowMs,
      row.id
    )
    .run();

  const updated = await requireActiveCustomerRow(args.db, row.id);
  const { profile } = await decryptCustomerProfile(keyring, updated);
  return profile;
}

// ---------- Customer Addresses (SQL-Level Anti-IDOR) ----------

export async function listCustomerAddresses(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
}): Promise<CustomerAddressListResponse> {
  await requireActiveCustomerRow(args.db, args.customerId);
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const rows = await listAddressesForCustomer(args.db, args.customerId);
  const decrypted = await Promise.all(
    rows.map((r) => decryptCustomerAddress(keyring, r))
  );
  return { items: decrypted.map((d) => d.dto) };
}

export async function getCustomerAddressScoped(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly addressId: string;
}): Promise<CustomerAddressDto> {
  const row = await findAddressByIdForCustomer(
    args.db,
    args.addressId,
    args.customerId
  );
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Address not found");
  }
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const { dto } = await decryptCustomerAddress(keyring, row);
  return dto;
}

export async function createCustomerAddress(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly input: CustomerAddressCreateRequest;
  readonly nowMs?: number;
}): Promise<CustomerAddressDto> {
  const nowMs = args.nowMs ?? Date.now();
  await requireActiveCustomerRow(args.db, args.customerId);

  const pinGeo = await lookupPincodeGeo(args.db, args.input.pincode);
  const city = args.input.city?.trim() || pinGeo?.city;
  const stateCode = args.input.stateCode || pinGeo?.stateCode;
  if (!city || !stateCode) {
    throw new AppError(
      422,
      "UNPROCESSABLE_ENTITY",
      "City and stateCode are required when PIN is not in local directory"
    );
  }

  const existing = await listAddressesForCustomer(args.db, args.customerId);
  const makeDefault =
    args.input.isDefault === true || existing.length === 0 ? 1 : 0;

  const addressId = `addr_${crypto.randomUUID()}`;
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const payload: EncryptedAddressPayload = {
    recipientName: args.input.recipientName.trim(),
    recipientPhone: normalizeIndianPhone(args.input.recipientPhone),
    line1: args.input.line1.trim(),
    line2: args.input.line2?.trim() || null,
    landmark: args.input.landmark?.trim() || null
  };
  const payloadEnc = await encryptPii(
    keyring,
    JSON.stringify(payload),
    customerAddressAad(args.customerId, addressId)
  );

  const statements: D1PreparedStatement[] = [];
  if (makeDefault === 1 && existing.length > 0) {
    statements.push(
      args.env.DB_CORE.prepare(
        "UPDATE customer_addresses SET is_default = 0, updated_at_ms = ? WHERE customer_id = ?"
      ).bind(nowMs, args.customerId)
    );
  }
  statements.push(
    args.env.DB_CORE.prepare(
      `INSERT INTO customer_addresses (
        id, customer_id, label, pincode, state_code, city,
        address_payload_enc, is_default, created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      addressId,
      args.customerId,
      args.input.label.trim(),
      args.input.pincode,
      stateCode,
      city,
      payloadEnc,
      makeDefault,
      nowMs,
      nowMs
    )
  );

  await args.env.DB_CORE.batch(statements);
  return getCustomerAddressScoped({
    env: args.env,
    db: args.db,
    customerId: args.customerId,
    addressId
  });
}

export async function updateCustomerAddressScoped(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly addressId: string;
  readonly input: CustomerAddressUpdateRequest;
  readonly nowMs?: number;
}): Promise<CustomerAddressDto> {
  const nowMs = args.nowMs ?? Date.now();
  const row = await findAddressByIdForCustomer(
    args.db,
    args.addressId,
    args.customerId
  );
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Address not found");
  }

  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const { payload: currentPayload } = await decryptCustomerAddress(keyring, row);

  const nextPincode = args.input.pincode ?? row.pincode;
  let nextCity = args.input.city?.trim() ?? row.city;
  let nextStateCode = args.input.stateCode ?? row.stateCode;

  if (args.input.pincode && (!args.input.city || !args.input.stateCode)) {
    const pinGeo = await lookupPincodeGeo(args.db, args.input.pincode);
    if (pinGeo) {
      if (!args.input.city) nextCity = pinGeo.city;
      if (!args.input.stateCode) nextStateCode = pinGeo.stateCode;
    }
  }

  const nextPayload: EncryptedAddressPayload = {
    recipientName:
      args.input.recipientName?.trim() ?? currentPayload.recipientName,
    recipientPhone: args.input.recipientPhone
      ? normalizeIndianPhone(args.input.recipientPhone)
      : currentPayload.recipientPhone,
    line1: args.input.line1?.trim() ?? currentPayload.line1,
    line2:
      args.input.line2 === undefined
        ? currentPayload.line2
        : args.input.line2?.trim() || null,
    landmark:
      args.input.landmark === undefined
        ? currentPayload.landmark
        : args.input.landmark?.trim() || null
  };

  const payloadEnc = await encryptPii(
    keyring,
    JSON.stringify(nextPayload),
    customerAddressAad(args.customerId, row.id)
  );
  const nextLabel = args.input.label?.trim() ?? row.label;
  const nextDefault =
    args.input.isDefault === undefined
      ? row.isDefault
      : args.input.isDefault
        ? 1
        : 0;

  const statements: D1PreparedStatement[] = [];
  if (nextDefault === 1 && row.isDefault === 0) {
    statements.push(
      args.env.DB_CORE.prepare(
        "UPDATE customer_addresses SET is_default = 0, updated_at_ms = ? WHERE customer_id = ?"
      ).bind(nowMs, args.customerId)
    );
  }
  statements.push(
    args.env.DB_CORE.prepare(
      `UPDATE customer_addresses
       SET label = ?, pincode = ?, state_code = ?, city = ?,
           address_payload_enc = ?, is_default = ?, updated_at_ms = ?
       WHERE id = ? AND customer_id = ?`
    ).bind(
      nextLabel,
      nextPincode,
      nextStateCode,
      nextCity,
      payloadEnc,
      nextDefault,
      nowMs,
      row.id,
      args.customerId
    )
  );

  await args.env.DB_CORE.batch(statements);
  return getCustomerAddressScoped({
    env: args.env,
    db: args.db,
    customerId: args.customerId,
    addressId: row.id
  });
}

export async function deleteCustomerAddressScoped(args: {
  readonly env: WorkerBindings;
  readonly customerId: string;
  readonly addressId: string;
}): Promise<void> {
  const res = await args.env.DB_CORE.prepare(
    "DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?"
  )
    .bind(args.addressId, args.customerId)
    .run();

  if (res.meta.changes === 0) {
    throw new AppError(404, "NOT_FOUND", "Address not found");
  }
}

// ---------- Customer Wishlist (Keyset Cursor Paginated) ----------

export async function addToWishlist(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly input: WishlistAddRequest;
  readonly nowMs?: number;
}): Promise<WishlistItemDto> {
  const nowMs = args.nowMs ?? Date.now();
  await requireActiveCustomerRow(args.db, args.customerId);

  const product = await findActiveProductForWishlist(
    args.db,
    args.input.productId
  );
  if (!product) {
    throw new AppError(404, "NOT_FOUND", "Product not found");
  }

  let entry = await findWishlistEntry(
    args.db,
    args.customerId,
    args.input.productId
  );
  if (!entry) {
    const wishlistId = `wl_${crypto.randomUUID()}`;
    await args.env.DB_CORE.prepare(
      `INSERT INTO wishlist_items (id, customer_id, product_id, created_at_ms)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(customer_id, product_id) DO NOTHING`
    )
      .bind(wishlistId, args.customerId, args.input.productId, nowMs)
      .run();
    entry = await findWishlistEntry(
      args.db,
      args.customerId,
      args.input.productId
    );
  }
  if (!entry) {
    throw new AppError(500, "INTERNAL_ERROR", "Unexpected error");
  }

  const snapshot =
    (await getActiveRateSnapshot(args.db, nowMs)) ??
    (await getLatestRateSnapshot(args.db));
  if (!snapshot) {
    throw new AppError(
      503,
      "SERVICE_UNAVAILABLE",
      "Silver bullion rate snapshot is not initialised"
    );
  }
  const sched = await getTaxSchedule(args.db, product.hsnCode, nowMs);
  const gstBps = sched ? sched.igstBps : 300;
  const ratePerGram =
    product.purity === "999"
      ? snapshot.silver999PaisePerGram
      : product.purity === "990"
        ? snapshot.silver990PaisePerGram
        : snapshot.silver925PaisePerGram;

  const card = mapProductCard(product, ratePerGram, snapshot.id, gstBps);
  return mapWishlistItem({
    wishlistId: entry.id,
    productId: product.id,
    productCard: card,
    createdAtMs: entry.createdAtMs
  });
}

export async function removeFromWishlist(args: {
  readonly env: WorkerBindings;
  readonly customerId: string;
  readonly productId: string;
}): Promise<void> {
  const res = await args.env.DB_CORE.prepare(
    "DELETE FROM wishlist_items WHERE customer_id = ? AND product_id = ?"
  )
    .bind(args.customerId, args.productId)
    .run();

  if (res.meta.changes === 0) {
    throw new AppError(404, "NOT_FOUND", "Wishlist item not found");
  }
}

export async function listCustomerWishlist(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly query: WishlistListQuery;
  readonly nowMs?: number;
}): Promise<WishlistPageResponse> {
  const nowMs = args.nowMs ?? Date.now();
  await requireActiveCustomerRow(args.db, args.customerId);

  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const cursorScope = `wishlist:${args.customerId}`;
  const decodedCursor = args.query.cursor
    ? await decodeKeysetCursor(keyring, cursorScope, args.query.cursor)
    : null;

  const rows = await listWishlistPageRows({
    db: args.db,
    customerId: args.customerId,
    limitPlusOne: args.query.limit + 1,
    cursor: decodedCursor
  });

  const hasMore = rows.length > args.query.limit;
  const slice = hasMore ? rows.slice(0, args.query.limit) : rows;

  if (slice.length === 0) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const snapshot =
    (await getActiveRateSnapshot(args.db, nowMs)) ??
    (await getLatestRateSnapshot(args.db));
  if (!snapshot) {
    throw new AppError(
      503,
      "SERVICE_UNAVAILABLE",
      "Silver bullion rate snapshot is not initialised"
    );
  }

  const hsnSet = [...new Set(slice.map((r) => r.hsnCode))];
  const gstByHsn = new Map<string, number>();
  for (const hsn of hsnSet) {
    const sched = await getTaxSchedule(args.db, hsn, nowMs);
    gstByHsn.set(hsn, sched ? sched.igstBps : 300);
  }

  const items = slice.map((row) => {
    const ratePerGram =
      row.purity === "999"
        ? snapshot.silver999PaisePerGram
        : row.purity === "990"
          ? snapshot.silver990PaisePerGram
          : snapshot.silver925PaisePerGram;
    const card = mapProductCard(
      row,
      ratePerGram,
      snapshot.id,
      gstByHsn.get(row.hsnCode) ?? 300
    );
    return mapWishlistItem({
      wishlistId: row.wishlistId,
      productId: row.id,
      productCard: card,
      createdAtMs: row.createdAtMs
    });
  });

  const lastRow = slice[slice.length - 1];
  const nextCursor =
    hasMore && lastRow
      ? await encodeKeysetCursor(keyring, cursorScope, {
          sortMs: lastRow.createdAtMs,
          id: lastRow.wishlistId
        })
      : null;

  return { items, nextCursor, hasMore };
}

async function computeEmailOtpHash(
  email: string,
  challengeId: string,
  otpCode: string
): Promise<string> {
  return sha256Hex(`silver:customer-email-otp:v1:${email}:${challengeId}:${otpCode}`);
}

export async function sendCustomerEmailOtp(args: {
  readonly env: WorkerBindings;
  readonly input: CustomerEmailOtpSendRequest;
  readonly rawIp?: string | null;
  readonly nowMs?: number;
}): Promise<CustomerOtpSendResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const normalizedEmail = args.input.email.trim().toLowerCase();

  if (args.rawIp?.trim()) {
    const ipHash = (await sha256Hex(`silver:ip:${args.rawIp.trim()}`)).slice(0, 32);
    const ipBudget = await args.env.AUTH_RATE_LIMITER_DO.getByName(
      `ip-otp:${ipHash}`
    ).consumeRateBudget({
      nowMs,
      windowMs: AUTH_WINDOW_MS,
      maxRequests: 15
    });
    if (!ipBudget.ok) {
      throw new RateLimitLockedError(ipBudget.retryAfterSeconds);
    }
  }

  const limiterStub = args.env.AUTH_RATE_LIMITER_DO.getByName(
    await customerLimiterKey(normalizedEmail)
  );
  const otpCode = generateSixDigitOtp();
  const challengeId = `eotp_${crypto.randomUUID()}`;
  const otpHash = await computeEmailOtpHash(normalizedEmail, challengeId, otpCode);

  const issued = await limiterStub.issueOtpChallenge({
    challengeId,
    otpHash,
    nowMs,
    ttlMs: OTP_TTL_MS,
    sendWindowMs: AUTH_WINDOW_MS,
    maxSendsInWindow: OTP_MAX_SENDS_IN_WINDOW,
    cooldownMs: 30_000
  });
  if (!issued.ok) {
    throw new RateLimitLockedError(issued.retryAfterSeconds);
  }

  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const outboxId = `ntf_${crypto.randomUUID()}`;
  const payload = {
    subject: "Your Shri Gaajanmaa Silver verification code",
    text: `Your Shri Gaajanmaa Silver verification code is ${otpCode}. It expires in 5 minutes. If you did not request this code, please ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:460px;margin:0 auto;padding:28px;border:1px solid #e5e7eb;border-radius:10px;background:#fff;color:#0b0c10"><p style="margin:0 0 12px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#52525b">Shri Gaajanmaa Silver</p><h2 style="margin:0 0 8px;font-size:18px;font-weight:600">Verification code</h2><p style="margin:0 0 18px;font-size:14px;color:#52525b">Enter this 6-digit code to sign in. It expires in 5 minutes.</p><div style="padding:14px 18px;border-radius:8px;background:#f4f4f5;font-size:28px;font-weight:700;letter-spacing:0.28em;text-align:center">${otpCode}</div><p style="margin:18px 0 0;font-size:12px;color:#71717a">If you did not request this code, please ignore this email.<br/>Shri Gaajanmaa Silver · shrigaajanmaasilver.com</p></div>`
  };
  const [recipientEnc, payloadJsonEnc] = await Promise.all([
    encryptPii(keyring, normalizedEmail, `outbox:${outboxId}:recipient`),
    encryptPii(keyring, JSON.stringify(payload), `outbox:${outboxId}:payload`)
  ]);

  await args.env.DB_OPS_AUDIT.prepare(
    `INSERT INTO notification_outbox (
      id, channel, template_code, recipient_enc, payload_json_enc,
      dedupe_key, status, attempt_count, next_attempt_at_ms, last_error, sent_at_ms, created_at_ms
    ) VALUES (?, 'EMAIL', 'CUSTOMER_EMAIL_OTP', ?, ?, ?, 'PENDING', 0, ?, NULL, NULL, ?)`
  )
    .bind(outboxId, recipientEnc, payloadJsonEnc, `eotp:${challengeId}`, nowMs, nowMs)
    .run();

  if (args.env.RESEND_API_KEY) {
    await dispatchOutboxMessage(args.env, outboxId, nowMs).catch(() => undefined);
  }

  return {
    challengeId,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    ...(args.env.ENVIRONMENT === "test" ? { devOtpCode: otpCode } : {})
  };
}

async function issueCustomerSession(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly keyring: ParsedKeyring;
  readonly customerRow: CustomerRow;
  readonly isNewCustomer: boolean;
  readonly rawGuestToken?: string;
  readonly nowMs: number;
}): Promise<CustomerAuthSessionResponse> {
  const { profile, plainPan } = await decryptCustomerProfile(
    args.keyring,
    args.customerRow
  );
  await maybeLazyReencryptCustomerRow({
    coreD1: args.env.DB_CORE,
    keyring: args.keyring,
    row: args.customerRow,
    profile,
    plainPan,
    nowMs: args.nowMs
  });
  const cartMerge = await mergeGuestCartIntoCustomerCart({
    coreD1: args.env.DB_CORE,
    db: args.db,
    keyring: args.keyring,
    customerId: args.customerRow.id,
    rawGuestCartToken: args.rawGuestToken,
    nowMs: args.nowMs
  });
  const accessToken = await signJwt(args.keyring, {
    sub: args.customerRow.id,
    aud: "silver:customer",
    ttlSeconds: ACCESS_TOKEN_TTL_SECONDS,
    nowEpochSeconds: Math.floor(args.nowMs / 1000)
  });
  const refresh = await issueRefreshTokenFamily({
    coreD1: args.env.DB_CORE,
    actorType: "CUSTOMER",
    actorId: args.customerRow.id,
    nowMs: args.nowMs
  });
  return {
    accessToken,
    refreshToken: refresh.rawToken,
    expiresInSeconds: ACCESS_TOKEN_TTL_SECONDS,
    isNewCustomer: args.isNewCustomer,
    customer: profile,
    cartMerge
  };
}

async function insertCustomerRow(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly keyring: ParsedKeyring;
  readonly phoneValue: string;
  readonly email: string | null;
  readonly fullName: string;
  readonly password?: string;
  readonly nowMs: number;
}): Promise<CustomerRow> {
  const customerId = `cust_${crypto.randomUUID()}`;
  const phoneValue = args.phoneValue.startsWith("email:")
    ? `email:${customerId}`
    : args.phoneValue;
  const [phoneHash, emailHash, phoneEnc, emailEnc, fullNameEnc, pwHash] =
    await Promise.all([
      computeActiveBlindIndex(args.keyring, PHONE_BLIND_DOMAIN, phoneValue),
      args.email
        ? computeActiveBlindIndex(args.keyring, EMAIL_BLIND_DOMAIN, args.email)
        : Promise.resolve(null),
      encryptPii(args.keyring, phoneValue, customerFieldAad(customerId, "phone")),
      args.email
        ? encryptPii(args.keyring, args.email, customerFieldAad(customerId, "email"))
        : Promise.resolve(null),
      encryptPii(args.keyring, args.fullName, customerFieldAad(customerId, "full_name")),
      args.password ? hashPassword(args.password) : Promise.resolve(null)
    ]);
  await args.env.DB_CORE.prepare(
    `INSERT INTO customers (id,phone_hash,email_hash,phone_enc,email_enc,full_name_enc,pan_enc,password_hash,is_active,created_at_ms,updated_at_ms) VALUES (?,?,?,?,?,?,NULL,?,1,?,?)`
  )
    .bind(customerId, phoneHash, emailHash, phoneEnc, emailEnc, fullNameEnc, pwHash, args.nowMs, args.nowMs)
    .run();
  const row = await findCustomerById(args.db, customerId);
  if (!row) {
    throw new AppError(500, "INTERNAL_ERROR", "Unexpected error");
  }
  return row;
}

export async function verifyCustomerEmailOtp(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly input: CustomerEmailOtpVerifyRequest;
  readonly fallbackGuestCartToken?: string;
  readonly requestId: string;
  readonly rawIp: string | null;
  readonly nowMs?: number;
}): Promise<CustomerAuthSessionResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const normalizedEmail = args.input.email.trim().toLowerCase();
  const limiterStub = args.env.AUTH_RATE_LIMITER_DO.getByName(
    await customerLimiterKey(normalizedEmail)
  );
  const candidateOtpHash = await computeEmailOtpHash(
    normalizedEmail,
    args.input.challengeId,
    args.input.otpCode
  );
  const verified = await limiterStub.verifyOtpChallenge({
    challengeId: args.input.challengeId,
    candidateOtpHash,
    nowMs,
    windowMs: AUTH_WINDOW_MS,
    maxFailures: AUTH_MAX_FAILURES,
    lockoutMs: AUTH_LOCKOUT_MS
  });
  if (!verified.ok) {
    if (verified.justLocked) {
      await writeSecurityEvent(args.env.DB_OPS_AUDIT, {
        eventKind: "BRUTE_FORCE_LOCKOUT",
        severity: "HIGH",
        rawIp: args.rawIp,
        route: "/v1/auth/customer/email-otp/verify",
        requestId: args.requestId,
        nowMs,
        details: { recentFailures: verified.recentFailures }
      });
    }
    if (verified.reason === "LOCKED") {
      throw new RateLimitLockedError(verified.retryAfterSeconds);
    }
    throw new AppError(401, "UNAUTHORIZED", "Invalid or expired OTP code");
  }

  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const emailCandidates = await computeCandidateBlindIndexes(
    keyring,
    EMAIL_BLIND_DOMAIN,
    normalizedEmail
  );
  let customerRow = await findCustomerByEmailHashes(args.db, emailCandidates);
  let isNewCustomer = false;

  if (!customerRow) {
    isNewCustomer = true;
    customerRow = await insertCustomerRow({
      env: args.env,
      db: args.db,
      keyring,
      phoneValue: args.input.phone ? normalizeIndianPhone(args.input.phone) : "email:new",
      email: normalizedEmail,
      fullName: args.input.fullName?.trim() || "Silver Patron",
      password: args.input.password,
      nowMs
    });
  } else if (customerRow.isActive !== 1) {
    throw new AppError(401, "UNAUTHORIZED", "Customer account is inactive");
  }

  return issueCustomerSession({
    env: args.env,
    db: args.db,
    keyring,
    customerRow,
    isNewCustomer,
    rawGuestToken: args.input.guestCartToken?.trim() || args.fallbackGuestCartToken,
    nowMs
  });
}

export async function registerCustomerWithEmail(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly input: CustomerEmailRegisterRequest;
  readonly fallbackGuestCartToken?: string;
  readonly nowMs?: number;
}): Promise<CustomerAuthSessionResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const normalizedEmail = args.input.email.trim().toLowerCase();
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const emailCandidates = await computeCandidateBlindIndexes(
    keyring,
    EMAIL_BLIND_DOMAIN,
    normalizedEmail
  );
  if (await findCustomerByEmailHashes(args.db, emailCandidates)) {
    throw new AppError(409, "CONFLICT", "Email address is already registered");
  }

  const customerRow = await insertCustomerRow({
    env: args.env,
    db: args.db,
    keyring,
    phoneValue: args.input.phone ? normalizeIndianPhone(args.input.phone) : "email:new",
    email: normalizedEmail,
    fullName: args.input.fullName.trim(),
    password: args.input.password,
    nowMs
  });

  return issueCustomerSession({
    env: args.env,
    db: args.db,
    keyring,
    customerRow,
    isNewCustomer: true,
    rawGuestToken: args.input.guestCartToken?.trim() || args.fallbackGuestCartToken,
    nowMs
  });
}
