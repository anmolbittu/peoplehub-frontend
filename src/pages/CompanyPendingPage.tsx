import { useNavigate } from "react-router-dom";
import { Building2, LogOut, ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";

/** Safe screen until original HRMS queries are company-scoped. */
export default function CompanyPendingPage() {
  const { user, accountScope, logout } = useAuth();
  const navigate = useNavigate();
  const companyNames =
    accountScope?.companies.map((c) => c.companyName).join(", ") ||
    "your company";
  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <Building2 className="mb-4 text-violet-600" size={32} />
        <h1 className="text-2xl font-black text-slate-950">
          Company HRMS access pending
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Signed in as {user?.email} for {companyNames}.
        </p>
        <div className="mt-5 flex gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="shrink-0" size={20} />
          This company's payroll, employee and other HRMS modules are not yet
          enabled. Your account cannot access another company's records or the
          Super Admin dashboard.
        </div>
        <button
          type="button"
          className="btn-primary mt-6"
          onClick={() => void signOut()}
        >
          <LogOut size={18} /> Sign out
        </button>
      </section>
    </main>
  );
}
