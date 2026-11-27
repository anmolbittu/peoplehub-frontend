import { useState } from "react";
import { KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { ErrorAlert } from "../components/Feedback";
import { apiErrorMessage } from "../services/api";
import { authService } from "../services/authService";
import { logger } from "../services/logger";

import { useAuth } from "../context/AuthContext";

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { accountScope } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    setSaving(true);
    setError("");

    try {
      await authService.changePassword(
        currentPassword,
        newPassword,
        confirmPassword,
      );

      localStorage.setItem("peoplehub_must_change", "false");

      logger.info("AUTH", "Password changed successfully");

      // Only the backend-verified platform account
      // is sent to Super Admin.
      // All regular HRMS roles retain their original route.

      // Platform scope is backend-verified; never infer it from an ADMIN role.
      navigate(accountScope?.scope === "PLATFORM" ? "/super-admin" : "/", {
        replace: true,
      });
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />

        <div className="absolute bottom-0 left-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
      </div>

      <form
        onSubmit={submit}
        className="relative w-full max-w-lg rounded-[2rem] border border-white/10 bg-white p-7 shadow-2xl sm:p-9"
      >
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-600">
            <KeyRound />
          </div>

          <div>
            <div className="text-xs font-black tracking-[0.16em] text-violet-600">
              SECURITY STEP
            </div>

            <h1 className="mt-1 text-2xl font-black text-slate-950">
              Change temporary password
            </h1>
          </div>
        </div>

        <p className="mt-5 text-sm leading-6 text-slate-500">
          Before opening Iiiqbets HRMS, create a private password only you know.
        </p>

        <div className="mt-5 flex gap-3 rounded-2xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
          <ShieldCheck className="mt-0.5 shrink-0 text-emerald-600" size={18} />
          Use at least 8 characters with uppercase, lowercase, a number and a
          special character.
        </div>

        <div className="mt-5">
          <ErrorAlert message={error} />
        </div>

        <label className="label mt-2" htmlFor="currentPassword">
          Temporary/current password
        </label>

        <input
          id="currentPassword"
          type="password"
          className="input"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          autoComplete="current-password"
          required
        />

        <label className="label mt-4" htmlFor="newPassword">
          New password
        </label>

        <input
          id="newPassword"
          type="password"
          className="input"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          autoComplete="new-password"
          required
        />

        <label className="label mt-4" htmlFor="confirmPassword">
          Confirm new password
        </label>

        <input
          id="confirmPassword"
          type="password"
          className="input"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          autoComplete="new-password"
          required
        />

        <button disabled={saving} className="btn-primary mt-6 w-full py-3.5">
          <LockKeyhole size={17} />

          {saving ? "Updating…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
