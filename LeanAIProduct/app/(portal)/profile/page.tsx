"use client";

import { useState } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { portalApi } from "@/lib/api/portal-api";

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [pwLoading, setPwLoading] = useState(false);

  const handleProfileSave = async () => {
    setProfileMsg(null);
    setProfileLoading(true);
    try {
      await portalApi.updateProfile({ name, email });
      updateUser({ name, email });
      setProfileMsg({ type: "ok", text: "Profile updated successfully." });
    } catch (err: any) {
      setProfileMsg({ type: "err", text: err?.message ?? "Failed to update profile." });
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async () => {
    setPwMsg(null);
    if (newPassword.length < 6) {
      setPwMsg({ type: "err", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: "err", text: "Passwords do not match." });
      return;
    }
    setPwLoading(true);
    try {
      await portalApi.changePassword(currentPassword, newPassword);
      setPwMsg({ type: "ok", text: "Password changed successfully." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setPwMsg({ type: "err", text: err?.message ?? "Failed to change password." });
    } finally {
      setPwLoading(false);
    }
  };

  if (!user) {
    return <p className="text-textMuted p-6">Not authenticated.</p>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 p-6">
      <h1 className="text-2xl font-bold">Profile &amp; Settings</h1>

      {/* Profile Section */}
      <section className="preview-card p-6 space-y-4">
        <h2 className="text-lg font-semibold">Personal Information</h2>

        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Name</label>
            <input
              className="form-input w-full"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Email</label>
            <input
              className="form-input w-full"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Roles</label>
            <p className="text-sm">{user.roles.join(", ")}</p>
          </div>
        </div>

        {profileMsg && (
          <p className={profileMsg.type === "ok" ? "text-green-500 text-sm" : "text-red-500 text-sm"}>
            {profileMsg.text}
          </p>
        )}

        <button
          className="btn btn-primary"
          disabled={profileLoading}
          onClick={handleProfileSave}
        >
          {profileLoading ? "Saving..." : "Save Changes"}
        </button>
      </section>

      {/* Password Section */}
      <section className="preview-card p-6 space-y-4">
        <h2 className="text-lg font-semibold">Change Password</h2>

        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Current Password</label>
            <input
              className="form-input w-full"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">New Password</label>
            <input
              className="form-input w-full"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Confirm New Password</label>
            <input
              className="form-input w-full"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>

        {pwMsg && (
          <p className={pwMsg.type === "ok" ? "text-green-500 text-sm" : "text-red-500 text-sm"}>
            {pwMsg.text}
          </p>
        )}

        <button
          className="btn btn-primary"
          disabled={pwLoading}
          onClick={handleChangePassword}
        >
          {pwLoading ? "Changing..." : "Change Password"}
        </button>
      </section>
    </div>
  );
}
