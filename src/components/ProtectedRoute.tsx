import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Prevents unauthenticated users from entering protected pages and forces users
 * with a temporary password to change it before using PeopleHub.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-white">
        <div className="text-center">
          <LoaderCircle className="mx-auto animate-spin text-violet-400" />
          <p className="mt-3 text-sm text-slate-400">Loading Iiiqbets HRMS…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const mustChangePassword =
    localStorage.getItem("peoplehub_must_change") === "true";

  if (mustChangePassword && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  return <>{children}</>;
}
