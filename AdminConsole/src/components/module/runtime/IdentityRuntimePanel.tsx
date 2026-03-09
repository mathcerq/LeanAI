"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RuntimeCard,
  RuntimeError,
  RuntimeLoading,
} from "@/components/module/runtime/RuntimeHelpers";
import {
  leanAiApi,
  type GroupRow,
  type GroupMember,
  type ApiKeyRow,
  type ApiKeyCreated,
  type SessionRow,
} from "@/lib/api/leanai";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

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

const STATUS_OPTIONS = ["ACTIVE", "INVITED", "BLOCKED"] as const;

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

/* ------------------------------------------------------------------ */
/*  Status badge helper                                                */
/* ------------------------------------------------------------------ */

function statusBadge(status: string) {
  const map: Record<string, string> = {
    ACTIVE: "badge badge-green",
    INVITED: "badge badge-yellow",
    BLOCKED: "badge badge-red",
    REVOKED: "badge badge-red",
    EXPIRED: "badge badge-gray",
  };
  return <span className={map[status] ?? "badge badge-gray"}>{status}</span>;
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export const IdentityRuntimePanel = ({ path }: { path: string }) => {
  /* ---- shared data ---- */
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  /* ---- inline editing state ---- */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, string>>({});

  /* ---- create-form states ---- */
  const [userForm, setUserForm] = useState({ name: "", email: "", password: "", role: "" });
  const [roleForm, setRoleForm] = useState({ name: "", permissions: [] as string[] });
  const [groupForm, setGroupForm] = useState({ name: "", description: "" });
  const [apiKeyForm, setApiKeyForm] = useState({ name: "", role_name: "", expires_at: "" });

  /* ---- group members expansion ---- */
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [addMemberUserId, setAddMemberUserId] = useState("");

  /* ---- newly created API key (shown once) ---- */
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<ApiKeyCreated | null>(null);

  /* ---- confirm delete ---- */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  /* ---------------------------------------------------------------- */
  /*  Data fetching                                                    */
  /* ---------------------------------------------------------------- */

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const p = path as IdentityPath;
      // Always load users & roles (needed across tabs)
      const [u, r] = await Promise.all([
        leanAiApi.listUsers(),
        leanAiApi.listRoles(),
      ]);
      setUsers(u);
      setRoles(r);

      if (p === "/identity/groups") {
        const g = await leanAiApi.listGroups();
        setGroups(g);
      }
      if (p === "/identity/api-keys") {
        const k = await leanAiApi.listApiKeys();
        setApiKeys(k);
      }
      if (p === "/identity/sessions") {
        const s = await leanAiApi.listSessions();
        setSessions(s);
      }
    } catch {
      setError("Failed to load identity data. Check API connection.");
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /* ---------------------------------------------------------------- */
  /*  Inline edit helpers                                              */
  /* ---------------------------------------------------------------- */

  const startEdit = (id: string, initialValues: Record<string, string>) => {
    setEditingId(id);
    setEditDraft(initialValues);
    setConfirmDeleteId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft({});
  };

  const draftField = (field: string) => editDraft[field] ?? "";
  const setDraftField = (field: string, value: string) =>
    setEditDraft((prev) => ({ ...prev, [field]: value }));

  /* ---------------------------------------------------------------- */
  /*  Mutation wrapper                                                 */
  /* ---------------------------------------------------------------- */

  const mutate = async (fn: () => Promise<unknown>, opts?: { keepEditing?: boolean }) => {
    setSaving(true);
    setError("");
    try {
      await fn();
      if (!opts?.keepEditing) cancelEdit();
      await fetchData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Operation failed.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  /* ================================================================ */
  /*  USERS                                                            */
  /* ================================================================ */

  const renderUsers = () => (
    <div className="space-y-6">
      <RuntimeCard title="Users">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Status</th>
                <th>Roles</th>
                <th className="w-48 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const isEditing = editingId === user.id;
                if (isEditing) {
                  return (
                    <tr key={user.id}>
                      <td>
                        <input
                          className="form-input"
                          value={draftField("name")}
                          onChange={(e) => setDraftField("name", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="form-input"
                          value={draftField("email")}
                          onChange={(e) => setDraftField("email", e.target.value)}
                        />
                      </td>
                      <td>
                        <select
                          className="form-input"
                          value={draftField("status")}
                          onChange={(e) => setDraftField("status", e.target.value)}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td>{user.roles.join(", ") || "-"}</td>
                      <td className="text-right space-x-2">
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={saving}
                          onClick={() =>
                            mutate(() =>
                              leanAiApi.updateUser(user.id, {
                                name: draftField("name"),
                                email: draftField("email"),
                                status: draftField("status"),
                              }),
                            )
                          }
                        >
                          {saving ? "Saving..." : "Save"}
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={cancelEdit}>
                          Cancel
                        </button>
                      </td>
                    </tr>
                  );
                }

                const isConfirmingDelete = confirmDeleteId === user.id;

                return (
                  <tr key={user.id}>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{statusBadge(user.status)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {user.roles.length === 0 && <span className="text-textMuted">-</span>}
                        {user.roles.map((role) => (
                          <span key={role} className="badge badge-gray inline-flex items-center gap-1">
                            {role}
                            <button
                              className="text-xs text-red-400 hover:text-red-300 ml-1"
                              title={`Remove ${role}`}
                              onClick={() => mutate(() => leanAiApi.removeUserRole(user.id, role))}
                            >
                              x
                            </button>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="text-right space-x-2">
                      <select
                        className="form-input inline-block w-auto btn-sm"
                        value=""
                        onChange={(e) => {
                          if (e.target.value)
                            mutate(() => leanAiApi.assignUserRole(user.id, e.target.value));
                        }}
                      >
                        <option value="" disabled>+ Role</option>
                        {roles
                          .filter((r) => !user.roles.includes(r.name))
                          .map((r) => (
                            <option key={r.id} value={r.name}>{r.name}</option>
                          ))}
                      </select>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          startEdit(user.id, {
                            name: user.name,
                            email: user.email,
                            status: user.status,
                          })
                        }
                      >
                        Edit
                      </button>
                      {isConfirmingDelete ? (
                        <>
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={saving}
                            onClick={() => mutate(() => leanAiApi.deleteUser(user.id))}
                          >
                            Confirm
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            No
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => setConfirmDeleteId(user.id)}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-textMuted">
                    No users found. Create one below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      {/* Create User */}
      <RuntimeCard title="Create User">
        <div className="grid gap-3 lg:grid-cols-5">
          <input
            className="form-input"
            placeholder="Name"
            value={userForm.name}
            onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
          />
          <input
            className="form-input"
            placeholder="Email"
            value={userForm.email}
            onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
          />
          <input
            className="form-input"
            type="password"
            placeholder="Password"
            value={userForm.password}
            onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
          />
          <select
            className="form-input"
            value={userForm.role}
            onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
          >
            <option value="">No initial role</option>
            {roles.map((r) => (
              <option key={r.id} value={r.name}>{r.name}</option>
            ))}
          </select>
          <button
            className="btn btn-primary"
            disabled={saving || !userForm.name.trim() || !userForm.email.trim() || !userForm.password.trim()}
            onClick={() =>
              mutate(async () => {
                await leanAiApi.createUser({
                  name: userForm.name.trim(),
                  email: userForm.email.trim(),
                  password: userForm.password.trim(),
                  role: userForm.role || undefined,
                });
                setUserForm({ name: "", email: "", password: "", role: "" });
              })
            }
          >
            {saving ? "Creating..." : "Create User"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );

  /* ================================================================ */
  /*  ROLES                                                            */
  /* ================================================================ */

  const renderRoles = () => {
    const togglePermission = (perm: string) => {
      setRoleForm((prev) => {
        const has = prev.permissions.includes(perm);
        return {
          ...prev,
          permissions: has
            ? prev.permissions.filter((p) => p !== perm)
            : [...prev.permissions, perm],
        };
      });
    };

    const toggleEditPermission = (perm: string) => {
      const current = (draftField("permissions") || "").split(",").filter(Boolean);
      const has = current.includes(perm);
      const next = has ? current.filter((p) => p !== perm) : [...current, perm];
      setDraftField("permissions", next.join(","));
    };

    return (
      <div className="space-y-6">
        <RuntimeCard title="Roles">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Permissions</th>
                  <th className="w-48 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => {
                  const isEditing = editingId === role.id;
                  const isConfirmingDelete = confirmDeleteId === role.id;

                  if (isEditing) {
                    const editPerms = (draftField("permissions") || "").split(",").filter(Boolean);
                    return (
                      <tr key={role.id}>
                        <td>
                          <span className="font-medium">{role.name}</span>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-2">
                            {permissionCatalog.map((p) => (
                              <label key={p.key} className="inline-flex items-center gap-1 text-xs cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={editPerms.includes(p.key)}
                                  onChange={() => toggleEditPermission(p.key)}
                                />
                                {p.key}
                              </label>
                            ))}
                          </div>
                        </td>
                        <td className="text-right space-x-2">
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={saving}
                            onClick={() => {
                              const perms = (draftField("permissions") || "").split(",").filter(Boolean);
                              // Delete and recreate since API has no updateRole
                              mutate(async () => {
                                await leanAiApi.deleteRole(role.id);
                                await leanAiApi.createRole({ name: role.name, permissions: perms });
                              });
                            }}
                          >
                            {saving ? "Saving..." : "Save"}
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={cancelEdit}>
                            Cancel
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={role.id}>
                      <td className="font-medium">{role.name}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {role.permissions.map((p) => (
                            <span key={p} className="badge badge-gray text-xs font-mono">{p}</span>
                          ))}
                        </div>
                      </td>
                      <td className="text-right space-x-2">
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            startEdit(role.id, {
                              permissions: role.permissions.join(","),
                            })
                          }
                        >
                          Edit
                        </button>
                        {isConfirmingDelete ? (
                          <>
                            <button
                              className="btn btn-danger btn-sm"
                              disabled={saving}
                              onClick={() => mutate(() => leanAiApi.deleteRole(role.id))}
                            >
                              Confirm
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              No
                            </button>
                          </>
                        ) : (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDeleteId(role.id)}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {roles.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center text-textMuted">
                      No roles found. Create one below.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </RuntimeCard>

        {/* Create Role */}
        <RuntimeCard title="Create Role">
          <div className="grid gap-3 lg:grid-cols-[1fr_3fr_auto]">
            <input
              className="form-input"
              placeholder="Role name"
              value={roleForm.name}
              onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-2 p-2 border border-border rounded-lg">
              {permissionCatalog.map((p) => (
                <label key={p.key} className="inline-flex items-center gap-1 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roleForm.permissions.includes(p.key)}
                    onChange={() => togglePermission(p.key)}
                  />
                  {p.key}
                </label>
              ))}
            </div>
            <button
              className="btn btn-primary"
              disabled={saving || !roleForm.name.trim() || roleForm.permissions.length === 0}
              onClick={() =>
                mutate(async () => {
                  await leanAiApi.createRole({
                    name: roleForm.name.trim(),
                    permissions: roleForm.permissions,
                  });
                  setRoleForm({ name: "", permissions: [] });
                })
              }
            >
              {saving ? "Creating..." : "Create Role"}
            </button>
          </div>
        </RuntimeCard>
      </div>
    );
  };

  /* ================================================================ */
  /*  PERMISSIONS (read-only matrix)                                   */
  /* ================================================================ */

  const toggleRolePermission = async (role: typeof roles[0], permKey: string) => {
    const has = role.permissions.includes("*") || role.permissions.includes(permKey);
    const newPerms = has
      ? role.permissions.filter((p) => p !== permKey && p !== "*")
      : [...role.permissions, permKey];
    await mutate(async () => {
      await leanAiApi.deleteRole(role.id);
      await leanAiApi.createRole({ name: role.name, permissions: newPerms });
    });
  };

  const renderPermissions = () => (
    <RuntimeCard title="Permission Matrix">
      <p className="text-xs text-textMuted mb-4">
        Click a cell to toggle permission for that role.
      </p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="preview-table">
          <thead>
            <tr>
              <th>Permission</th>
              <th>Description</th>
              {roles.map((role) => (
                <th key={role.id} className="text-center">{role.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissionCatalog.map((perm) => (
              <tr key={perm.key}>
                <td className="font-mono text-xs">{perm.key}</td>
                <td className="text-xs">{perm.description}</td>
                {roles.map((role) => {
                  const has = role.permissions.includes("*") || role.permissions.includes(perm.key);
                  return (
                    <td key={`${role.id}-${perm.key}`} className="text-center">
                      <button
                        className={`badge ${has ? "badge-green" : "badge-gray"} text-xs cursor-pointer hover:opacity-80`}
                        disabled={saving}
                        onClick={() => toggleRolePermission(role, perm.key)}
                      >
                        {has ? "YES" : "-"}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RuntimeCard>
  );

  /* ================================================================ */
  /*  GROUPS                                                           */
  /* ================================================================ */

  const loadGroupMembers = async (groupId: string) => {
    if (expandedGroupId === groupId) {
      setExpandedGroupId(null);
      setGroupMembers([]);
      return;
    }
    try {
      const members = await leanAiApi.listGroupMembers(groupId);
      setGroupMembers(members);
      setExpandedGroupId(groupId);
      setAddMemberUserId("");
    } catch {
      setError("Failed to load group members.");
    }
  };

  const renderGroups = () => (
    <div className="space-y-6">
      <RuntimeCard title="Groups">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th className="text-center">Members</th>
                <th className="w-48 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => {
                const isConfirmingDelete = confirmDeleteId === group.id;
                const isExpanded = expandedGroupId === group.id;

                return (
                  <>
                    <tr key={group.id}>
                      <td className="font-medium">{group.name}</td>
                      <td className="text-xs text-textMuted">{group.description || "-"}</td>
                      <td className="text-center">
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => loadGroupMembers(group.id)}
                        >
                          {group.member_count} member{group.member_count !== 1 ? "s" : ""}
                          {isExpanded ? " [-]" : " [+]"}
                        </button>
                      </td>
                      <td className="text-right space-x-2">
                        {isConfirmingDelete ? (
                          <>
                            <button
                              className="btn btn-danger btn-sm"
                              disabled={saving}
                              onClick={() => mutate(() => leanAiApi.deleteGroup(group.id))}
                            >
                              Confirm
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              No
                            </button>
                          </>
                        ) : (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDeleteId(group.id)}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${group.id}-members`}>
                        <td colSpan={4} className="p-0">
                          <div className="p-4 bg-surface border-t border-border">
                            <div className="text-sm font-medium mb-3">Members of {group.name}</div>

                            {/* Member list */}
                            {groupMembers.length > 0 ? (
                              <div className="space-y-2 mb-4">
                                {groupMembers.map((member) => (
                                  <div
                                    key={member.id}
                                    className="flex items-center justify-between p-2 rounded border border-border"
                                  >
                                    <div className="text-sm">
                                      <span className="font-medium">{member.name}</span>{" "}
                                      <span className="text-textMuted">{member.email}</span>{" "}
                                      {statusBadge(member.status)}
                                    </div>
                                    <button
                                      className="btn btn-danger btn-sm"
                                      disabled={saving}
                                      onClick={() =>
                                        mutate(async () => {
                                          await leanAiApi.removeGroupMember(group.id, member.id);
                                          const updated = await leanAiApi.listGroupMembers(group.id);
                                          setGroupMembers(updated);
                                        }, { keepEditing: true })
                                      }
                                    >
                                      Remove
                                    </button>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-textMuted mb-4">No members yet.</p>
                            )}

                            {/* Add member */}
                            <div className="grid gap-2 grid-cols-[1fr_auto]">
                              <select
                                className="form-input"
                                value={addMemberUserId}
                                onChange={(e) => setAddMemberUserId(e.target.value)}
                              >
                                <option value="" disabled>Select user to add...</option>
                                {users
                                  .filter((u) => !groupMembers.some((m) => m.id === u.id))
                                  .map((u) => (
                                    <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                                  ))}
                              </select>
                              <button
                                className="btn btn-primary btn-sm"
                                disabled={saving || !addMemberUserId}
                                onClick={() =>
                                  mutate(async () => {
                                    await leanAiApi.addGroupMember(group.id, addMemberUserId);
                                    const updated = await leanAiApi.listGroupMembers(group.id);
                                    setGroupMembers(updated);
                                    setAddMemberUserId("");
                                  }, { keepEditing: true })
                                }
                              >
                                Add
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
              {groups.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-textMuted">
                    No groups found. Create one below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      {/* Create Group */}
      <RuntimeCard title="Create Group">
        <div className="grid gap-3 lg:grid-cols-3">
          <input
            className="form-input"
            placeholder="Group name"
            value={groupForm.name}
            onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
          />
          <input
            className="form-input"
            placeholder="Description (optional)"
            value={groupForm.description}
            onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
          />
          <button
            className="btn btn-primary"
            disabled={saving || !groupForm.name.trim()}
            onClick={() =>
              mutate(async () => {
                await leanAiApi.createGroup({
                  name: groupForm.name.trim(),
                  description: groupForm.description.trim() || undefined,
                });
                setGroupForm({ name: "", description: "" });
              })
            }
          >
            {saving ? "Creating..." : "Create Group"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );

  /* ================================================================ */
  /*  API KEYS                                                         */
  /* ================================================================ */

  const renderApiKeys = () => (
    <div className="space-y-6">
      {/* Show newly created key banner */}
      {newlyCreatedKey && (
        <RuntimeCard title="API Key Created">
          <div className="p-4 rounded-lg border border-green-600 bg-green-900/20">
            <p className="text-sm font-medium mb-2">
              Save this key now. It will not be shown again.
            </p>
            <div className="grid gap-2 grid-cols-[auto_1fr] text-sm">
              <span className="text-textMuted">Name:</span>
              <span>{newlyCreatedKey.name}</span>
              <span className="text-textMuted">Key:</span>
              <code className="font-mono text-xs bg-surface p-1 rounded break-all select-all">
                {newlyCreatedKey.key}
              </code>
            </div>
            <button
              className="btn btn-ghost btn-sm mt-3"
              onClick={() => setNewlyCreatedKey(null)}
            >
              Dismiss
            </button>
          </div>
        </RuntimeCard>
      )}

      <RuntimeCard title="API Keys">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Prefix</th>
                <th>Role</th>
                <th>Status</th>
                <th>Expires</th>
                <th>Created</th>
                <th className="w-48 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {apiKeys.map((key) => {
                const isConfirmingDelete = confirmDeleteId === key.id;
                const isActive = key.status === "ACTIVE";

                return (
                  <tr key={key.id}>
                    <td className="font-medium">{key.name}</td>
                    <td className="font-mono text-xs">{key.key_prefix}...</td>
                    <td>{key.role_name || "-"}</td>
                    <td>{statusBadge(key.status)}</td>
                    <td className="text-xs">
                      {key.expires_at
                        ? new Date(key.expires_at).toLocaleDateString()
                        : "Never"}
                    </td>
                    <td className="text-xs">
                      {new Date(key.created_at).toLocaleDateString()}
                    </td>
                    <td className="text-right space-x-2">
                      {isActive && (
                        <button
                          className="btn btn-ghost btn-sm"
                          disabled={saving}
                          onClick={() => mutate(() => leanAiApi.revokeApiKey(key.id))}
                        >
                          Revoke
                        </button>
                      )}
                      {isConfirmingDelete ? (
                        <>
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={saving}
                            onClick={() => mutate(() => leanAiApi.deleteApiKey(key.id))}
                          >
                            Confirm
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            No
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => setConfirmDeleteId(key.id)}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {apiKeys.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-textMuted">
                    No API keys found. Create one below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      {/* Create API Key */}
      <RuntimeCard title="Create API Key">
        <div className="grid gap-3 lg:grid-cols-4">
          <input
            className="form-input"
            placeholder="Key name"
            value={apiKeyForm.name}
            onChange={(e) => setApiKeyForm({ ...apiKeyForm, name: e.target.value })}
          />
          <select
            className="form-input"
            value={apiKeyForm.role_name}
            onChange={(e) => setApiKeyForm({ ...apiKeyForm, role_name: e.target.value })}
          >
            <option value="">No role (optional)</option>
            {roles.map((r) => (
              <option key={r.id} value={r.name}>{r.name}</option>
            ))}
          </select>
          <input
            className="form-input"
            type="date"
            placeholder="Expiry (optional)"
            value={apiKeyForm.expires_at}
            onChange={(e) => setApiKeyForm({ ...apiKeyForm, expires_at: e.target.value })}
          />
          <button
            className="btn btn-primary"
            disabled={saving || !apiKeyForm.name.trim()}
            onClick={() =>
              mutate(async () => {
                const result = await leanAiApi.createApiKey({
                  name: apiKeyForm.name.trim(),
                  role_name: apiKeyForm.role_name || undefined,
                  expires_at: apiKeyForm.expires_at || undefined,
                });
                setNewlyCreatedKey(result);
                setApiKeyForm({ name: "", role_name: "", expires_at: "" });
              })
            }
          >
            {saving ? "Creating..." : "Create API Key"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );

  /* ================================================================ */
  /*  SESSIONS                                                         */
  /* ================================================================ */

  const renderSessions = () => {
    const activeSessions = sessions.filter((s) => s.status === "ACTIVE");
    const uniqueUserIds = [...new Set(activeSessions.map((s) => s.user_id))];

    return (
      <div className="space-y-6">
        <RuntimeCard title="Active Sessions">
          {/* Bulk revoke per user */}
          {uniqueUserIds.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {uniqueUserIds.map((uid) => {
                const userName = activeSessions.find((s) => s.user_id === uid)?.user_name ?? uid;
                return (
                  <button
                    key={uid}
                    className="btn btn-ghost btn-sm"
                    disabled={saving}
                    onClick={() => mutate(() => leanAiApi.revokeAllUserSessions(uid))}
                  >
                    Revoke all for {userName}
                  </button>
                );
              })}
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>IP</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Last Activity</th>
                  <th>Expires</th>
                  <th className="w-32 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => {
                  const isActive = session.status === "ACTIVE";

                  return (
                    <tr key={session.id}>
                      <td>
                        <div className="text-sm font-medium">{session.user_name}</div>
                        <div className="text-xs text-textMuted">{session.user_email}</div>
                      </td>
                      <td className="font-mono text-xs">{session.ip_address || "-"}</td>
                      <td>{statusBadge(session.status)}</td>
                      <td className="text-xs">
                        {new Date(session.created_at).toLocaleString()}
                      </td>
                      <td className="text-xs">
                        {new Date(session.last_activity).toLocaleString()}
                      </td>
                      <td className="text-xs">
                        {new Date(session.expires_at).toLocaleString()}
                      </td>
                      <td className="text-right">
                        {isActive && (
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={saving}
                            onClick={() => mutate(() => leanAiApi.revokeSession(session.id))}
                          >
                            Revoke
                          </button>
                        )}
                        {session.status === "REVOKED" && (
                          <span className="text-xs text-textMuted">
                            {session.revoked_at
                              ? new Date(session.revoked_at).toLocaleDateString()
                              : "Revoked"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {sessions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-textMuted">
                      No sessions found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </RuntimeCard>
      </div>
    );
  };

  /* ================================================================ */
  /*  Loading / Error states                                           */
  /* ================================================================ */

  if (loading) {
    return (
      <RuntimeCard title="Identity">
        <RuntimeLoading message="Fetching identity data..." />
      </RuntimeCard>
    );
  }

  /* ================================================================ */
  /*  Route switch                                                     */
  /* ================================================================ */

  return (
    <div>
      {error && (
        <div className="mb-4">
          <RuntimeError message={error} />
        </div>
      )}

      {(() => {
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
      })()}
    </div>
  );
};
