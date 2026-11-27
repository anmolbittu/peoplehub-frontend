import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { logger } from "../services/logger";

/** Modern PeopleHub sign-in page. */
export default function LoginPage() {
  const { login, user, accountScope, loading } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Do not navigate inside the login promise. Wait until React has committed
  // the authenticated user and verified account scope; otherwise ProtectedRoute
  // can observe the previous null user and redirect straight back to /login.
  useEffect(() => {
    if (loading || !user || !accountScope) return;

    const destination =
      localStorage.getItem("peoplehub_must_change") === "true"
        ? "/change-password"
        : accountScope.scope === "PLATFORM"
          ? "/super-admin"
          : "/"; // Original V7 HRMS UI for company members; backend stays authoritative.

    logger.info("AUTH", "Navigating after account state committed", {
      scope: accountScope.scope,
      destination,
    });
    navigate(destination, { replace: true });
  }, [accountScope, loading, navigate, user]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      // AuthContext persists tokens and sets user + accountScope state.
      // The effect above handles the redirect after those states are visible.
      await login(username, password);
    } catch (exception) {
      const message = apiErrorMessage(exception);
      setError(message);
      logger.warn("LOGIN", "Sign-in failed", { message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-3 sm:p-5 lg:p-8">
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-7xl overflow-hidden rounded-[2rem] border border-white/10 bg-white shadow-2xl sm:min-h-[calc(100vh-2.5rem)] lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[1.08fr_.92fr]">
        {/* Left marketing panel */}
        <section className="relative hidden overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -right-24 top-24 h-80 w-80 rounded-full bg-cyan-400/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-16 h-96 w-96 rounded-full bg-violet-500/25 blur-3xl" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-4 rounded-3xl bg-white p-3 shadow-xl shadow-slate-950/20">
              <img
                src="/iiiqbets-logo.png"
                alt="Iiiqbets HRMS"
                className="h-20 w-auto object-contain"
              />
              <span className="pr-3 text-3xl font-bold tracking-tight text-slate-900">
                HRMS
              </span>
            </div>

            <div className="mt-24 max-w-xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-violet-100 backdrop-blur-xl">
                <Sparkles size={14} />
                Modern people operations
              </div>

              <h1 className="text-5xl font-black leading-[1.05] tracking-tight">
                Workspace for your entire employee journey.
              </h1>

              <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
                Employees, attendance, leave, approvals and self-service
              </p>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-3">
            <Feature icon={<UsersRound />} title="People" text="" />
            <Feature icon={<LockKeyhole />} title="Secure" text="" />
            <Feature icon={<Sparkles />} title="Modern" text="" />
          </div>
        </section>

        {/* Login form */}
        <section className="flex items-center justify-center bg-white p-6 sm:p-10 md:p-14">
          <form onSubmit={submit} className="w-full max-w-md animate-fade-up">
            <div className="mb-8 lg:hidden">
              <div className="flex items-center gap-3">
                <img
                  src="/iiiqbets-mark.png"
                  alt="Iiiqbets HRMS"
                  className="h-10 w-16 rounded-xl bg-white object-contain p-1"
                />
                <div className="text-2xl font-black text-slate-900">
                  Iiiqbets HRMS
                </div>
              </div>
            </div>

            <p className="text-sm font-extrabold tracking-[0.16em] text-violet-600">
              WELCOME BACK
            </p>

            <h2 className="mt-2 text-4xl font-black tracking-tight text-slate-950">
              Sign in to Iiiqbets
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-500">
              Super Admin, Admin, HR, Manager and Employee use this same login.
              Your account permissions determine your dashboard.
            </p>

            {error && (
              <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="mt-8">
              <label className="label" htmlFor="username">
                Email or employee ID
              </label>
              <input
                id="username"
                className="input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                autoFocus
                required
              />
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between">
                <label className="label" htmlFor="password">
                  Password
                </label>

                <Link
                  className="mb-2 text-xs font-bold text-violet-600 hover:text-violet-700"
                  to="/forgot-password"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="input pr-12"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button disabled={busy} className="btn-primary mt-7 w-full py-3.5">
              {busy ? "Signing in…" : "Sign in"}
              {!busy && <ArrowRight size={18} />}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

function Feature({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur-xl">
      <div className="mb-3 text-cyan-300">{icon}</div>
      <div className="font-bold">{title}</div>
      <p className="mt-1 text-xs leading-5 text-slate-400">{text}</p>
    </div>
  );
}
