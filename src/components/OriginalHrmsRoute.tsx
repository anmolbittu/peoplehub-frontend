import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Frontend guard only; server must still verify company ownership on each API.
 * No impersonation: the platform owner uses only platform-verified routes.
 * COMPANY users see original HRMS pages, but legacy APIs remain server-restricted
 * until the corresponding services/repositories are fully company-scoped.
 */
export function OriginalHrmsRoute({ children }: { children: ReactNode }) {
  const { user, accountScope, loading } = useAuth();
  if (loading) return <div className="p-8">Checking company access…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!accountScope)
    return (
      <div role="alert" className="p-8">
        Unable to verify your company membership. Please sign in again.
      </div>
    );
  if (accountScope.platformAdmin || accountScope.scope === "PLATFORM") {
    return <Navigate to="/super-admin" replace />;
  }
  if (accountScope.scope === "PENDING_COMPANY") {
    return (
      <div
        role="alert"
        className="m-8 rounded-xl border border-amber-300 bg-amber-50 p-6 text-amber-950"
      >
        Your company membership is not active. Contact your company
        administrator.
      </div>
    );
  }
  return <>{children}</>;
}
