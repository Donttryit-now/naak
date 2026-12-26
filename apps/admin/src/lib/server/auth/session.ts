import { cookies } from "next/headers";
import { ApiClientError, getStaffMe, staffRefresh } from "@silver/api-client";
import type { StaffAuthSessionResponse, StaffProfile } from "@silver/api-contracts";
import { createAdminApiConfig } from "../../config/api";

export const STAFF_ACCESS_COOKIE = "sj_staff_at";
export const STAFF_REFRESH_COOKIE = "sj_staff_rt";

const inflightRefreshes = new Map<string, Promise<StaffAuthSessionResponse>>();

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
    path: "/admin",
    maxAge: Math.max(60, session.expiresInSeconds),
  });
  cookieStore.set(STAFF_REFRESH_COOKIE, session.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/admin",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function clearStaffSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  const secure = isSecureCookie();
  for (const path of ["/admin", "/"]) {
    cookieStore.set(STAFF_ACCESS_COOKIE, "", {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path,
      maxAge: 0,
    });
    cookieStore.set(STAFF_REFRESH_COOKIE, "", {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path,
      maxAge: 0,
    });
  }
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
    let refreshPromise = inflightRefreshes.get(refreshToken);
    if (!refreshPromise) {
      refreshPromise = staffRefresh(createAdminApiConfig(), refreshToken)
        .then((res) => res.data)
        .finally(() => {
          inflightRefreshes.delete(refreshToken);
        });
      inflightRefreshes.set(refreshToken, refreshPromise);
    }
    const refreshedData = await refreshPromise;
    try {
      await setStaffSessionCookies(refreshedData);
    } catch {
      // Setting cookies throws inside RSC renders; Route Handlers persist them.
    }
    return {
      accessToken: refreshedData.accessToken,
      staff: refreshedData.staff,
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
