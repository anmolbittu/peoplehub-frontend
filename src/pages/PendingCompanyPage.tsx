import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ShieldAlert } from "lucide-react";
export default function PendingCompanyPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <main className="min-h-screen bg-slate-50 grid place-items-center p-6">
      <div className="max-w-xl rounded-3xl bg-white border p-8 shadow-md space-y-4">
        <ShieldAlert size={34} className="text-amber-600" />
        <h1 className="text-2xl font-black">
          Company registered — HRMS pending approval
        </h1>
        <p className="text-slate-600">
          Your company and administrator account are registered. Full separate
          company HRMS access is paused until the multi-company security review
          is approved. Your account cannot access another company's employee or
          payroll data.
        </p>
        <div className="flex gap-3 flex-wrap">
          <button
            onClick={() => navigate("/change-password")}
            className="rounded-lg border px-4 py-2"
          >
            Change password
          </button>
          <button
            onClick={() => void logout().then(() => navigate("/login"))}
            className="rounded-lg bg-slate-900 text-white px-4 py-2"
          >
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
