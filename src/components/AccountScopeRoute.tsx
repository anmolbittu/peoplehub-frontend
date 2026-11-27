import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";

/** Access comes from /auth/account-scope, never from the visible sidebar. */
function destination(
  scope: "PLATFORM" | "IIIQBETS" | "COMPANY" | "PENDING_COMPANY",
) {
  if (scope === "PLATFORM") return "/super-admin";
  if (scope === "IIIQBETS") return "/";
  if (scope === "COMPANY") return "/company";
  return "/company-pending";
}

export function AccountScopeRoute({
  allow,
  children,
}: {
  allow: "PLATFORM" | "IIIQBETS" | "COMPANY" | "PENDING_COMPANY";
  children: ReactNode;
}) {
  const { user, loading, accountScope } = useAuth();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <LoaderCircle className="animate-spin text-violet-600" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!accountScope) {
    return (
      <div role="alert" className="p-8 text-rose-700">
        Unable to verify your account permissions. Sign out and log in again.
      </div>
    );
  }
  if (accountScope.scope !== allow) {
    return <Navigate to={destination(accountScope.scope)} replace />;
  }
  return <>{children}</>;
}

export function AccountHomeRedirect() {
  const { user, loading, accountScope } = useAuth();
  if (loading) return <div className="p-8">Checking account access…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!accountScope)
    return (
      <div role="alert" className="p-8">
        Account access unavailable.
      </div>
    );
  return <Navigate to={destination(accountScope.scope)} replace />;
}
