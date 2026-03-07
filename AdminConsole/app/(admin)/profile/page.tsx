"use client";

import { useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import { apiFetch, ApiError } from "@/lib/api/client";

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const updateUser = useAuthStore((s) => s.updateUser);

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");
  const [passwordErr, setPasswordErr] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    setSavingProfile(true);

    try {
      const data = await apiFetch<{ id: string; name: string; email: string; roles: string[] }>("/api/v1/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ name, email }),
      });
      updateUser({ name: data.name, email: data.email });
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(err instanceof ApiError ? ((err.payload as any)?.message ?? "Failed") : "Connection error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg("");
    setPasswordErr("");

    if (newPassword !== confirmPassword) {
      setPasswordErr("Passwords do not match.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordErr("Password must be at least 6 characters.");
      return;
    }

    setSavingPassword(true);
    try {
      await apiFetch("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setPasswordMsg("Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordErr(err instanceof ApiError ? ((err.payload as any)?.message ?? "Failed") : "Connection error");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="doc-hero !py-10 !mb-0">
        <p className="doc-hero-label !mb-3">Account</p>
        <h1 className="route-title text-4xl !mb-3">My Profile</h1>
        <p className="doc-hero-sub !mb-5">Manage your account settings and change your password.</p>
        <span className="badge badge-gold">{role}</span>
      </header>

      <section className="section-card p-6">
        <h2 className="text-lg font-semibold mb-4">Profile Information</h2>
        <form onSubmit={handleProfileSave} className="space-y-4 max-w-lg">
          {profileMsg && <div className="text-sm text-green-400">{profileMsg}</div>}
          {profileErr && <div className="text-sm text-red-400">{profileErr}</div>}

          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Name</label>
            <input className="form-input w-full" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Email</label>
            <input className="form-input w-full" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Roles</label>
            <div className="flex gap-2 flex-wrap">
              {(user?.roles ?? []).map((r) => (
                <span key={r} className="badge">{r}</span>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={savingProfile}>
            {savingProfile ? "Saving..." : "Save Changes"}
          </button>
        </form>
      </section>

      <section className="section-card p-6">
        <h2 className="text-lg font-semibold mb-4">Change Password</h2>
        <form onSubmit={handlePasswordChange} className="space-y-4 max-w-lg">
          {passwordMsg && <div className="text-sm text-green-400">{passwordMsg}</div>}
          {passwordErr && <div className="text-sm text-red-400">{passwordErr}</div>}

          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Current Password</label>
            <input className="form-input w-full" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">New Password</label>
            <input className="form-input w-full" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-textMuted mb-1">Confirm New Password</label>
            <input className="form-input w-full" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          </div>

          <button type="submit" className="btn btn-primary" disabled={savingPassword}>
            {savingPassword ? "Changing..." : "Change Password"}
          </button>
        </form>
      </section>
    </div>
  );
}
