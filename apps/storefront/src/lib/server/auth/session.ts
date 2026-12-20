import { cookies } from "next/headers";
import {
  ApiClientError,
  getCustomerProfile,
  refreshCustomerSession,
} from "@silver/api-client";
import type {
  CustomerAuthSessionResponse,
  CustomerProfile,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../config/api";

export const CUSTOMER_ACCESS_COOKIE = "sj_customer_at";
export const CUSTOMER_REFRESH_COOKIE = "sj_customer_rt";
export const GUEST_CART_COOKIE = "sj_guest_cart_token";

export interface VerifiedCustomerSession {
  accessToken: string;
  customer: CustomerProfile;
}

function isProductionCookie(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_HTTP_COOKIES !== "true"
  );
}

export async function setCustomerSessionCookies(
  session: Pick<
    CustomerAuthSessionResponse,
    "accessToken" | "refreshToken" | "expiresInSeconds"
  >
): Promise<void> {
  const cookieStore = await cookies();
  const secure = isProductionCookie();

  cookieStore.set(CUSTOMER_ACCESS_COOKIE, session.accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, session.expiresInSeconds),
  });

  cookieStore.set(CUSTOMER_REFRESH_COOKIE, session.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}

export async function clearCustomerSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(CUSTOMER_ACCESS_COOKIE);
  cookieStore.delete(CUSTOMER_REFRESH_COOKIE);
}

export async function getGuestCartToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(GUEST_CART_COOKIE)?.value?.trim() || null;
}

export async function setGuestCartTokenCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(GUEST_CART_COOKIE, token, {
    httpOnly: true,
    secure: isProductionCookie(),
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}

export async function clearGuestCartTokenCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(GUEST_CART_COOKIE);
}

/**
 * Authoritative server-side customer session verifier.
 * Always validates the access token against the backend API; attempts one
 * refresh rotation when a refresh cookie is available.
 * Note: Server Components cannot mutate cookies during render, so cookie
 * updates are attempted inside a safe guard (Route Handlers persist them).
 */
export async function verifySession(): Promise<VerifiedCustomerSession | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(CUSTOMER_ACCESS_COOKIE)?.value?.trim();
  const refreshToken = cookieStore.get(CUSTOMER_REFRESH_COOKIE)?.value?.trim();

  if (accessToken) {
    try {
      const res = await getCustomerProfile(
        createPublicApiConfig({
          accessToken,
          cache: "no-store",
        })
      );
      return {
        accessToken,
        customer: res.data,
      };
    } catch (err) {
      if (!(err instanceof ApiClientError) || err.status !== 401) {
        return null;
      }
    }
  }

  if (!refreshToken) {
    return null;
  }

  try {
    const refreshed = await refreshCustomerSession(
      createPublicApiConfig({ cache: "no-store" }),
      { refreshToken }
    );
    try {
      await setCustomerSessionCookies(refreshed.data);
    } catch {
      // Setting cookies throws inside RSC renders; Route Handlers persist them.
    }
    return {
      accessToken: refreshed.data.accessToken,
      customer: refreshed.data.customer,
    };
  } catch {
    try {
      await clearCustomerSessionCookies();
    } catch {
      // Ignore in RSC render context
    }
    return null;
  }
}
