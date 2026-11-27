import { Link, useSearchParams } from "react-router-dom";
import ReportPermissionsPage from "./ReportPermissionsPage";
import UserPermissionsPage from "./UserPermissionsPage";

const permissionsPath = "/settings/user-permissions";

export default function PermissionsPage() {
  const [params] = useSearchParams();
  const reportsSelected = params.get("tab") === "reports";

  const tabStyle = (selected: boolean) =>
    `rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 ${selected ? "bg-violet-100 text-violet-800" : "text-slate-600 hover:bg-slate-100"}`;

  return (
    <div className="space-y-4">
      <nav aria-label="Permission settings" className="flex flex-wrap gap-2">
        <Link
          to={permissionsPath}
          aria-current={reportsSelected ? undefined : "page"}
          className={tabStyle(!reportsSelected)}
        >
          User permissions
        </Link>
        <Link
          to={`${permissionsPath}?tab=reports`}
          aria-current={reportsSelected ? "page" : undefined}
          className={tabStyle(reportsSelected)}
        >
          Report permissions
        </Link>
      </nav>
      {reportsSelected ? <ReportPermissionsPage /> : <UserPermissionsPage />}
    </div>
  );
}
