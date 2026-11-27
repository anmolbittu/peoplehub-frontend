import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ErrorAlert } from "../components/Feedback";
import { apiErrorMessage } from "../services/api";
import { authService } from "../services/authService";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token] = useState(searchParams.get("token") ?? "");

  useEffect(() => {
    // Keep the token in memory only. Remove it from the visible URL/history
    // immediately after the reset page reads it.
    if (searchParams.has("token")) {
      navigate("/reset-password", { replace: true });
    }
  }, [navigate, searchParams]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await authService.resetPassword(token, newPassword, confirmPassword);

      navigate("/login", { replace: true });
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-[2rem] bg-white p-8 shadow-2xl"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-600">
          <KeyRound />
        </div>

        <h1 className="mt-5 text-3xl font-black text-slate-950">
          Create new password
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Your reset link can be used only once and expires automatically.
        </p>

        <div className="mt-5 flex gap-3 rounded-2xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
          <ShieldCheck className="shrink-0 text-emerald-600" size={18} />
          Use uppercase, lowercase, a number and a special character.
        </div>

        <div className="mt-5">
          <ErrorAlert message={error} />
        </div>

        {!token && (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            This reset link is missing its secure token. Request a new password
            reset email.
          </div>
        )}

        <label className="label mt-4" htmlFor="resetNewPassword">
          New password
        </label>
        <input
          id="resetNewPassword"
          type="password"
          className="input"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          autoComplete="new-password"
          required
        />

        <label className="label mt-4" htmlFor="resetConfirmPassword">
          Confirm password
        </label>
        <input
          id="resetConfirmPassword"
          type="password"
          className="input"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          autoComplete="new-password"
          required
        />

        <button
          disabled={saving || !token}
          className="btn-primary mt-6 w-full py-3"
        >
          {saving ? "Resetting…" : "Reset password"}
        </button>
      </form>
    </div>
  );
}
