import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import type { Role } from "../types";

interface RoleGuardProps {
  allowedRoles: Role[];
  children: ReactNode;
}

/**
 * Frontend role guard used only for user experience.
 *
 * IMPORTANT: this does not replace Spring Security. The backend still uses
 * @PreAuthorize and JWT authentication for the real authorization decision.
 */
export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { user, accountScope } = useAuth();
  const selected = useSelectedCompany();
  // Visual ADMIN navigation only. The API must verify platform authority.
  const role = accountScope?.platformAdmin && selected ? "ADMIN" : user?.role;

  if (!user || !role || !allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <div className="card p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-600">
            <ShieldAlert size={26} />
          </div>

          <h1 className="mt-5 text-2xl font-black text-slate-900">
            You do not have access to this page
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Iiiqbets HRMS hides pages that are not part of your role. The
            backend also verifies your role before returning protected data.
          </p>

          <Link className="btn-primary mt-6" to="/">
            Return to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
