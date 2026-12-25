import {
  createCheckoutSession,
  getCheckoutAvailablePromotions,
  getCheckoutSession,
  getCheckoutSessionStatus,
  initiateCheckoutPayment,
  updateCheckoutSession,
  verifyRazorpayCheckoutPayment,
} from "@silver/api-client";
import type {
  CheckoutEligiblePromotionsResponse,
  CheckoutSessionResponse,
  CheckoutSessionStatusResponse,
  CreateCheckoutSessionRequest,
  InitiateCheckoutPaymentResponse,
  UpdateCheckoutSessionRequest,
  VerifyRazorpayPaymentRequest,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";
import { verifySession } from "../../auth/session";

export async function createAuthenticatedCheckoutSession(
  body: CreateCheckoutSessionRequest = {}
): Promise<CheckoutSessionResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await createCheckoutSession(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    body
  );
  return res.data;
}

export async function fetchAuthenticatedCheckoutSession(
  sessionId: string
): Promise<CheckoutSessionResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await getCheckoutSession(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    sessionId
  );
  return res.data;
}

export async function updateAuthenticatedCheckoutSession(
  sessionId: string,
  body: UpdateCheckoutSessionRequest
): Promise<CheckoutSessionResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await updateCheckoutSession(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    sessionId,
    body
  );
  return res.data;
}

export async function payAuthenticatedCheckoutSession(
  sessionId: string,
  idempotencyKey: string
): Promise<InitiateCheckoutPaymentResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await initiateCheckoutPayment(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    sessionId,
    idempotencyKey
  );
  return res.data;
}

export async function fetchAuthenticatedCheckoutStatus(
  sessionId: string
): Promise<CheckoutSessionStatusResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await getCheckoutSessionStatus(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    sessionId
  );
  return res.data;
}

export async function verifyAuthenticatedRazorpayPayment(
  sessionId: string,
  body: VerifyRazorpayPaymentRequest
): Promise<CheckoutSessionStatusResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await verifyRazorpayCheckoutPayment(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" }),
    sessionId,
    body
  );
  return res.data;
}

export async function fetchAuthenticatedAvailablePromotions(): Promise<CheckoutEligiblePromotionsResponse> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  const res = await getCheckoutAvailablePromotions(
    createPublicApiConfig({ accessToken: session.accessToken, cache: "no-store" })
  );
  return res.data;
}
