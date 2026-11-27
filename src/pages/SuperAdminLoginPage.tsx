import { Navigate } from "react-router-dom";

/** PeopleHub uses exactly one login page for every account type. */
export default function SuperAdminLoginPage() {
  return <Navigate to="/login" replace />;
}
