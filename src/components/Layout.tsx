import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { Link, Outlet, useLocation } from "react-router-dom";
import { WorkspaceAccessProvider, useWorkspaceAccess, navigationAllowed, isMappedPath } from "../hooks/useWorkspaceAccess";
import { LoadingBlock, ErrorAlert } from "./Feedback";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { ChatbotWidget } from "./ChatbotWidget";

/** Main authenticated application shell. */
export function Layout() {
  const { accountScope, user } = useAuth();
  const selected = useSelectedCompany();

  if (accountScope?.platformAdmin && !selected)
    return <Navigate to="/super-admin" replace />;

  return <WorkspaceAccessProvider key={`${user?.id??"none"}:${selected?.slug??"own"}`}><WorkspaceShell /></WorkspaceAccessProvider>;
}
function WorkspaceOutlet(){
  const {pathname}=useLocation();const {navigation,loading,error}=useWorkspaceAccess();
  if(!isMappedPath(pathname))return <Outlet/>;
  if(loading)return <LoadingBlock label="Verifying access…"/>;
  if(error)return <ErrorAlert message={error}/>;
  if(!navigationAllowed(pathname,navigation))return <div className="card p-6"><h1 className="font-bold">Access denied</h1><p className="text-sm text-slate-500">Your current company permissions do not allow this page.</p><Link to="/" className="btn-secondary mt-4">Return to dashboard</Link></div>;
  return <Outlet/>;
}
function WorkspaceShell(){
  const [mobileMenuOpen,setMobileMenuOpen]=useState(false);
  return (
    <div className="peoplehub-workspace min-h-screen bg-slate-50/70">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="min-h-screen min-w-0 lg:pl-72">
        <Topbar onOpenMenu={() => setMobileMenuOpen(true)} />

        <main className="page-shell">
          <WorkspaceOutlet />
        </main>
      </div>

      <ChatbotWidget />
    </div>
  );
}