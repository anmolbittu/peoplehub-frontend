import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Search, X } from "lucide-react";
import { applicationAccessService, type Member, type Configuration, type ModuleDecision, type AccessStatus } from "../services/applicationAccessService";
import { applicationRoleService, type RoleDefinition } from "../services/applicationRoleService";
import { userPermissionsService, type UserOption, type PermissionConfiguration } from "../services/userPermissionsService";
import { getSelectedCompanySlug, useSelectedCompany } from "../context/SelectedCompany";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { apiErrorMessage } from "../services/api";
import OrganizationalAccessPanel, { type GroupKind } from   "./OrganizationalAccessPanel";
import ApplicationRolesPage from "./ApplicationRolesPage";

type Page = { code: string; label: string };
type Group = { label: string; pages: Page[] };
const human = (s: string) => s.toLowerCase().replaceAll("_", " ").replace(/(^| )\w/g, c => c.toUpperCase());
const groups: Group[] = [
  { label: "People", pages: [
    { code: "EMPLOYEES", label: "Employees (scoped directory / legacy management)" },
    { code: "TEAM_EMPLOYEES", label: "Team employees & organization chart" },
    { code: "DEPARTMENTS", label: "Departments" },
    { code: "DESIGNATIONS", label: "Designations & job roles" },
    { code: "SHIFTS", label: "Shifts" },
    { code: "TEAMS", label: "Teams" },
    { code: "DOCUMENTS", label: "Employee documents" },
  ] },
  { label: "Attendance & Leave", pages: [
    { code: "ATTENDANCE", label: "Employee attendance" },
    { code: "TEAM_ATTENDANCE", label: "Team attendance" },
    { code: "LEAVE", label: "Employee leave & leave types" },
    { code: "TEAM_LEAVE", label: "Team leave" },
    { code: "HOLIDAYS", label: "Holidays" },
  ] },
  { label: "Payroll", pages: [
    { code: "PAYROLL", label: "Dashboard & payslips (company-wide view)" },
    { code: "ALLOWANCES", label: "Allowances" },
    { code: "DEDUCTIONS", label: "Deductions" },
    { code: "TAX", label: "TDS / Income Tax" },
    { code: "CONTRACTS", label: "Contracts" },
    { code: "PAYROLL_SETTINGS", label: "Payroll settings" },
    { code: "SALARY", label: "Salary structures" },
    { code: "BANK_ACCOUNTS", label: "Bank accounts" },
    { code: "STATUTORY", label: "Statutory information" },
  ] },
  { label: "Work Management", pages: [
    { code: "PROJECTS", label: "Projects & issues" },
    { code: "TASKS", label: "Tasks" },
    { code: "TIMESHEETS", label: "Timesheets" },
  ] },
  { label: "Employee Services", pages: [
    { code: "ASSETS", label: "Assets" },
    { code: "LOANS", label: "Loans & advances" },
    { code: "REIMBURSEMENTS", label: "Reimbursements" },
    { code: "INSURANCE", label: "Insurance" },
    { code: "PERFORMANCE", label: "Performance" },
  ] },
  { label: "Recruitment", pages: [{ code: "RECRUITMENT", label: "Recruitment" }] },
  { label: "Other Modules", pages: [
    { code: "ANNOUNCEMENTS", label: "Announcements" },
    { code: "COMMUNICATION", label: "Communication" },
    { code: "REPORTS", label: "Reports" },
    { code: "POLICIES", label: "Policies" },
    { code: "GOVERNANCE", label: "Governance" },
    { code: "AUDIT", label: "Audit" },
  ] },
];
function visibleGroups(capabilities: Record<string, string[]>): Group[] {
  const available = Object.keys(capabilities).filter(code =>
    capabilities[code].includes("VIEW") && ! ["EMPLOYEE_LEVELS", "SYSTEM", "JOB_ROLES", "ORGANIZATION", "LEAVE_TYPES"].includes(code) && !code.startsWith("MY_"));
  const mapped = new Set(groups.flatMap(g => g.pages.map(p => p.code)));
  const result = groups.map(g => ({ ...g, pages: g.pages.filter(p => available.includes(p.code)) })).filter(g => g.pages.length);
  const others = available.filter(code => !mapped.has(code)).sort().map(code => ({ code, label: human(code) }));
  if (others.length) result.push({ label: "Additional Modules", pages: others });
  return result;
}
const sameIds = (a: number[], b: number[]) => a.length === b.length && a.every(id => b.includes(id));

type EditData = {
  member: Member;
  custom: Configuration;
  legacy: PermissionConfiguration;
  capabilities: Record<string, string[]>;
  access: Record<string, AccessStatus>;
  roleDefaults: Set<string>;
};

type AccessKind = "INDIVIDUAL" | "APPLICATION_ROLE" | GroupKind;
export default function ApplicationAccessPage({initialKind="INDIVIDUAL"}: {initialKind?: AccessKind}) {
  const company = useSelectedCompany();
  const [kind,setKind]=useState<AccessKind>(initialKind);
  const tabs: [AccessKind,string][] = [["INDIVIDUAL","Individual"],["DEPARTMENT","Departments"],["DESIGNATION","Designations"],["JOB_ROLE","Job Roles"],["APPLICATION_ROLE","Application Roles"]];
  return <div className="space-y-3"><nav className="card flex flex-wrap gap-1 p-2" aria-label="Assign permissions by">
    {tabs.map(([k,label])=><button key={k} type="button" aria-pressed={kind===k} className={kind===k?"btn-primary":"btn-secondary"} onClick={()=>setKind(k)}>{label}</button>)}
    </nav>{kind==="INDIVIDUAL"?<UserAccess key={company?.slug??"workspace"}/>:kind==="APPLICATION_ROLE"?<ApplicationRolesPage/>:<OrganizationalAccessPanel key={`${company?.slug??"workspace"}:${kind}`} kind={kind}/>}</div>;
}

function UserAccess() {
  const [members, setMembers] = useState<Member[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [edit, setEdit] = useState<EditData | null>(null);
  const [retry, setRetry] = useState(0);
  const slug = getSelectedCompanySlug();
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    Promise.all([applicationAccessService.list(), userPermissionsService.getOptions(), applicationRoleService.list()])
      .then(([m, options, r]) => { if (active) { setMembers(m); setUsers(options.employees); setRoles(r); } })
      .catch(e => { if (active) setError(apiErrorMessage(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);
  const employee = (m: Member) => users.find(u => u.id === m.userId);
  const name = (m: Member) => employee(m)?.name ?? m.email;
  const visible = members.filter(m => (filter === "ALL" || m.role === filter) &&
    `${name(m)} ${employee(m)?.employeeCode ?? ""} ${m.email} ${m.role}`.toLowerCase().includes(query.trim().toLowerCase()));
  async function open(m: Member) {
    setOpening(true); setError(""); setMessage("");
    try {
      const [custom, legacy, capabilities, builtIns, access] = await Promise.all([
        applicationAccessService.get(m.id), userPermissionsService.getUser(m.userId),
        userPermissionsService.getCapabilities(m.role), applicationRoleService.builtIn(), applicationAccessService.inspect(m.id),
      ]);
      if (getSelectedCompanySlug() !== slug) return;
      const role = builtIns.find(r => r.code === m.role);
      if (!role) throw new Error("Role defaults are unavailable. Reload and try again.");
      setEdit({ member: m, custom, legacy, capabilities,
        access, roleDefaults: new Set(role.permissions) });
    } catch (e) { setError(apiErrorMessage(e)); }
    finally { setOpening(false); }
  }
  if (loading) return <LoadingBlock label="Loading user access…" />;
  return <section className="space-y-3">
    <header><h2 className="text-xl font-bold">User Access</h2><p className="text-sm text-slate-500">Choose an employee, configure pages and actions, and verify effective access.</p></header>
    <ErrorAlert message={error} />
    {error && <button type="button" className="btn-secondary" onClick={() => setRetry(n => n + 1)}>Reload</button>}
    {message && <p role="status" className="text-sm text-emerald-600">{message}</p>}
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[180px] flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400"/><input className="input pl-9" placeholder="Search employees…" aria-label="Search employees" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <select className="select w-auto" aria-label="Filter roles" value={filter} onChange={e => setFilter(e.target.value)}><option value="ALL">All roles</option>{[...new Set(members.map(m => m.role))].map(r => <option key={r} value={r}>{human(r)}</option>)}</select>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead className="table-head"><tr><th className="p-3">Employee</th><th className="p-3">Application role</th><th className="p-3 text-right">Action</th></tr></thead>
        <tbody>{visible.map(m => <tr key={m.id} className="table-row"><td className="p-3"><div className="flex items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">{name(m).split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase()}</span><div><div className="font-semibold">{name(m)}</div><div className="text-xs text-slate-500">{employee(m)?.employeeCode ?? m.email}</div></div></div></td><td className="p-3">{human(m.role)}</td><td className="p-3 text-right"><button type="button" className="btn-secondary inline-flex items-center gap-1.5" disabled={opening} onClick={() => void open(m)}><Pencil size={14}/> Edit Access</button></td></tr>)}</tbody>
      </table>{!visible.length && <p className="p-5 text-center text-sm text-slate-500">No matching eligible employees.</p>}</div>
    </div>
    {edit && <AccessDialog data={edit} name={name(edit.member)} code={employee(edit.member)?.employeeCode} roles={roles} slug={slug} onClose={() => setEdit(null)} onSaved={() => { setMessage("Access configuration saved. Review the effective access results before closing."); }} />}
  </section>;
}

function AccessDialog({ data, name, code, roles, slug, onClose, onSaved }: {
  data: EditData; name: string; code?: string; roles: RoleDefinition[]; slug: string | null; onClose: () => void; onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [baseline, setBaseline] = useState(data.legacy);
  const [custom, setCustom] = useState(data.custom);
  const [roleIds, setRoleIds] = useState(data.custom.roleIds);
  const [changes, setChanges] = useState<Record<string, ModuleDecision>>({});
  const [expanded, setExpanded] = useState<string[]>(["Payroll"]);
  const [mode, setMode] = useState<"pages" | "actions">("pages");
  const [access, setAccess] = useState(data.access);
  const [ack, setAck] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  
  const available = visibleGroups(data.capabilities);
  const rolesChanged = !sameIds(roleIds, custom.roleIds);
  const dirty = rolesChanged || Object.keys(changes).length > 0;
  const inherited = (permission: string) => {
    const group = access[permission]?.state === "LIVE" ? access[permission]?.groupDecision : null;
    if (group === "DENY") return false;
    return group === "ALLOW" || data.roleDefaults.has(permission) || roles.some(r => r.active && roleIds.includes(r.id) && r.permissions.includes(permission));
  };
  const decision = (permission: string): ModuleDecision => {
    if (changes[permission]) return changes[permission];
    const values = [baseline.overrides[permission], custom.overrides[permission]];
    return values.includes("DENY") ? "DENY" : values.includes("ALLOW") ? "ALLOW" : "INHERIT";
  };
  const checked = (permission: string) => decision(permission) === "ALLOW" || (decision(permission) === "INHERIT" && inherited(permission));
  const canGrant = (permission: string) => access[permission]?.canGrant === true;
  const payrollWarning = changes["PAYROLL.VIEW"] === "ALLOW" || (changes["PAYROLL.VIEW"] === "INHERIT" && inherited("PAYROLL.VIEW")) || (rolesChanged && inherited("PAYROLL.VIEW"));
  const codesFor = (p: Page) => (mode === "pages" ? ["VIEW"] : (data.capabilities[p.code] ?? []).filter(a => a !== "VIEW")).map(a => `${p.code}.${a}`);
  const shownGroups = available.filter(g => g.pages.some(p => codesFor(p).length));
  const statusLabel = (p: string) => {
    const a = access[p];
    if (!a) return "Not verified";
    if (a.state === "LIVE") return a.effective ? "Active" : "Not active";
    if (a.state === "MODULE_DISABLED") return "Module disabled";
    if (a.state === "PILOT_DISABLED") return "Backend switch off";
    return a.canGrant ? "Legacy role access" : "Not migrated";
  };
  const source = (p: string) => decision(p) === "ALLOW" ? "Individual allow" : decision(p) === "DENY" ? "Individual deny" : access[p]?.state === "LIVE" && access[p]?.groupDecision === "DENY" ? "Organization restriction" : access[p]?.state === "LIVE" && access[p]?.groupDecision === "ALLOW" ? "Organization grant" : inherited(p) ? "Role default" : "Not granted";
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => { node?.close(); }; }, []);
  function close() {
    if (!saving && (!dirty || window.confirm("Discard unsaved access changes?"))) onClose();
  }
  function toggle(codes: string[], enabled: boolean) {
    setChanges(old => {
      const next = { ...old };
      for (const p of codes) {
        if (enabled && !canGrant(p)) continue;
        next[p] = enabled ? "ALLOW" : "DENY";
      }
      return next;
    });
    setError(""); setSavedMessage(""); setAck(false);
  }
  function ensureCompany() { if (getSelectedCompanySlug() !== slug) throw new Error("Company changed. Reopen this employee in the selected company."); }
  async function save() {
    if (saving || !dirty) return;
    if (payrollWarning && !ack) { setError("Confirm the company-wide salary visibility before saving."); return; }
    setSaving(true); setError("");
    try {
      ensureCompany();
      if (rolesChanged && roleIds.some(id => !roles.some(r => r.id === id && r.active))) throw new Error("Remove inactive custom roles before saving role changes.");
      // Recheck role definitions before saving. The server atomically checks membership revision
      // and expected company overrides, then writes both permission stores in one transaction.
      const [builtIns, freshRoles] = await Promise.all([applicationRoleService.builtIn(), applicationRoleService.list()]);
      ensureCompany();
      const role = builtIns.find(r => r.code === data.member.role);
      if (!role || role.permissions.length !== data.roleDefaults.size || role.permissions.some(p => !data.roleDefaults.has(p))) throw new Error("Role defaults changed. Reopen this employee.");
      if (roleIds.some(id => { const was=roles.find(r=>r.id===id), now=freshRoles.find(r=>r.id===id); return !was || !now || was.revision!==now.revision || was.active!==now.active; })) throw new Error("Custom role changed. Reopen this employee.");
      const saved = await applicationAccessService.saveModules(data.member.id, { revision: custom.revision, roleIds, decisions: changes, expectedCompanyOverrides: baseline.overrides });
      ensureCompany();
      setBaseline(saved.company); setCustom(saved.application); setRoleIds(saved.application.roleIds); setChanges({}); setAccess(saved.access); setAck(false); setSavedMessage("Saved. The access indicators below reflect the server’s latest authorization checks.");
      onSaved();
    } catch (e) { setError(apiErrorMessage(e)); }
    finally { setSaving(false); }
  }
  function resetModules() {
    setChanges(old => { const next={...old}; for(const p of shownGroups.flatMap(g=>g.pages).flatMap(codesFor)) {if (baseline.overrides[p] || custom.overrides[p]) next[p]="INHERIT"; else delete next[p];} return next; });
    setSavedMessage(""); setAck(false);
  }

  return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close(); }} aria-labelledby="edit-access-title" className="card fixed inset-0 m-auto w-[calc(100%-24px)] max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl p-0 text-slate-900 backdrop:bg-black/45 dark:text-slate-100">
    <form onSubmit={e => { e.preventDefault(); void save(); }} className="flex max-h-[90vh] flex-col">
      <header className="flex shrink-0 items-center justify-between border-b border-slate-200 p-4 dark:border-slate-700"><h3 id="edit-access-title" className="text-lg font-bold">Edit User Access</h3><button type="button" className="btn-secondary" aria-label="Close" disabled={saving} onClick={close}><X size={18}/></button></header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <ErrorAlert message={error}/>
        {savedMessage && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">{savedMessage}</p>}
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div className="flex-1"><div className="font-semibold">{name}</div><p className="text-xs text-slate-500">{code ? `${code} · ` : ""}{data.member.email}</p></div><div><span className="text-xs text-slate-500">Existing application role</span><div className="font-semibold">{human(data.member.role)}</div></div></div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-700">
          <div className="flex gap-1" role="group" aria-label="Access category">
            {([ ["pages", "Module access"], ["actions", "Action permissions"] ] as const).map(([value,label]) => <button key={value} type="button" aria-pressed={mode===value} onClick={()=>setMode(value)} className={mode===value?"btn-primary":"btn-secondary"}>{label}</button>)}
          </div>
          <button type="button" className="btn-secondary text-xs" disabled={saving} onClick={resetModules}>Reset this tab to defaults</button>
        </div>
        <p className="text-xs text-slate-500">{mode === "pages" ? "Tick to allow page viewing, untick to deny." : "Choose actions separately. Viewing must also be authorized for migrated management actions."} The access indicator is the last saved server check, not a prediction of your draft. Role defaults and individual overrides are separate. A pending or disabled route cannot receive a new independent grant here.</p>
        {!available.length && <p className="rounded-lg border p-3 text-sm text-slate-500">No configurable modules were returned. Check the backend update.</p>}
        <div className="space-y-2">{shownGroups.map(g => {
          const codes = g.pages.flatMap(codesFor);
          // Group selection may grant only server-approved codes; never silently queue new grants.
          const grantable = codes.filter(canGrant);
          const revocable = codes.filter(p=>checked(p));
          const count = codes.filter(checked).length;
          const isOpen = expanded.includes(g.label);
          const all = grantable.length > 0 && grantable.every(checked);
          return <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700" key={g.label}>
            <div className="flex items-center gap-3 px-3 py-2.5">
              <input type="checkbox" className="h-4 w-4 shrink-0 accent-violet-600" aria-label={`Toggle available ${g.label} ${mode}`} checked={all} ref={node => { if (node) node.indeterminate = !all && count>0; }} disabled={saving || !grantable.length} onChange={e => toggle(e.target.checked ? grantable : revocable, e.target.checked)}/>
              <button type="button" className="flex flex-1 items-center gap-2 text-left text-sm font-semibold" aria-expanded={isOpen} onClick={() => setExpanded(old => isOpen ? old.filter(x => x !== g.label) : [...old, g.label])}>{g.label}<span className="ml-auto text-xs font-normal text-slate-500">{count}/{codes.length}</span>{isOpen ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}</button>
            </div>
            {isOpen && <div className="divide-y divide-slate-100 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-700">{g.pages.filter(p=>codesFor(p).length).map(p => <div className="px-3 py-2.5" key={p.code}>
              {mode === "actions" && <p className="mb-2 text-sm font-semibold">{p.label}</p>}
              <div className={mode==="actions"?"grid gap-2 sm:grid-cols-2":"space-y-2"}>{codesFor(p).map(c=> <div key={c} className="flex items-start gap-2">
                <div className="flex min-w-0 flex-1 items-start gap-2 text-sm"><input aria-label={`${p.label} ${mode==="pages"?"view":human(c.split(".")[1])}`} id={`access-${c}`} type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600" disabled={saving || (!checked(c) && !canGrant(c))} checked={checked(c)} onChange={e=>toggle([c],e.target.checked)}/><span className="min-w-0"><label htmlFor={`access-${c}`} className="cursor-pointer font-medium">{mode==="pages"?p.label:human(c.split(".")[1])}</label><span className="block text-xs text-slate-500">{source(c)}{changes[c] ? " · Unsaved" : ""}</span><span title={access[c]?.detail} className={`block text-xs ${access[c]?.effective===true?"text-emerald-600":"text-slate-500"}`}>{statusLabel(c)}</span>{access[c] && access[c].effective!==true && <details className="mt-1 text-xs text-slate-500"><summary className="cursor-pointer text-violet-600">Why?</summary><p className="mt-1">{access[c].detail}</p></details>}</span></div>
                {decision(c)!=="INHERIT" && <button type="button" disabled={saving} className="shrink-0 text-xs text-violet-600 hover:underline" onClick={()=>{setChanges(old=>({...old,[c]:"INHERIT"}));setSavedMessage("");setAck(false);}}>Reset</button>}
              </div>)}</div>
            </div>)}</div>}
          </div>;
        })}</div>
        {roles.length > 0 && <details className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"><summary className="cursor-pointer text-sm font-semibold">Custom application roles ({roleIds.length})</summary><p className="my-2 text-xs text-slate-500">Optional. Custom-role grants are enforced only where the existing pilot supports them.</p><div className="grid gap-2 sm:grid-cols-2">{roles.map(r => <label key={r.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" checked={roleIds.includes(r.id)} disabled={saving || (!r.active && !roleIds.includes(r.id))} onChange={e => { setRoleIds(old => e.target.checked ? [...old, r.id] : old.filter(id => id !== r.id)); setError(""); setSavedMessage(""); setAck(false); }}/>{r.name}{!r.active ? " (inactive)" : ""}</label>)}</div></details>}
        {payrollWarning && <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={ack} onChange={e=>setAck(e.target.checked)}/><span>I confirm this user may view company-wide salary summaries if the backend checks and data scope allow it. This does not authorize payroll processing.</span></label>}
        <p className="text-xs text-slate-500">For scoped employee viewing or custom roles, configure data scope under Access Administration. Unsupported independent permissions remain pending migration. Resetting a rule does not remove other rules or scopes.</p>
      </div>
      <footer className="flex shrink-0 justify-end gap-2 border-t border-slate-200 p-4 dark:border-slate-700"><button type="button" className="btn-secondary" disabled={saving} onClick={close}>{dirty?"Cancel":"Close"}</button><button type="submit" className="btn-primary" disabled={saving || !dirty || (payrollWarning && !ack)}>{saving ? "Saving…" : "Save Access"}</button></footer>
    </form>
  </dialog>;
}
