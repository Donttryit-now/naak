import { cookies } from "next/headers";
import { ApiClientError, getStaffMe, staffRefresh } from "@silver/api-client";
import type { StaffAuthSessionResponse, StaffProfile } from "@silver/api-contracts";
import { createAdminApiConfig } from "../../config/api";

export const STAFF_ACCESS_COOKIE = "sj_staff_at";
export const STAFF_REFRESH_COOKIE = "sj_staff_rt";

export interface VerifiedStaffSession {
  accessToken: string;
  staff: StaffProfile;
}

function isSecureCookie(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_HTTP_COOKIES !== "true"
  );
}

export async function setStaffSessionCookies(
  session: Pick<
    StaffAuthSessionResponse,
    "accessToken" | "refreshToken" | "expiresInSeconds"
  >
): Promise<void> {
  const cookieStore = await cookies();
  const secure = isSecureCookie();

  cookieStore.set(STAFF_ACCESS_COOKIE, session.accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, session.expiresInSeconds),
  });
  cookieStore.set(STAFF_REFRESH_COOKIE, session.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function clearStaffSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(STAFF_ACCESS_COOKIE);
  cookieStore.delete(STAFF_REFRESH_COOKIE);
}

export async function verifySession(): Promise<VerifiedStaffSession | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(STAFF_ACCESS_COOKIE)?.value?.trim();
  const refreshToken = cookieStore.get(STAFF_REFRESH_COOKIE)?.value?.trim();

  if (accessToken) {
    try {
      const res = await getStaffMe(createAdminApiConfig({ accessToken }));
      return { accessToken, staff: res.data };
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
    const refreshed = await staffRefresh(createAdminApiConfig(), refreshToken);
    try {
      await setStaffSessionCookies(refreshed.data);
    } catch {
      // Setting cookies throws inside RSC renders; Route Handlers persist them.
    }
    return {
      accessToken: refreshed.data.accessToken,
      staff: refreshed.data.staff,
    };
  } catch {
    try {
      await clearStaffSessionCookies();
    } catch {
      // Ignore in RSC render context
    }
    return null;
  }
}
