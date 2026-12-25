import { SystemFlagsViewSchema, type SystemFlagsView } from "@silver/api-contracts";
import type { WorkerBindings } from "../bindings";
import { AppError } from "./errors";

const SAFE_DEFAULT_FLAGS: SystemFlagsView = {
  checkoutEnabled: true,
  codGlobalEnabled: true,
  maintenanceMode: false,
  maintenanceBanner: null
};

export function resolveSystemFlags(env: WorkerBindings): SystemFlagsView {
  if (!env.DEFAULT_SYSTEM_FLAGS_JSON) {
    return SAFE_DEFAULT_FLAGS;
  }
  try {
    const parsed: unknown = JSON.parse(env.DEFAULT_SYSTEM_FLAGS_JSON);
    const result = SystemFlagsViewSchema.safeParse(parsed);
    return result.success ? result.data : SAFE_DEFAULT_FLAGS;
  } catch {
    return SAFE_DEFAULT_FLAGS;
  }
}

export interface EffectiveSystemFlagsResult {
  readonly flags: SystemFlagsView;
  readonly updatedAtMs: number | null;
}

/**
 * Loads live system flags by overlaying `DB_OPS_AUDIT.system_flags` rows onto
 * the static `DEFAULT_SYSTEM_FLAGS_JSON` baseline. Falls back cleanly if D1 is unavailable.
 */
export async function loadEffectiveSystemFlagsWithMeta(
  env: WorkerBindings
): Promise<EffectiveSystemFlagsResult> {
  const base = resolveSystemFlags(env);
  let checkoutEnabled = base.checkoutEnabled;
  let codGlobalEnabled = base.codGlobalEnabled;
  let maintenanceMode = base.maintenanceMode;
  let maintenanceBanner = base.maintenanceBanner;
  let updatedAtMs: number | null = null;

  try {
    const res = await env.DB_OPS_AUDIT.prepare(
      `SELECT flag_key, flag_value_json, updated_at_ms FROM system_flags`
    ).all<{
      flag_key: string;
      flag_value_json: string;
      updated_at_ms: number;
    }>();

    for (const row of res.results) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(row.flag_value_json);
      } catch {
        continue;
      }

      if (row.flag_key === "CHECKOUT_ENABLED" && typeof parsed === "boolean") {
        checkoutEnabled = parsed;
      } else if (
        row.flag_key === "COD_GLOBAL_ENABLED" &&
        typeof parsed === "boolean"
      ) {
        codGlobalEnabled = parsed;
      } else if (
        row.flag_key === "MAINTENANCE_MODE" &&
        typeof parsed === "boolean"
      ) {
        maintenanceMode = parsed;
      } else if (
        row.flag_key === "MAINTENANCE_BANNER" &&
        (typeof parsed === "string" || parsed === null)
      ) {
        maintenanceBanner = parsed;
      }

      if (
        typeof row.updated_at_ms === "number" &&
        Number.isFinite(row.updated_at_ms) &&
        (updatedAtMs === null || row.updated_at_ms > updatedAtMs)
      ) {
        updatedAtMs = row.updated_at_ms;
      }
    }
  } catch {
    return { flags: base, updatedAtMs: null };
  }

  return {
    flags: {
      checkoutEnabled,
      codGlobalEnabled,
      maintenanceMode,
      maintenanceBanner
    },
    updatedAtMs
  };
}

export async function loadEffectiveSystemFlags(
  env: WorkerBindings
): Promise<SystemFlagsView> {
  const { flags } = await loadEffectiveSystemFlagsWithMeta(env);
  return flags;
}

export function assertNotInMaintenance(flags: SystemFlagsView): void {
  if (flags.maintenanceMode) {
    throw new AppError(
      503,
      "SERVICE_UNAVAILABLE",
      flags.maintenanceBanner ?? "Platform is undergoing scheduled maintenance"
    );
  }
}

export function assertCheckoutEnabled(flags: SystemFlagsView): void {
  assertNotInMaintenance(flags);
  if (!flags.checkoutEnabled) {
    throw new AppError(
      503,
      "SERVICE_UNAVAILABLE",
      "Checkout is temporarily paused for system maintenance"
    );
  }
}
