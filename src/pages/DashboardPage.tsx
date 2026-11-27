import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { Navigate } from "react-router-dom";
import AdminDashboard from "./AdminDashboard";
import EmployeeDashboard from "./EmployeeDashboard";
import HrDashboard from "./HrDashboard";
import ManagerDashboard from "./ManagerDashboard";

/** Routes each signed-in role to a purpose-built dashboard. */
export default function DashboardPage() {
  const { user, accountScope } = useAuth();
  const company = useSelectedCompany();
  if (accountScope?.platformAdmin) {
    return company ? (
      <AdminDashboard />
    ) : (
      <Navigate to="/super-admin" replace />
    );
  }

  switch (user?.role) {
    case "ADMIN":
      return <AdminDashboard />;
    case "HR":
      return <HrDashboard />;
    case "MANAGER":
      return <ManagerDashboard />;
    default:
      return <EmployeeDashboard />;
  }
}
