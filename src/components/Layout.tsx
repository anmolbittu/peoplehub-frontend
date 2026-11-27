import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { ChatbotWidget } from "./ChatbotWidget";

/** Main authenticated application shell. */
export function Layout() {
  const { accountScope } = useAuth();
  const selected = useSelectedCompany();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (accountScope?.platformAdmin && !selected)
    return <Navigate to="/super-admin" replace />;

  return (
    <div className="min-h-screen bg-slate-50/70">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="min-h-screen lg:pl-72">
        <Topbar onOpenMenu={() => setMobileMenuOpen(true)} />

        <main className="page-shell">
          <Outlet />
        </main>
      </div>

      <ChatbotWidget />
    </div>
  );
}
