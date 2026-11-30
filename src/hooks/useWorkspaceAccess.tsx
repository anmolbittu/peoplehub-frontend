import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { personalDashboardService, type WorkspaceNavigation } from "../services/personalDashboardService";
import type { Role } from "../types";
import { apiErrorMessage } from "../services/api";

type State = { navigation: WorkspaceNavigation | null; loading: boolean; error: string };
const initial: State = { navigation:null,loading:true,error:"" };
const Access = createContext<State>(initial);
export function WorkspaceAccessProvider({children}: {children: ReactNode}) {
  const [state,setState]=useState<State>(initial);
  const { pathname }=useLocation();
  useEffect(()=>{
    let active=true; let request: AbortController | undefined;
    const load=()=>{
      request?.abort(); const next=new AbortController(); request=next;
      void personalDashboardService.navigation(next.signal).then(n=>{
        if(active&&!next.signal.aborted)setState({navigation:n,loading:false,error:""});
      }).catch(e=>{
        if(active&&!next.signal.aborted)setState({navigation:null,loading:false,error:apiErrorMessage(e)});
      });
    };
    load(); window.addEventListener("focus",load);
    const timer=window.setInterval(load,60000);
    return ()=>{active=false; request?.abort(); window.clearInterval(timer); window.removeEventListener("focus",load);};
  },[pathname]);
  return <Access.Provider value={state}>{children}</Access.Provider>;
}
export function useWorkspaceAccess(){return useContext(Access);}

// Only existing, supported live permissions. This is UI navigation, not server authorization.
const rules: Record<string,string[]> = {
  "/employees":["EMPLOYEES.VIEW","TEAM_EMPLOYEES.VIEW"],
  "/scoped-directory":["SCOPED_DIRECTORY.VIEW"],
  "/organization-chart":["EMPLOYEES.VIEW","TEAM_EMPLOYEES.VIEW"],
  "/departments":["DEPARTMENTS.VIEW"],"/designations":["DESIGNATIONS.VIEW"],"/job-roles":["DESIGNATIONS.VIEW"],"/shifts":["SHIFTS.VIEW"],
  "/attendance":["ATTENDANCE.VIEW","TEAM_ATTENDANCE.VIEW","MY_ATTENDANCE.VIEW"],
  "/leave":["LEAVE.VIEW","TEAM_LEAVE.VIEW","MY_LEAVE.VIEW"],"/leave-types":["LEAVE.VIEW"],"/leave-approvals":["LEAVE.APPROVE","TEAM_LEAVE.APPROVE"],"/holidays":["HOLIDAYS.VIEW"],
  "/projects":["PROJECTS.VIEW"],"/work/issues":["PROJECTS.VIEW"],"/work/admin":["SYSTEM.EDIT"],
  "/my-payslips":["MY_PAYROLL.VIEW"],"/allowances":["ALLOWANCES.VIEW"],"/deductions":["DEDUCTIONS.VIEW"],"/tax-tds":["TAX.VIEW"],"/payroll-dashboard":["PAYROLL.VIEW"],"/payroll":["PAYROLL.VIEW"],"/contracts":["CONTRACTS.VIEW"],"/payroll-settings":["PAYROLL_SETTINGS.VIEW"],
  "/assets":["ASSETS.VIEW","MY_ASSETS.VIEW"],"/reimbursements":["REIMBURSEMENTS.VIEW","MY_REIMBURSEMENTS.VIEW"],
  "/settings/user-permissions":["SYSTEM.VIEW"],"/settings/report-permissions":["SYSTEM.VIEW"],
};
const moduleRules:Record<string,string>={"/scoped-directory":"EMPLOYEES","/organization-chart":"EMPLOYEES","/payroll-dashboard":"PAYROLL","/payroll":"PAYROLL","/attendance":"ATTENDANCE","/leave":"LEAVE","/leave-approvals":"LEAVE","/my-payslips":"PAYROLL","/assets":"ASSETS","/reimbursements":"REIMBURSEMENTS","/insurance":"INSURANCE","/loans":"LOANS","/announcements":"ANNOUNCEMENTS"};
const adminPaths=new Set(["/settings/user-permissions","/settings/report-permissions","/work/admin"]);
export function navigationAllowed(path:string,n:WorkspaceNavigation|null,roles?:Role[]):boolean {
  if(path==="/")return true;
  if(!n)return false;
  // Only these two payroll pages use the new live workspace capability.
  // It is computed by the backend, not inferred from saved grants.
  if(path==="/payroll" || path==="/payroll-dashboard")
    return n.enabledModules.includes("PAYROLL") && n.permissions["PAYROLL_WORKSPACE.VIEW"]===true;
  if(path==="/shifts") return n.enabledModules.includes("SHIFTS") && n.permissions["SHIFTS.VIEW"]===true &&
    (n.permissions["ACCESS.DYNAMIC_SHIFTS"]===true || ["ADMIN","HR"].includes(n.role));
  const masterPath = ["/departments","/designations","/job-roles"].includes(path);
  if(masterPath && n.permissions["ACCESS.DYNAMIC_MASTER_DATA"] !== true && !["ADMIN","HR"].includes(n.role))return false;
  if(!masterPath && roles && !roles.includes(n.role))return false;
  if(path==="/my-delegations")return n.delegated;
  if(adminPaths.has(path)&&n.role!=="ADMIN")return false;
  if(path==="/leave-approvals"&&!(["ADMIN","MANAGER"].includes(n.role)))return false;
  if(moduleRules[path]&&!n.enabledModules.includes(moduleRules[path]))return false;
  // Legacy employee-service pages have their own backend role/ownership checks;
  // do not invent unsupported permission codes for them.
  if(path==="/loans"&&["ADMIN","HR"].includes(n.role))return n.permissions["LOANS.VIEW"]===true;
  return !rules[path]||rules[path].some(p=>n.permissions[p]===true);
}
export function isMappedPath(path:string){return path in rules||path in moduleRules||path==="/my-delegations";}
