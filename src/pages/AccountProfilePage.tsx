import { ArrowLeft, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/** Safe account information for Admins without an employee profile. */
export default function AccountProfilePage() {
  const { user, accountScope } = useAuth();
  if (!user) return null;
  const back = accountScope?.platformAdmin ? "/super-admin" : "/";
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="mx-auto max-w-xl">
        <Link
          to={back}
          className="inline-flex items-center gap-2 text-sm font-medium text-violet-700 dark:text-violet-300"
        >
          <ArrowLeft size={16} /> Back to dashboard
        </Link>
        <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-violet-100 p-3 text-violet-700">
              <UserRound />
            </div>
            <div>
              <h1 className="text-xl font-bold dark:text-white">My Account</h1>
              <p className="text-sm text-slate-500">
                Login and security information
              </p>
            </div>
          </div>
          <dl className="mt-6 grid gap-4 text-sm">
            <div>
              <dt className="text-slate-500">Name</dt>
              <dd className="font-semibold dark:text-white">{user.fullName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Email</dt>
              <dd className="font-semibold dark:text-white">{user.email}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Username</dt>
              <dd className="font-semibold dark:text-white">{user.username}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Role</dt>
              <dd className="flex items-center gap-2 font-semibold dark:text-white">
                <ShieldCheck size={16} />{" "}
                {accountScope?.platformAdmin ? "SUPER ADMIN" : user.role}
              </dd>
            </div>
          </dl>
          <Link to="/change-password" className="btn-primary mt-7">
            <KeyRound size={16} /> Change Password
          </Link>
        </div>
      </div>
    </main>
  );
}
