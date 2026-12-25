export type AuditActorType = "STAFF" | "SYSTEM" | "TERMINAL";

export interface AuditLogEntry {
  seq: number;
  id: string;
  fiscalYear: string;
  actorType: AuditActorType;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown | null;
  after: unknown | null;
  requestId: string;
  prevHash: string;
  entryHash: string;
  createdAt: string;
}

export interface AuditLogPageResponse {
  items: AuditLogEntry[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface AuditChainVerifyResult {
  valid: boolean;
  checkedRows: number;
  headHash: string | null;
  tamperedSeq: number | null;
  tamperedId: string | null;
  reason: string | null;
}

export interface SystemFlagRow {
  flag_key: string;
  flag_value_json: string;
  updated_by_staff_id: string | null;
  updated_at_ms: number;
}

export interface SystemFlagsResponse {
  flags: Record<string, unknown>;
  effective: {
    checkoutEnabled: boolean;
    codGlobalEnabled: boolean;
    maintenanceMode: boolean;
    maintenanceBanner: string | null;
  };
  rows: SystemFlagRow[];
  canEdit: boolean;
}

export type SecuritySeverity = "WARN" | "HIGH" | "CRITICAL";

export interface SecurityEventEntry {
  id: string;
  eventKind: string;
  severity: SecuritySeverity;
  actorId: string | null;
  route: string | null;
  requestId: string;
  details: unknown;
  createdAt: string;
}

export interface SecurityEventsResponse {
  items: SecurityEventEntry[];
  counts: {
    total: number;
    critical: number;
    high: number;
    warn: number;
  };
}
