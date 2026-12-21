"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar } from "../../../components/ui/info-bar";

interface StaffRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  assignedStoreId: string | null;
  isActive: boolean;
  createdAt: string;
}

export default function AdminStaffAccessPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("CATALOGUE_MANAGER");
  const [password, setPassword] = useState("");

  // Change own password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const res = await fetch("/admin/api/admin/staff", { cache: "no-store" });
    const b = (await res.json()) as { items?: StaffRow[]; error?: { message?: string } };
    if (res.ok) setStaff(b.items ?? []);
    else setErr(b.error?.message ?? "Failed to load staff directory.");
  }

  useEffect(() => {
    void load();
  }, []);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), fullName: fullName.trim(), role, password }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed to create staff member."); return; }
    setMsg(`Created staff account ${email.trim()}.`);
    setEmail(""); setFullName(""); setPassword("");
    await load();
  }

  async function toggleActive(s: StaffRow) {
    setMsg(""); setErr("");
    const res = await fetch(`/admin/api/admin/staff/${encodeURIComponent(s.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Unable to update staff status."); return; }
    await load();
  }

  async function changeOwnPassword(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Password change failed."); return; }
    setMsg("Password updated and all prior sessions revoked.");
    setCurrentPassword(""); setNewPassword("");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Staff &amp; Roles</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Role-based access control (RBAC) and instant password rotation for your operations team.
        </p>
      </div>

      <InfoBar
        title="Least-Privilege Security"
        description="Assign exact roles so dispatch staff can pack/ship without changing silver rates, and auditors stay read-only. Changing your password here immediately hashes it with PBKDF2-SHA256 (100,000 iterations) and revokes old refresh tokens."
        affects={["Admin Access", "POS Access", "Audit Attribution"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <form onSubmit={(e) => void changeOwnPassword(e)} className="admin-card" style={{ padding: 20, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 220px" }}>
          <span>Current Password</span>
          <input type="password" required minLength={8} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="admin-input" />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 220px" }}>
          <span>New Password (min 10 chars)</span>
          <input type="password" required minLength={10} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="admin-input" />
        </label>
        <button type="submit" className="admin-btn-primary">Change My Password</button>
      </form>

      <form onSubmit={(e) => void createStaff(e)} className="admin-card" style={{ padding: 20, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="admin-input" />
        <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="admin-input" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="admin-input">
          <option value="ADMIN">ADMIN</option>
          <option value="CATALOGUE_MANAGER">CATALOGUE_MANAGER</option>
          <option value="STORE_MANAGER">STORE_MANAGER</option>
          <option value="DISPATCH_STAFF">DISPATCH_STAFF</option>
          <option value="CASHIER">CASHIER</option>
          <option value="AUDITOR">AUDITOR</option>
        </select>
        <input type="password" required minLength={10} placeholder="Initial Password (10+)" value={password} onChange={(e) => setPassword(e.target.value)} className="admin-input" />
        <button type="submit" className="admin-btn-primary">Add Staff Member</button>
      </form>

      <DataTable
        headers={["Email", "Name", "Role", "Status", "Toggle"]}
        rows={staff.map((s) => [
          <strong key="e">{s.email}</strong>,
          s.fullName,
          <span key="r" className="admin-badge">{s.role}</span>,
          <span key="st" className={s.isActive ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-danger"}>{s.isActive ? "Active" : "Disabled"}</span>,
          <button key="t" type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void toggleActive(s)}>
            {s.isActive ? "Disable" : "Enable"}
          </button>,
        ])}
      />
    </div>
  );
}
