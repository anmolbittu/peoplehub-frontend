import { Link, useSearchParams } from "react-router-dom";
import { UsersRound, LayoutDashboard, KeyRound } from "lucide-react";
import DashboardDefaultsPage from "./DashboardDefaultsPage";
import PermissionDelegationPage from "./PermissionDelegationPage";
import ApplicationAccessPage from "./ApplicationAccessPage";
import AdvancedAccessPage from "./AdvancedAccessPage";
import { useSelectedCompany } from "../context/SelectedCompany";

const path = "/settings/user-permissions";
const tabs = [
  { key:"access", label:"User Access", description:"Simple module viewing access", icon:UsersRound },
  { key:"delegation", label:"Access Administration", description:"Optional authority to manage other users’ access", icon:KeyRound },
  { key:"dashboard", label:"Dashboard Defaults", description:"Non-admin widget layouts", icon:LayoutDashboard },
] as const;
export default function PermissionsPage() {
  const [params] = useSearchParams();
  const company = useSelectedCompany();
  const advanced = params.get("advanced") === "1";
  const raw = params.get("tab");
  const requested = raw==="users"||raw==="roles"?"access":raw;
  const tab = tabs.find(t=>t.key===requested)?.key ?? "access";
  return <div className="space-y-4">
    <header><h1 className="text-2xl font-black tracking-tight text-slate-950 dark:text-white">Permissions</h1><p className="mt-1 text-sm text-slate-500">Manage application access, roles, data scopes and dashboard defaults.</p></header>
    <nav aria-label="Permission settings" className="card flex flex-wrap gap-1 p-2">
      {tabs.map(({key,label,description,icon:Icon})=><Link key={key} title={description} to={`${path}?tab=${key}`} aria-current={tab===key?"page":undefined} className={`flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${tab===key?"bg-violet-600 text-white":"text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}><Icon size={16}/>{label}</Link>)}
    </nav>
    <div key={`${company?.slug ?? "workspace"}:${tab}:${advanced}`}>
      {tab === "access" ? <ApplicationAccessPage initialKind={raw==="roles"?"APPLICATION_ROLE":"INDIVIDUAL"}/> : tab === "delegation" ? <>
        <div className="mb-3 flex justify-end"><Link className="btn-secondary" to={`${path}?tab=delegation${advanced ? "" : "&advanced=1"}`}>{advanced ? "Back to delegation" : "Advanced access configuration"}</Link></div>
        {advanced ? <AdvancedAccessPage/> : <PermissionDelegationPage/>}
      </> : tab === "dashboard" ? <DashboardDefaultsPage/> : <ApplicationAccessPage/>}
    </div>
  </div>;
}
