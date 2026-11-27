import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { saasService } from "../services/saasService";

export default function CompanyInvitationPage() {
  const { token = "" } = useParams<{ token: string }>();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saasService.acceptInvite({ token, firstName, lastName, password });
      setAccepted(true);
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { detail?: string; message?: string } };
      };
      setError(
        e.response?.data?.detail ??
          e.response?.data?.message ??
          "Could not accept invitation. If you already have a Iiiqbets HRMS account, log in using the invited email first.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="mx-auto max-w-lg p-8 text-slate-900">
      <h1 className="mb-4 text-2xl font-bold">Join your company</h1>
      {accepted ? (
        <div className="rounded-lg bg-emerald-50 p-4">
          Your membership is active.{" "}
          <Link to="/login" className="underline">
            Sign in
          </Link>{" "}
          to access your company account.
        </div>
      ) : (
        <form
          onSubmit={submit}
          className="space-y-4 rounded-xl border bg-white p-6"
        >
          <p className="text-sm text-slate-600">
            For an existing account, sign in with the invited email before
            submitting. New users should create a password below.
          </p>
          {error && (
            <div role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
              {error}
            </div>
          )}
          <label className="block">
            First name
            <input
              required
              maxLength={100}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="mt-1 w-full rounded border p-2"
            />
          </label>
          <label className="block">
            Last name
            <input
              required
              maxLength={100}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="mt-1 w-full rounded border p-2"
            />
          </label>
          <label className="block">
            Password (new accounts only)
            <input
              type="password"
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded border p-2"
            />
          </label>
          <button
            disabled={busy}
            className="w-full rounded-lg bg-indigo-600 p-2 text-white"
          >
            {busy ? "Joining…" : "Accept invitation"}
          </button>
        </form>
      )}
    </main>
  );
}
