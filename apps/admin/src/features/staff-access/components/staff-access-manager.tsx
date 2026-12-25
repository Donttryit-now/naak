"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { InfoBar } from "../../../components/ui/info-bar";
import type {
  CurrentStaffProfile,
  StaffDirectoryResponse,
  StaffMemberRow,
  StaffRole,
  StaffStoreOption,
} from "../types";

const POLL_INTERVAL_MS = 15_000;

const ALL_ROLES: StaffRole[] = [
  "OWNER",
  "ADMIN",
  "CATALOGUE_MANAGER",
  "STORE_MANAGER",
  "CASHIER",
  "DISPATCH_STAFF",
  "AUDITOR",
];

const ROLE_PERMISSIONS: Array<{
  role: StaffRole;
  scope: string;
  summary: string;
}> = [
  {
    role: "OWNER",
    scope: "Full Control",
    summary:
      "Manage staff accounts, roles & password resets, pricing rules, kill-switches, refunds, stores, and catalogue.",
  },
  {
    role: "ADMIN",
    scope: "Operations",
    summary:
      "Read-only staff directory; full access to pricing, kill-switches, catalogue, orders, promotions, and audit logs.",
  },
  {
    role: "CATALOGUE_MANAGER",
    scope: "Catalogue & CMS",
    summary:
      "Create/edit products, studio R2 media, categories, collections, and storefront CMS blocks.",
  },
  {
    role: "STORE_MANAGER",
    scope: "Showroom Ops",
    summary:
      "Manage assigned showroom inventory, tagged pieces, POS shifts, returns inspection, and local orders.",
  },
  {
    role: "CASHIER",
    scope: "POS Billing",
    summary:
      "Run POS terminal billing and customer lookup only. Blocked from admin catalogue, pricing, and staff writes.",
  },
  {
    role: "DISPATCH_STAFF",
    scope: "Fulfillment",
    summary:
      "Pack orders, capture tamper-seal dispatch proofs, generate shipment manifests, and track deliveries.",
  },
  {
    role: "AUDITOR",
    scope: "Read-Only",
    summary:
      "Inspect WORM SHA-256 audit ledger, security events, and kill-switch status. Cannot modify any settings.",
  },
];

function formatIstTime(ms: number | null): string {
  if (ms === null) return "—";
  return new Date(ms).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatIstDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function StaffAccessManager() {
  const [bootLoading, setBootLoading] = useState(true);
  const [currentStaff, setCurrentStaff] = useState<CurrentStaffProfile | null>(null);
  const [canManageStaff, setCanManageStaff] = useState(false);

  const [staff, setStaff] = useState<StaffMemberRow[]>([]);
  const [stores, setStores] = useState<StaffStoreOption[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);

  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Change own password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPw, setChangingPw] = useState(false);

  // Add staff state (OWNER only)
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newRole, setNewRole] = useState<StaffRole>("CATALOGUE_MANAGER");
  const [newStoreId, setNewStoreId] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [creatingStaff, setCreatingStaff] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | StaffRole>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "DISABLED">("ALL");

  // Inline edit state
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editRole, setEditRole] = useState<StaffRole>("CASHIER");
  const [editStoreId, setEditStoreId] = useState("");
  const [editResetPassword, setEditResetPassword] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  const [showMatrix, setShowMatrix] = useState(false);

  const editingRef = useRef<string | null>(null);
  editingRef.current = editingStaffId;

  const canViewDirectory =
    currentStaff?.role === "OWNER" || currentStaff?.role === "ADMIN";

  const storeMap = useMemo(() => {
    const map = new Map<string, StaffStoreOption>();
    for (const s of stores) {
      map.set(s.id, s);
    }
    return map;
  }, [stores]);

  const fetchDirectoryAndStores = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setRefreshing(true);
      }
      try {
        const [staffRes, storesRes] = await Promise.all([
          fetch("/admin/api/admin/staff", { cache: "no-store" }),
          fetch("/admin/api/admin/stores", { cache: "no-store" }),
        ]);

        if (staffRes.ok) {
          const data = (await staffRes.json()) as StaffDirectoryResponse;
          if (!opts?.silent || editingRef.current === null) {
            setStaff(data.items ?? []);
          }
          setCanManageStaff(Boolean(data.canManageStaff));
        } else if (!opts?.silent) {
          const b = (await staffRes.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          setErrorMsg(b.error?.message ?? "Failed to load staff directory.");
        }

        if (storesRes.ok) {
          const sData = (await storesRes.json()) as { items?: StaffStoreOption[] };
          setStores(sData.items ?? []);
        }

        setLastSyncMs(Date.now());
      } catch {
        if (!opts?.silent) {
          setErrorMsg("Network error while syncing staff directory.");
        }
      } finally {
        if (!opts?.silent) {
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      setBootLoading(true);
      try {
        const meRes = await fetch("/admin/api/admin/auth/me", { cache: "no-store" });
        const meData = (await meRes.json().catch(() => ({}))) as {
          authenticated?: boolean;
          staff?: CurrentStaffProfile | null;
        };
        if (cancelled) return;
        const me = meData.staff ?? null;
        setCurrentStaff(me);
        if (me && (me.role === "OWNER" || me.role === "ADMIN")) {
          setCanManageStaff(me.role === "OWNER");
          await fetchDirectoryAndStores({ silent: true });
        }
      } catch {
        if (!cancelled) {
          setErrorMsg("Unable to verify your current staff profile.");
        }
      } finally {
        if (!cancelled) {
          setBootLoading(false);
        }
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [fetchDirectoryAndStores]);

  useEffect(() => {
    if (!canViewDirectory || !autoRefresh) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && editingRef.current === null) {
        void fetchDirectoryAndStores({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible" && editingRef.current === null) {
        void fetchDirectoryAndStores({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefresh, canViewDirectory, fetchDirectoryAndStores]);

  const counts = useMemo(() => {
    const active = staff.filter((s) => s.isActive).length;
    const disabled = staff.length - active;
    const totalSessions = staff.reduce((acc, s) => acc + (s.activeSessions ?? 0), 0);
    return { total: staff.length, active, disabled, totalSessions };
  }, [staff]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter && s.role !== roleFilter) return false;
      if (statusFilter === "ACTIVE" && !s.isActive) return false;
      if (statusFilter === "DISABLED" && s.isActive) return false;
      if (q) {
        const hay = `${s.email} ${s.fullName} ${s.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staff, roleFilter, statusFilter, searchQuery]);

  async function handleChangeOwnPassword(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirm password do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg("New password must be different from your current password.");
      return;
    }

    setChangingPw(true);
    try {
      const res = await fetch("/admin/api/admin/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const b = (await res.json().catch(() => ({}))) as {
        sessionsRevoked?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Password change failed.");
        return;
      }
      setStatusMsg(
        `Password updated and ${b.sessionsRevoked ?? 0} prior refresh session${(b.sessionsRevoked ?? 0) === 1 ? "" : "s"} revoked.`
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      if (canViewDirectory) {
        await fetchDirectoryAndStores({ silent: true });
      }
    } catch {
      setErrorMsg("Network error while changing password.");
    } finally {
      setChangingPw(false);
    }
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!canManageStaff) return;
    setStatusMsg("");
    setErrorMsg("");
    setCreatingStaff(true);
    try {
      const res = await fetch("/admin/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail.trim().toLowerCase(),
          fullName: newFullName.trim(),
          role: newRole,
          assignedStoreId: newStoreId || null,
          password: newStaffPassword,
        }),
      });
      const b = (await res.json().catch(() => ({}))) as {
        email?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Failed to create staff member.");
        return;
      }
      setStatusMsg(`Created staff account ${b.email ?? newEmail.trim().toLowerCase()}.`);
      setNewEmail("");
      setNewFullName("");
      setNewRole("CATALOGUE_MANAGER");
      setNewStoreId("");
      setNewStaffPassword("");
      await fetchDirectoryAndStores({ silent: true });
    } catch {
      setErrorMsg("Network error while creating staff account.");
    } finally {
      setCreatingStaff(false);
    }
  }

  function startEdit(row: StaffMemberRow) {
    setEditingStaffId(row.id);
    setEditFullName(row.fullName);
    setEditRole(row.role);
    setEditStoreId(row.assignedStoreId ?? "");
    setEditResetPassword("");
    setStatusMsg("");
    setErrorMsg("");
  }

  function cancelEdit() {
    setEditingStaffId(null);
    setEditResetPassword("");
  }

  async function handleSaveEdit(row: StaffMemberRow) {
    if (!canManageStaff) return;
    setSavingEdit(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const payload: Record<string, unknown> = {
        fullName: editFullName.trim(),
        assignedStoreId: editStoreId || null,
      };
      if (row.id !== currentStaff?.id) {
        payload.role = editRole;
      }
      if (editResetPassword.length > 0) {
        if (editResetPassword.length < 10) {
          setErrorMsg("Reset password must be at least 10 characters.");
          setSavingEdit(false);
          return;
        }
        payload.newPassword = editResetPassword;
      }

      const res = await fetch(`/admin/api/admin/staff/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const b = (await res.json().catch(() => ({}))) as {
        sessionsRevoked?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Failed to update staff account.");
        return;
      }
      const revoked = b.sessionsRevoked ?? 0;
      setStatusMsg(
        `Updated ${row.email}${revoked > 0 ? ` — revoked ${revoked} active session${revoked === 1 ? "" : "s"}` : ""}.`
      );
      setEditingStaffId(null);
      setEditResetPassword("");
      await fetchDirectoryAndStores({ silent: true });
    } catch {
      setErrorMsg("Network error while updating staff account.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleActive(row: StaffMemberRow) {
    if (!canManageStaff || row.id === currentStaff?.id) return;
    if (
      row.isActive &&
      !window.confirm(
        `Disable ${row.email}? All active refresh sessions will be revoked immediately.`
      )
    ) {
      return;
    }
    setBusyRowId(row.id);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`/admin/api/admin/staff/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      const b = (await res.json().catch(() => ({}))) as {
        sessionsRevoked?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Unable to update staff status.");
        return;
      }
      const revoked = b.sessionsRevoked ?? 0;
      setStatusMsg(
        row.isActive
          ? `Disabled ${row.email} and revoked ${revoked} session${revoked === 1 ? "" : "s"}.`
          : `Re-enabled ${row.email}.`
      );
      await fetchDirectoryAndStores({ silent: true });
    } catch {
      setErrorMsg("Network error while toggling staff status.");
    } finally {
      setBusyRowId(null);
    }
  }

  async function handleRevokeSessions(row: StaffMemberRow) {
    if (!canManageStaff) return;
    if (
      !window.confirm(
        `Revoke all ${row.activeSessions} active refresh session(s) for ${row.email}?`
      )
    ) {
      return;
    }
    setBusyRowId(row.id);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`/admin/api/admin/staff/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revokeSessions: true }),
      });
      const b = (await res.json().catch(() => ({}))) as {
        sessionsRevoked?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Failed to revoke sessions.");
        return;
      }
      setStatusMsg(
        `Revoked ${b.sessionsRevoked ?? 0} active refresh session${(b.sessionsRevoked ?? 0) === 1 ? "" : "s"} for ${row.email}.`
      );
      await fetchDirectoryAndStores({ silent: true });
    } catch {
      setErrorMsg("Network error while revoking sessions.");
    } finally {
      setBusyRowId(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>
              Staff &amp; Roles
            </h1>
            {canViewDirectory ? (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "3px 9px",
                  borderRadius: 999,
                  fontSize: 10.5,
                  fontWeight: 600,
                  letterSpacing: "0.06em",
                  background: autoRefresh
                    ? "var(--admin-success-bg)"
                    : "var(--admin-surface-muted)",
                  color: autoRefresh
                    ? "var(--admin-success-ink)"
                    : "var(--admin-ink-subtle)",
                  border: `1px solid ${
                    autoRefresh
                      ? "var(--admin-success-border)"
                      : "var(--admin-border)"
                  }`,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: autoRefresh ? "#10b981" : "#a1a1aa",
                    display: "inline-block",
                  }}
                />
                {autoRefresh ? "LIVE" : "PAUSED"}
              </span>
            ) : null}
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Role-based access control (RBAC), active session revocation, and instant password rotation.
            {lastSyncMs !== null ? ` · Last synced ${formatIstTime(lastSyncMs)} IST` : ""}
          </p>
        </div>

        {canViewDirectory ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 32 }}
              onClick={() => setAutoRefresh((v) => !v)}
            >
              Auto-refresh: {autoRefresh ? "ON (15s)" : "OFF"}
            </button>
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 32 }}
              disabled={refreshing}
              onClick={() => void fetchDirectoryAndStores()}
            >
              {refreshing ? "Syncing..." : "Refresh Now"}
            </button>
          </div>
        ) : null}
      </div>

      <InfoBar
        title="Least-Privilege Security"
        description="Assign exact roles so dispatch staff can pack/ship without changing silver rates, and auditors stay read-only. Changing a password, changing a role, or disabling an account immediately revokes active refresh tokens in Cloudflare D1."
        affects={["Admin Access", "POS Access", "Audit Attribution"]}
      />

      {statusMsg ? (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "var(--admin-success-bg)",
            border: "1px solid var(--admin-success-border)",
            color: "var(--admin-success-ink)",
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div
          role="alert"
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "var(--admin-danger-bg)",
            border: "1px solid var(--admin-danger-border)",
            color: "var(--admin-danger-ink)",
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          {errorMsg}
        </div>
      ) : null}

      {currentStaff ? (
        <section
          className="admin-card"
          style={{
            padding: "12px 18px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            fontSize: 12.5,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ color: "var(--admin-ink-subtle)" }}>Signed in as:</span>
            <strong>{currentStaff.fullName}</strong>
            <span style={{ color: "var(--admin-ink-subtle)" }}>({currentStaff.email})</span>
            <span className="admin-badge admin-badge-ok">{currentStaff.role}</span>
          </div>
          {canViewDirectory && !canManageStaff ? (
            <span className="admin-badge">
              Read-only directory — only OWNER can create or edit staff accounts
            </span>
          ) : null}
        </section>
      ) : null}

      {/* Change My Password (all authenticated staff roles) */}
      <form
        onSubmit={(e) => void handleChangeOwnPassword(e)}
        className="admin-card"
        style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}
      >
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
          Change My Password
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 10,
            alignItems: "end",
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span>Current Password</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span>New Password (min 10 chars)</span>
            <input
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span>Confirm New Password</span>
            <input
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="admin-input"
            />
          </label>
          <button
            type="submit"
            className="admin-btn-primary"
            disabled={changingPw}
          >
            {changingPw ? "Updating..." : "Change My Password"}
          </button>
        </div>
      </form>

      {/* Add Staff Member (OWNER only) */}
      {canManageStaff ? (
        <form
          onSubmit={(e) => void handleCreateStaff(e)}
          autoComplete="off"
          className="admin-card"
          style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
            Add Staff Member
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
              gap: 10,
              alignItems: "end",
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Staff Email</span>
              <input
                type="email"
                name="new_staff_email"
                required
                autoComplete="off"
                placeholder="name@shrigaajanmaasilver.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Full Name</span>
              <input
                required
                name="new_staff_full_name"
                autoComplete="off"
                placeholder="Full Name"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Role</span>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as StaffRole)}
                className="admin-input"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Assigned Store</span>
              <select
                value={newStoreId}
                onChange={(e) => setNewStoreId(e.target.value)}
                className="admin-input"
              >
                <option value="">All / Unassigned</option>
                {stores.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Initial Password (10+)</span>
              <input
                type="password"
                name="new_staff_initial_password"
                required
                minLength={10}
                autoComplete="new-password"
                placeholder="Minimum 10 characters"
                value={newStaffPassword}
                onChange={(e) => setNewStaffPassword(e.target.value)}
                className="admin-input"
              />
            </label>
            <button
              type="submit"
              className="admin-btn-primary"
              disabled={creatingStaff}
            >
              {creatingStaff ? "Creating..." : "Add Staff Member"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Live Staff Directory (OWNER & ADMIN) */}
      {canViewDirectory ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div
            className="admin-card"
            style={{
              padding: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span className="admin-badge">Total: {counts.total}</span>
              <span className="admin-badge admin-badge-ok">Active: {counts.active}</span>
              <span className="admin-badge admin-badge-danger">Disabled: {counts.disabled}</span>
              <span className="admin-badge">Active Sessions: {counts.totalSessions}</span>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input
                className="admin-input"
                style={{ height: 32, minWidth: 190 }}
                placeholder="Search name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                className="admin-input"
                style={{ height: 32 }}
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as "" | StaffRole)}
              >
                <option value="">All Roles</option>
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <select
                className="admin-input"
                style={{ height: 32 }}
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "DISABLED")
                }
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="DISABLED">Disabled</option>
              </select>
            </div>
          </div>

          {bootLoading ? (
            <div
              className="admin-card"
              style={{
                padding: 28,
                textAlign: "center",
                fontSize: 13,
                color: "var(--admin-ink-subtle)",
              }}
            >
              Loading staff directory…
            </div>
          ) : filteredStaff.length === 0 ? (
            <div
              className="admin-card"
              style={{
                padding: 28,
                textAlign: "center",
                fontSize: 13,
                color: "var(--admin-ink-subtle)",
              }}
            >
              No staff accounts match the current filters.
            </div>
          ) : (
            <div className="admin-card" style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr
                    style={{
                      background: "var(--admin-surface-muted)",
                      borderBottom: "1px solid var(--admin-border)",
                    }}
                  >
                    {[
                      "Member",
                      "Full Name",
                      "Role",
                      "Assigned Store",
                      "Sessions",
                      "Status",
                      "Actions",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          textAlign: "left",
                          padding: "11px 14px",
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: "0.05em",
                          textTransform: "uppercase",
                          color: "var(--admin-ink-muted)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map((s, idx) => {
                    const isSelf = s.id === currentStaff?.id;
                    const isEditing = editingStaffId === s.id;
                    const storeObj = s.assignedStoreId
                      ? storeMap.get(s.assignedStoreId)
                      : undefined;
                    const storeLabel = storeObj
                      ? `${storeObj.name} (${storeObj.code})`
                      : s.assignedStoreId ?? "All / Unassigned";

                    return (
                      <Fragment key={s.id}>
                        <tr
                          style={{
                            borderBottom:
                              !isEditing && idx === filteredStaff.length - 1
                                ? "none"
                                : "1px solid var(--admin-border)",
                            background: isEditing
                              ? "var(--admin-surface-muted)"
                              : "transparent",
                          }}
                        >
                          <td style={{ padding: "12px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <strong>{s.email}</strong>
                              {isSelf ? (
                                <span
                                  className="admin-badge admin-badge-ok"
                                  style={{ fontSize: 9.5, padding: "1px 6px" }}
                                >
                                  You
                                </span>
                              ) : null}
                            </div>
                            <div
                              style={{
                                marginTop: 2,
                                fontSize: 11,
                                color: "var(--admin-ink-subtle)",
                              }}
                            >
                              Added {formatIstDate(s.createdAt)}
                            </div>
                          </td>
                          <td style={{ padding: "12px 14px" }}>{s.fullName}</td>
                          <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            <span className="admin-badge">{s.role}</span>
                          </td>
                          <td style={{ padding: "12px 14px" }}>{storeLabel}</td>
                          <td
                            className="admin-tabular"
                            style={{ padding: "12px 14px", whiteSpace: "nowrap" }}
                          >
                            {s.activeSessions}
                          </td>
                          <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            <span
                              className={
                                s.isActive
                                  ? "admin-badge admin-badge-ok"
                                  : "admin-badge admin-badge-danger"
                              }
                            >
                              {s.isActive ? "Active" : "Disabled"}
                            </span>
                          </td>
                          <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            {canManageStaff ? (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  className="admin-btn-outline"
                                  style={{ height: 28, padding: "0 10px" }}
                                  onClick={() => (isEditing ? cancelEdit() : startEdit(s))}
                                >
                                  {isEditing ? "Cancel" : "Edit"}
                                </button>
                                {s.activeSessions > 0 ? (
                                  <button
                                    type="button"
                                    className="admin-btn-outline"
                                    style={{ height: 28, padding: "0 10px" }}
                                    disabled={busyRowId === s.id}
                                    onClick={() => void handleRevokeSessions(s)}
                                  >
                                    Revoke Sessions
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="admin-btn-outline"
                                  style={{ height: 28, padding: "0 10px" }}
                                  disabled={isSelf || busyRowId === s.id}
                                  title={
                                    isSelf
                                      ? "Cannot disable your own account"
                                      : undefined
                                  }
                                  onClick={() => void handleToggleActive(s)}
                                >
                                  {s.isActive ? "Disable" : "Enable"}
                                </button>
                              </div>
                            ) : (
                              <span
                                style={{
                                  fontSize: 11.5,
                                  color: "var(--admin-ink-subtle)",
                                }}
                              >
                                View only
                              </span>
                            )}
                          </td>
                        </tr>
                        {isEditing && canManageStaff ? (
                          <tr
                            style={{
                              borderBottom:
                                idx === filteredStaff.length - 1
                                  ? "none"
                                  : "1px solid var(--admin-border)",
                              background: "var(--admin-bg)",
                            }}
                          >
                            <td colSpan={7} style={{ padding: "14px 18px" }}>
                              <div
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                                  gap: 10,
                                  alignItems: "end",
                                }}
                              >
                                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                                  <span>Full Name</span>
                                  <input
                                    className="admin-input"
                                    value={editFullName}
                                    onChange={(e) => setEditFullName(e.target.value)}
                                  />
                                </label>
                                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                                  <span>
                                    Role {isSelf ? "(locked for own account)" : ""}
                                  </span>
                                  <select
                                    className="admin-input"
                                    value={editRole}
                                    disabled={isSelf}
                                    onChange={(e) =>
                                      setEditRole(e.target.value as StaffRole)
                                    }
                                  >
                                    {ALL_ROLES.map((r) => (
                                      <option key={r} value={r}>
                                        {r}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                                  <span>Assigned Store</span>
                                  <select
                                    className="admin-input"
                                    value={editStoreId}
                                    onChange={(e) => setEditStoreId(e.target.value)}
                                  >
                                    <option value="">All / Unassigned</option>
                                    {stores.map((st) => (
                                      <option key={st.id} value={st.id}>
                                        {st.name} ({st.code})
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                                  <span>Reset Password (optional, 10+)</span>
                                  <input
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Leave blank to keep current"
                                    className="admin-input"
                                    value={editResetPassword}
                                    onChange={(e) => setEditResetPassword(e.target.value)}
                                  />
                                </label>
                                <div style={{ display: "flex", gap: 8 }}>
                                  <button
                                    type="button"
                                    className="admin-btn-primary"
                                    disabled={savingEdit || editFullName.trim().length < 2}
                                    onClick={() => void handleSaveEdit(s)}
                                  >
                                    {savingEdit ? "Saving..." : "Save Changes"}
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-btn-outline"
                                    style={{ height: 38 }}
                                    disabled={savingEdit}
                                    onClick={cancelEdit}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* Role Permissions Reference */}
      <section className="admin-card" style={{ padding: 18 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
            Role Permissions Reference
          </h2>
          {canViewDirectory ? (
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
              onClick={() => setShowMatrix((v) => !v)}
            >
              {showMatrix ? "Hide" : "Show"} Matrix
            </button>
          ) : null}
        </div>
        {showMatrix || !canViewDirectory ? (
          <div
            style={{
              marginTop: 14,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: 10,
            }}
          >
            {ROLE_PERMISSIONS.map((item) => (
              <div
                key={item.role}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--admin-border)",
                  background: "var(--admin-bg)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span className="admin-badge" style={{ fontSize: 10 }}>
                    {item.role}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--admin-ink-subtle)",
                    }}
                  >
                    {item.scope}
                  </span>
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color: "var(--admin-ink-muted)",
                    lineHeight: 1.45,
                  }}
                >
                  {item.summary}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
