import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { usePermissions } from "../hooks/usePermissions";

export default function PermissionGate({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const { loading, can } = usePermissions();
  if (loading) return <div className="p-6">Checking permissions...</div>;
  if (!can(permission))
    return (
      <div role="alert" className="mx-auto max-w-xl p-10 text-center">
        <h2 className="text-2xl font-bold text-red-600">Access Denied</h2>
        <p className="mt-2 text-slate-600">
          You do not have permission to access this page.
        </p>
        <Link to="/" className="btn-primary mt-4 inline-block">
          Return to Dashboard
        </Link>
      </div>
    );
  return <>{children}</>;
}
