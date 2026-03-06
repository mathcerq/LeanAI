"use client";

import { useMemo, useState } from "react";
import { RuntimeCard } from "@/components/module/runtime/RuntimeHelpers";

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

interface GroupRow {
  id: string;
  name: string;
  members: string[];
}

interface ApiKeyRow {
  id: string;
  label: string;
  role: string;
  lastUsed: string;
  status: "ACTIVE" | "REVOKED";
}

interface SessionRow {
  id: string;
  user: string;
  startedAt: string;
  lastActivity: string;
  status: "ACTIVE" | "CLOSED";
}

const initialUsers: UserRow[] = [
  { id: "usr-01", name: "Ana Carvalho", email: "ana@leanai.local", status: "ACTIVE", roles: ["ADMIN"] },
  { id: "usr-02", name: "Bruno Lima", email: "bruno@leanai.local", status: "INVITED", roles: ["GOVERNANCE_MANAGER"] },
  { id: "usr-03", name: "Carla Torres", email: "carla@leanai.local", status: "ACTIVE", roles: ["AI_MANAGER", "KNOWLEDGE_MANAGER"] },
];

const initialRoles: RoleRow[] = [
  { id: "rol-01", name: "ADMIN", permissions: ["users:write", "governance:write", "resources:write"] },
  { id: "rol-02", name: "GOVERNANCE_MANAGER", permissions: ["governance:write", "workflow:write", "insights:read"] },
  { id: "rol-03", name: "VIEWER", permissions: ["dashboard:read", "initiatives:read", "system:read"] },
];

const initialGroups: GroupRow[] = [
  { id: "grp-01", name: "Governance Committee", members: ["Ana Carvalho", "Bruno Lima"] },
  { id: "grp-02", name: "AI Ops", members: ["Carla Torres"] },
];

const initialApiKeys: ApiKeyRow[] = [
  { id: "key-01", label: "admin-key", role: "ADMIN", lastUsed: "2026-03-06T10:40:00Z", status: "ACTIVE" },
  { id: "key-02", label: "auditor-key", role: "AUDITOR", lastUsed: "2026-03-05T16:11:00Z", status: "ACTIVE" },
  { id: "key-03", label: "legacy-key", role: "SERVICE", lastUsed: "2026-02-28T19:22:00Z", status: "REVOKED" },
];

const initialSessions: SessionRow[] = [
  { id: "ses-01", user: "Ana Carvalho", startedAt: "2026-03-06T08:00:00Z", lastActivity: "2026-03-06T11:20:00Z", status: "ACTIVE" },
  { id: "ses-02", user: "Carla Torres", startedAt: "2026-03-06T09:10:00Z", lastActivity: "2026-03-06T10:59:00Z", status: "ACTIVE" },
  { id: "ses-03", user: "Bruno Lima", startedAt: "2026-03-05T13:00:00Z", lastActivity: "2026-03-05T13:20:00Z", status: "CLOSED" },
];

const permissionCatalog = [
  { key: "users:write", description: "Manage users, roles and groups" },
  { key: "governance:write", description: "Configure gate and PRiSM policies" },
  { key: "resources:write", description: "Register resources and mappings" },
  { key: "workflow:write", description: "Configure stages and transitions" },
  { key: "insights:read", description: "Read analytics and executive insights" },
  { key: "dashboard:read", description: "Read dashboard KPI and runtime status" },
  { key: "system:read", description: "Read health, logs and metrics" },
];

export const IdentityRuntimePanel = ({ path }: { path: string }) => {
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [roles, setRoles] = useState<RoleRow[]>(initialRoles);
  const [groups, setGroups] = useState<GroupRow[]>(initialGroups);
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>(initialApiKeys);
  const [sessions, setSessions] = useState<SessionRow[]>(initialSessions);

  const [userForm, setUserForm] = useState({ name: "", email: "", role: "VIEWER" });
  const [roleForm, setRoleForm] = useState({ name: "", permissionsCsv: "dashboard:read" });
  const [groupForm, setGroupForm] = useState({ name: "" });
  const [keyForm, setKeyForm] = useState({ label: "", role: "SERVICE" });

  const groupableUsers = useMemo(() => users.map((user) => user.name), [users]);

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
                  <td>{user.roles.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Create User">
        <div className="grid gap-3 lg:grid-cols-4">
          <input className="form-input" placeholder="Name" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} />
          <input className="form-input" placeholder="Email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          <select className="form-input" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
            <option>ADMIN</option>
            <option>GOVERNANCE_MANAGER</option>
            <option>AI_MANAGER</option>
            <option>KNOWLEDGE_MANAGER</option>
            <option>VIEWER</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!userForm.name.trim() || !userForm.email.trim()) return;
              setUsers((prev) => [
                {
                  id: `usr-${String(prev.length + 1).padStart(2, "0")}`,
                  name: userForm.name.trim(),
                  email: userForm.email.trim(),
                  status: "INVITED",
                  roles: [userForm.role],
                },
                ...prev,
              ]);
              setUserForm({ name: "", email: "", role: "VIEWER" });
            }}
          >
            Create User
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
              <div className="text-sm font-medium">{user.name}</div>
              <select
                className="form-input"
                value={user.roles[0] ?? "VIEWER"}
                onChange={(e) => {
                  const value = e.target.value;
                  setUsers((prev) => prev.map((entry) => (entry.id === user.id ? { ...entry, roles: [value] } : entry)));
                }}
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.name}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </RuntimeCard>

      <RuntimeCard title="Create Role">
        <div className="grid gap-3 lg:grid-cols-3">
          <input className="form-input" placeholder="Role name" value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} />
          <input
            className="form-input"
            placeholder="permissions csv"
            value={roleForm.permissionsCsv}
            onChange={(e) => setRoleForm({ ...roleForm, permissionsCsv: e.target.value })}
          />
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!roleForm.name.trim()) return;
              setRoles((prev) => [
                {
                  id: `rol-${String(prev.length + 1).padStart(2, "0")}`,
                  name: roleForm.name.trim().toUpperCase(),
                  permissions: roleForm.permissionsCsv
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean),
                },
                ...prev,
              ]);
              setRoleForm({ name: "", permissionsCsv: "dashboard:read" });
            }}
          >
            Create Role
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
                  <td key={`${role.id}-${permission.key}`}>{role.permissions.includes(permission.key) ? "YES" : "-"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RuntimeCard>
  );

  const renderGroups = () => (
    <div className="space-y-6">
      <RuntimeCard title="Group Management">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Group</th>
                <th>Members</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <tr key={group.id}>
                  <td>{group.name}</td>
                  <td>{group.members.join(", ") || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Create Group">
        <div className="grid gap-3 lg:grid-cols-[2fr_3fr_auto]">
          <input className="form-input" placeholder="Group name" value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} />
          <select
            className="form-input"
            onChange={(e) => {
              const user = e.target.value;
              if (!user) return;
              setGroups((prev) => {
                if (prev.length === 0) return prev;
                const [first, ...rest] = prev;
                if (first.members.includes(user)) return prev;
                return [{ ...first, members: [...first.members, user] }, ...rest];
              });
              e.target.value = "";
            }}
            defaultValue=""
          >
            <option value="" disabled>
              Add member to first group
            </option>
            {groupableUsers.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!groupForm.name.trim()) return;
              setGroups((prev) => [
                {
                  id: `grp-${String(prev.length + 1).padStart(2, "0")}`,
                  name: groupForm.name.trim(),
                  members: [],
                },
                ...prev,
              ]);
              setGroupForm({ name: "" });
            }}
          >
            Create Group
          </button>
        </div>
      </RuntimeCard>
    </div>
  );

  const renderApiKeys = () => (
    <div className="space-y-6">
      <RuntimeCard title="API Keys">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Role</th>
                <th>Last Used</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {apiKeys.map((key) => (
                <tr key={key.id}>
                  <td>{key.label}</td>
                  <td>{key.role}</td>
                  <td>{new Date(key.lastUsed).toLocaleString()}</td>
                  <td>{key.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Create / Revoke API Key">
        <div className="grid gap-3 lg:grid-cols-3">
          <input className="form-input" placeholder="Key label" value={keyForm.label} onChange={(e) => setKeyForm({ ...keyForm, label: e.target.value })} />
          <select className="form-input" value={keyForm.role} onChange={(e) => setKeyForm({ ...keyForm, role: e.target.value })}>
            <option>SERVICE</option>
            <option>ADMIN</option>
            <option>AUDITOR</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!keyForm.label.trim()) return;
              setApiKeys((prev) => [
                {
                  id: `key-${String(prev.length + 1).padStart(2, "0")}`,
                  label: keyForm.label.trim(),
                  role: keyForm.role,
                  lastUsed: new Date().toISOString(),
                  status: "ACTIVE",
                },
                ...prev,
              ]);
              setKeyForm({ label: "", role: "SERVICE" });
            }}
          >
            Create Key
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {apiKeys
            .filter((item) => item.status === "ACTIVE")
            .map((item) => (
              <button
                key={item.id}
                className="btn btn-ghost"
                onClick={() => setApiKeys((prev) => prev.map((entry) => (entry.id === item.id ? { ...entry, status: "REVOKED" } : entry)))}
              >
                Revoke {item.label}
              </button>
            ))}
        </div>
      </RuntimeCard>
    </div>
  );

  const renderSessions = () => (
    <RuntimeCard title="Sessions">
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="preview-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Started</th>
              <th>Last Activity</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((session) => (
              <tr key={session.id}>
                <td>{session.user}</td>
                <td>{new Date(session.startedAt).toLocaleString()}</td>
                <td>{new Date(session.lastActivity).toLocaleString()}</td>
                <td>{session.status}</td>
                <td>
                  {session.status === "ACTIVE" ? (
                    <button
                      className="btn btn-ghost"
                      onClick={() => setSessions((prev) => prev.map((entry) => (entry.id === session.id ? { ...entry, status: "CLOSED" } : entry)))}
                    >
                      Revoke
                    </button>
                  ) : (
                    "-"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
      return renderGroups();
    case "/identity/api-keys":
      return renderApiKeys();
    case "/identity/sessions":
      return renderSessions();
    default:
      return null;
  }
};
