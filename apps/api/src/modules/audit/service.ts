import type {
  AuditChainVerifyResponse,
  AuditLogPageResponse,
  AuditLogQuery
} from "@silver/api-contracts";
import type { WorkerBindings } from "../../bindings";
import { createOpsDb } from "../../db/ops-client";
import { verifyAuditChain } from "../../lib/audit-chain";
import { loadKeyring } from "../../lib/crypto-keyring";
import { decodeKeysetCursor, encodeKeysetCursor } from "../../lib/cursor";
import { mapAuditLogDto } from "./mapper";
import { listAuditLogsKeyset } from "./repository";

function buildAuditCursorScope(query: AuditLogQuery): string {
  return [
    "audit:logs",
    query.entityType ?? "*",
    query.entityId ?? "*",
    query.action ?? "*",
    query.actorType ?? "*"
  ].join("|");
}

export async function getAdminAuditLogPage(
  env: Pick<WorkerBindings, "DB_OPS_AUDIT" | "KEYRING_JSON">,
  query: AuditLogQuery
): Promise<AuditLogPageResponse> {
  const keyring = await loadKeyring(env.KEYRING_JSON);
  const scope = buildAuditCursorScope(query);
  const decoded = query.cursor
    ? await decodeKeysetCursor(keyring, scope, query.cursor)
    : undefined;

  const opsDb = createOpsDb(env);
  const rows = await listAuditLogsKeyset(opsDb, {
    limitPlusOne: query.limit + 1,
    entityType: query.entityType,
    entityId: query.entityId,
    action: query.action,
    actorType: query.actorType,
    ...(decoded !== undefined ? { beforeSeq: decoded.sortMs } : {})
  });

  const hasMore = rows.length > query.limit;
  const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  const nextCursor =
    hasMore && lastRow
      ? await encodeKeysetCursor(keyring, scope, {
          sortMs: lastRow.seq,
          id: lastRow.id
        })
      : null;

  return {
    items: pageRows.map(mapAuditLogDto),
    nextCursor,
    hasMore
  };
}

export async function runAdminAuditChainVerification(
  env: Pick<WorkerBindings, "DB_OPS_AUDIT">
): Promise<AuditChainVerifyResponse> {
  return verifyAuditChain(env.DB_OPS_AUDIT);
}

export type SecuritySeverityFilter = "WARN" | "HIGH" | "CRITICAL";

export interface SecurityEventEntryDto {
  readonly id: string;
  readonly eventKind: string;
  readonly severity: SecuritySeverityFilter;
  readonly actorId: string | null;
  readonly route: string | null;
  readonly requestId: string;
  readonly details: unknown;
  readonly createdAt: string;
}

export interface SecurityEventsListResponse {
  readonly items: readonly SecurityEventEntryDto[];
  readonly counts: {
    readonly total: number;
    readonly critical: number;
    readonly high: number;
    readonly warn: number;
  };
}

function toCount(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
}

function parseDetailsJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function listAdminSecurityEvents(
  env: Pick<WorkerBindings, "DB_OPS_AUDIT">,
  severity?: SecuritySeverityFilter
): Promise<SecurityEventsListResponse> {
  const listPromise = severity
    ? env.DB_OPS_AUDIT.prepare(
        `SELECT id, event_kind, severity, actor_id, route, request_id, details_json, created_at_ms
         FROM security_events
         WHERE severity = ?
         ORDER BY created_at_ms DESC
         LIMIT 50`
      )
        .bind(severity)
        .all<{
          id: string;
          event_kind: string;
          severity: SecuritySeverityFilter;
          actor_id: string | null;
          route: string | null;
          request_id: string;
          details_json: string;
          created_at_ms: number;
        }>()
    : env.DB_OPS_AUDIT.prepare(
        `SELECT id, event_kind, severity, actor_id, route, request_id, details_json, created_at_ms
         FROM security_events
         ORDER BY created_at_ms DESC
         LIMIT 50`
      ).all<{
        id: string;
        event_kind: string;
        severity: SecuritySeverityFilter;
        actor_id: string | null;
        route: string | null;
        request_id: string;
        details_json: string;
        created_at_ms: number;
      }>();

  const countsPromise = env.DB_OPS_AUDIT.prepare(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN severity = 'CRITICAL' THEN 1 ELSE 0 END), 0) AS critical,
       COALESCE(SUM(CASE WHEN severity = 'HIGH' THEN 1 ELSE 0 END), 0) AS high,
       COALESCE(SUM(CASE WHEN severity = 'WARN' THEN 1 ELSE 0 END), 0) AS warn
     FROM security_events`
  ).first<{
    total: number | null;
    critical: number | null;
    high: number | null;
    warn: number | null;
  }>();

  const [rowsRes, countsRow] = await Promise.all([listPromise, countsPromise]);

  return {
    items: rowsRes.results.map((r) => ({
      id: r.id,
      eventKind: r.event_kind,
      severity: r.severity,
      actorId: r.actor_id,
      route: r.route,
      requestId: r.request_id,
      details: parseDetailsJson(r.details_json),
      createdAt: new Date(r.created_at_ms).toISOString()
    })),
    counts: {
      total: toCount(countsRow?.total),
      critical: toCount(countsRow?.critical),
      high: toCount(countsRow?.high),
      warn: toCount(countsRow?.warn)
    }
  };
}
