"use client";

import { useEffect, useState } from "react";
import { RuntimeCard } from "@/components/module/runtime/RuntimeHelpers";
import { apiFetch } from "@/lib/api/client";

type IdentityPath =
  | "/identity/users"
  | "/identity/roles"
  | "/identity/permissions"
  | "/identity/groups"
  | "/identity/api-keys"
  | "/identity/sessions";

interface UserRow {
  id: string;
  name: string;
  email: string;
  status: "ACTIVE" | "INVITED" | "BLOCKED";
  roles: string[];
}

interface RoleRow {
  id: string;
  name: string;
  permissions: string[];
}

const permissionCatalog = [
  { key: "*", description: "Full access (super admin)" },
  { key: "users:write", description: "Manage users, roles and groups" },
  { key: "governance:write", description: "Configure gate and PRiSM policies" },
  { key: "resources:write", description: "Register resources and mappings" },
  { key: "workflow:write", description: "Configure stages and transitions" },
  { key: "knowledge:write", description: "Manage knowledge base items" },
  { key: "insights:read", description: "Read analytics and executive insights" },
  { key: "dashboard:read", description: "Read dashboard KPI and runtime status" },
  { key: "system:read", description: "Read health, logs and metrics" },
];

export const IdentityRuntimePanel = ({ path }: { path: string }) => {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [userForm, setUserForm] = useState({ name: "", email: "", password: "", role: "VIEWER" });
  const [roleForm, setRoleForm] = useState({ name: "", permissionsCsv: "dashboard:read" });
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [u, r] = await Promise.all([
        apiFetch<UserRow[]>("/api/v1/identity/users"),
        apiFetch<RoleRow[]>("/api/v1/identity/roles"),
      ]);
      setUsers(u);
      setRoles(r);
    } catch {
      setError("Failed to load identity data. Check API connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) return <RuntimeCard title="Loading..."><p className="text-sm text-textMuted">Fetching identity data...</p></RuntimeCard>;
  if (error) return <RuntimeCard title="Error"><p className="text-sm text-red-400">{error}</p></RuntimeCard>;

  const handleCreateUser = async () => {
    if (!userForm.name.trim() || !userForm.email.trim() || !userForm.password.trim()) return;
    setSaving(true);
    try {
      await apiFetch("/api/v1/identity/users", {
        method: "POST",
        body: JSON.stringify({
          name: userForm.name.trim(),
          email: userForm.email.trim(),
          password: userForm.password.trim(),
          role: userForm.role,
        }),
      });
      setUserForm({ name: "", email: "", password: "", role: "VIEWER" });
      await fetchData();
    } catch {
      setError("Failed to create user.");
    } finally {
      setSaving(false);
    }
  };

  const handleAssignRole = async (userId: string, roleName: string) => {
    try {
      await apiFetch(`/api/v1/identity/users/${userId}/roles`, {
        method: "POST",
        body: JSON.stringify({ role_name: roleName }),
      });
      await fetchData();
    } catch {
      setError("Failed to assign role.");
    }
  };

  const handleCreateRole = async () => {
    if (!roleForm.name.trim()) return;
    setSaving(true);
    try {
      await apiFetch("/api/v1/identity/roles", {
        method: "POST",
        body: JSON.stringify({
          name: roleForm.name.trim(),
          permissions: roleForm.permissionsCsv.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      setRoleForm({ name: "", permissionsCsv: "dashboard:read" });
      await fetchData();
    } catch {
      setError("Failed to create role.");
    } finally {
      setSaving(false);
    }
  };

  const renderUsers = () => (
    <div className="space-y-6">
      <RuntimeCard title="Users Table">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Status</th>
                <th>Roles</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{user.status}</td>
                  <td>{user.roles.join(", ") || "-"}</td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan={4} className="text-center text-textMuted">No users found. Create one below.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Create User">
        <div className="grid gap-3 lg:grid-cols-5">
          <input className="form-input" placeholder="Name" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} />
          <input className="form-input" placeholder="Email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          <input className="form-input" type="password" placeholder="Password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
          <select className="form-input" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
            {roles.map((r) => (
              <option key={r.id} value={r.name}>{r.name}</option>
            ))}
          </select>
          <button className="btn btn-primary" onClick={handleCreateUser} disabled={saving}>
            {saving ? "Creating..." : "Create User"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );

  const renderRoles = () => (
    <div className="space-y-6">
      <RuntimeCard title="Roles Table">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Permissions</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id}>
                  <td>{role.name}</td>
                  <td>{role.permissions.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Role Assignment">
        <div className="space-y-3">
          {users.map((user) => (
            <div key={user.id} className="grid gap-3 lg:grid-cols-[2fr_3fr] items-center">
              <div className="text-sm font-medium">{user.name} <span className="text-textMuted">({user.roles.join(", ") || "none"})</span></div>
              <select
                className="form-input"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handleAssignRole(user.id, e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="" disabled>Assign role...</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.name}>{role.name}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </RuntimeCard>

      <RuntimeCard title="Create Role">
        <div className="grid gap-3 lg:grid-cols-3">
          <input className="form-input" placeholder="Role name" value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} />
          <input className="form-input" placeholder="permissions csv" value={roleForm.permissionsCsv} onChange={(e) => setRoleForm({ ...roleForm, permissionsCsv: e.target.value })} />
          <button className="btn btn-primary" onClick={handleCreateRole} disabled={saving}>
            {saving ? "Creating..." : "Create Role"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );

  const renderPermissions = () => (
    <RuntimeCard title="Permission Matrix">
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="preview-table">
          <thead>
            <tr>
              <th>Permission</th>
              <th>Description</th>
              {roles.map((role) => (
                <th key={role.id}>{role.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissionCatalog.map((permission) => (
              <tr key={permission.key}>
                <td className="font-mono text-xs">{permission.key}</td>
                <td>{permission.description}</td>
                {roles.map((role) => (
                  <td key={`${role.id}-${permission.key}`}>
                    {role.permissions.includes("*") || role.permissions.includes(permission.key) ? "YES" : "-"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RuntimeCard>
  );

  const renderPlaceholder = (title: string) => (
    <RuntimeCard title={title}>
      <p className="text-sm text-textMuted">This feature will be available in a future release.</p>
    </RuntimeCard>
  );

  switch (path as IdentityPath) {
    case "/identity/users":
      return renderUsers();
    case "/identity/roles":
      return renderRoles();
    case "/identity/permissions":
      return renderPermissions();
    case "/identity/groups":
      return renderPlaceholder("Group Management");
    case "/identity/api-keys":
      return renderPlaceholder("API Key Management");
    case "/identity/sessions":
      return renderPlaceholder("Session Management");
    default:
      return null;
  }
};
