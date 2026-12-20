"use client";

import { useEffect, useState } from "react";
import type {
  AuditChainVerifyResponse,
  AuditLogEntryDto,
} from "@silver/api-contracts";
import { DataTable } from "../../../components/data-grid/data-table";

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState<AuditLogEntryDto[]>([]);
  const [verify, setVerify] = useState<AuditChainVerifyResponse | null>(null);

  useEffect(() => {
    void (async () => {
      const [logsRes, verifyRes] = await Promise.all([
        fetch("/api/admin/audit/logs", { cache: "no-store" }),
        fetch("/api/admin/audit/verify", { cache: "no-store" }),
      ]);
      if (logsRes.ok) {
        const d = (await logsRes.json()) as { items?: AuditLogEntryDto[] };
        setLogs(d.items ?? []);
      }
      if (verifyRes.ok) {
        setVerify((await verifyRes.json()) as AuditChainVerifyResponse);
      }
    })();
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Audit Log &amp; Chain Integrity</h1>

      {verify ? (
        <div
          style={{
            background: verify.valid ? "#ecfdf5" : "#fef2f2",
            border: `1px solid ${verify.valid ? "#10b981" : "#ef4444"}`,
            borderRadius: 8,
            padding: 16,
            fontSize: 13,
          }}
        >
          Chain Status: <strong>{verify.valid ? "VALID" : "TAMPERED"}</strong> ·
          Checked Rows: {verify.checkedRows}
        </div>
      ) : null}

      <DataTable
        headers={["Seq", "Action", "Actor", "Entity", "Time", "Entry Hash"]}
        rows={logs.map((entry) => [
          entry.seq,
          entry.action,
          `${entry.actorType}:${entry.actorId}`,
          `${entry.entityType}:${entry.entityId}`,
          new Date(entry.createdAt).toLocaleString("en-IN"),
          `${entry.entryHash.slice(0, 12)}…`,
        ])}
      />
    </div>
  );
}
