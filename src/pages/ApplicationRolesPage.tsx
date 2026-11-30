import { useEffect, useMemo, useState } from "react";
import { Copy, LockKeyhole, Pencil, Plus, Search, ShieldCheck, X } from "lucide-react";
import { applicationRoleService as service } from "../services/applicationRoleService";
import type { BuiltInRole, RoleDefinition, RoleInput, PermissionModule } from "../services/applicationRoleService";
import { apiErrorMessage } from "../services/api";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";

const blank = (): RoleInput => ({ code: "", name: "", description: "", active: true, permissions: [] });
const field = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";
const label = (code: string) => code.toLowerCase().split("_").map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join(" ");
const groupsFor = (codes: string[]): PermissionModule[] => {
  const groups = new Map<string,string[]>();
  for (const code of codes) { const [module,action] = code.split("."); if(module&&action) groups.set(module,[...(groups.get(module)??[]),action]); }
  return Array.from(groups,([code,actions])=>({code,actions}));
};

type Editor = { kind:"builtin"; role:BuiltInRole; permissions:string[] } | { kind:"custom"; id:number|null; form:RoleInput };
export default function ApplicationRolesPage() {
  const [builtIn,setBuiltIn] = useState<BuiltInRole[]>([]);
  const [custom,setCustom] = useState<RoleDefinition[]>([]);
  const [catalog,setCatalog] = useState<PermissionModule[]>([]);
  const [editor,setEditor] = useState<Editor|null>(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const [search,setSearch] = useState("");
  const [kind,setKind] = useState("ALL");
  const [permissionSearch,setPermissionSearch] = useState("");
  const [expanded,setExpanded] = useState<string[]>([]);
  useEffect(()=>{let alive=true; Promise.all([service.builtIn(),service.list(),service.catalog()]).then(([b,r,c])=>{if(alive){setBuiltIn(b);setCustom(r);setCatalog(c);}}).catch(e=>{if(alive)setError(apiErrorMessage(e));}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[]);
  function prepare(){setError("");setMessage("");setPermissionSearch("");setExpanded([]);}
  function openCustom(role?:RoleDefinition,copy=false){prepare();setEditor({kind:"custom",id:role&&!copy?role.id:null,form:role?{code:copy?"":role.code,name:copy?`${role.name} Copy`:role.name,description:role.description,active:copy||role.active,permissions:[...role.permissions],revision:copy?undefined:role.revision}:blank()});}
  function openBuiltIn(role:BuiltInRole){if(!role.editable)return;prepare();setEditor({kind:"builtin",role,permissions:[...role.permissions]});}
  const selected = editor?.kind==="builtin"?editor.permissions:editor?.form.permissions??[];
  const modules = useMemo(()=>editor?.kind==="builtin"?groupsFor(editor.role.availablePermissions):catalog,[editor,catalog]);
  const visibleModules = modules.map(m=>({ ...m, actions: m.actions.filter(a=>`${m.code} ${label(m.code)} ${a} ${label(a)}`.toLowerCase().includes(permissionSearch.trim().toLowerCase())) })).filter(m=>m.actions.length);
  const visibleCodes = visibleModules.flatMap(m=>m.actions.map(a=>`${m.code}.${a}`));
  function toggle(codes:string[],enabled:boolean){setEditor(old=>{if(!old)return old;const prior=old.kind==="builtin"?old.permissions:old.form.permissions;const next=enabled?[...new Set([...prior,...codes])]:prior.filter(p=>!codes.includes(p));return old.kind==="builtin"?{...old,permissions:next}:{...old,form:{...old.form,permissions:next}};});}
  function changeForm(patch:Partial<RoleInput>){setEditor(old=>old?.kind==="custom"?{...old,form:{...old.form,...patch}}:old);}
  async function save(){if(!editor||saving)return;setSaving(true);setError("");try{
    if(editor.kind==="builtin"){
      const removed=editor.role.permissions.filter(p=>!editor.permissions.includes(p)).length;
      const added=editor.permissions.filter(p=>!editor.role.permissions.includes(p)).length;
      if((removed||added)&&!window.confirm(`Apply ${added} addition(s) and ${removed} removal(s) to every ${editor.role.name} member of this company? Payroll View gives company-wide salary visibility when its pilot is enabled. Other unmigrated grants remain staged.`))return;
      const next=await service.updateBuiltIn(editor.role.code,editor.role.revision,editor.permissions);
      setBuiltIn(old=>old.map(r=>r.code===next.code?next:r));setMessage("Built-in role defaults saved for this company.");
    }else{const next=editor.id===null?await service.create(editor.form):await service.update(editor.id,editor.form);setCustom(old=>[...old.filter(r=>r.id!==next.id),next].sort((a,b)=>a.name.localeCompare(b.name)));setMessage("Custom role saved. Additional grants are staged except enabled migrated modules.");}
    setEditor(null);
  }catch(e){setError(apiErrorMessage(e));}finally{setSaving(false);}}
  const match=(r:{name:string;code:string})=>`${r.name} ${r.code}`.toLowerCase().includes(search.trim().toLowerCase());
  const filteredBuiltIn=kind==="CUSTOM"?[]:builtIn.filter(match);
  const filteredCustom=kind==="BUILTIN"?[]:custom.filter(match);
  if(loading)return <LoadingBlock label="Loading application roles…"/>;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Application Roles</h2><p className="text-sm text-slate-500">Configure existing application roles and create custom roles.</p></div><button type="button" className="btn-primary flex items-center gap-2" disabled={!catalog.length} onClick={()=>openCustom()}><Plus size={16}/> Add Role</button></div>
    {!editor&&<ErrorAlert message={error}/>}{message&&<p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{message}</p>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Built-in roles",builtIn.length],["Protected roles",builtIn.filter(r=>!r.editable).length],["Custom roles",custom.length],["Active custom roles",custom.filter(r=>r.active).length]].map(([name,count])=><div key={name} className="card min-h-[72px] p-3"><p className="text-xs font-medium text-slate-500">{name}</p><p className="text-xl font-bold">{count}</p></div>)}</div>
    <div className="card overflow-hidden"><div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-3 dark:border-slate-800"><div className="relative min-w-[180px] flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search roles" className={`${field} pl-9`} placeholder="Search role name or code…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select aria-label="Role type" className="rounded-lg border px-3 py-2 text-sm dark:bg-slate-900" value={kind} onChange={e=>setKind(e.target.value)}><option value="ALL">All roles</option><option value="BUILTIN">Built-in</option><option value="CUSTOM">Custom</option></select></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[670px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800"><tr>{["Role","Type","Permissions","Status","Actions"].map(h=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {filteredBuiltIn.map(r=><tr key={r.code}><td className="px-4 py-3"><div className="flex items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-950"><ShieldCheck size={18}/></span><div><p className="font-semibold">{r.name}</p><p className="text-xs text-slate-500">{r.code}</p></div></div></td><td className="px-4 py-3 text-slate-500">Built-in</td><td className="px-4 py-3">{r.editable?`${r.permissions.length} / ${r.availablePermissions.length}`:"System managed"}</td><td className="px-4 py-3 text-sm text-emerald-600">Active</td><td className="px-4 py-3">{r.editable?<button className="btn-secondary inline-flex items-center gap-2" onClick={()=>openBuiltIn(r)}><Pencil size={14}/> Edit</button>:<span className="inline-flex items-center gap-1 text-xs text-slate-500"><LockKeyhole size={14}/> Protected</span>}</td></tr>)}
        {filteredCustom.map(r=><tr key={r.id}><td className="px-4 py-3"><p className="font-semibold">{r.name}</p><p className="text-xs text-slate-500">{r.code}</p></td><td className="px-4 py-3 text-slate-500">Custom</td><td className="px-4 py-3">{r.permissions.length}</td><td className={`px-4 py-3 ${r.active?"text-emerald-600":"text-slate-500"}`}>{r.active?"Active":"Inactive"}</td><td className="px-4 py-3"><div className="flex gap-2"><button className="btn-secondary inline-flex items-center gap-1" onClick={()=>openCustom(r)}><Pencil size={14}/> Edit</button><button className="btn-secondary inline-flex items-center gap-1" onClick={()=>openCustom(r,true)}><Copy size={14}/> Duplicate</button></div></td></tr>)}
      </tbody></table>{!filteredBuiltIn.length&&!filteredCustom.length&&<p className="p-6 text-center text-sm text-slate-500">No matching roles.</p>}</div>
    </div>
    <p className="text-xs leading-5 text-slate-500">All editable roles share the business permission catalogue. New organization master and company payroll viewing grants are enforced only when their respective pilots are enabled. Other additional grants are saved but not active in legacy APIs. Protected administrative privileges remain separate.</p>
    {editor&&<div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-3" onKeyDown={e=>{if(e.key==="Escape"&&!saving)setEditor(null);}}><section role="dialog" aria-modal="true" aria-labelledby="role-editor-title" className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-900">
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800"><div><h2 id="role-editor-title" className="text-lg font-bold">{editor.kind==="builtin"?`Edit ${editor.role.name} permissions`:editor.id===null?"Add Application Role":"Edit Application Role"}</h2><p className="mt-1 text-xs text-slate-500">{editor.kind==="builtin"?"Changes affect all members of this role in the selected company.":"Choose the permissions for this custom role."}</p></div><button type="button" disabled={saving} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close" onClick={()=>setEditor(null)}><X size={19}/></button></header>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={e=>{e.preventDefault();void save();}}><div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4"><ErrorAlert message={error}/>
      {editor.kind==="custom"&&<><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Role name<input required maxLength={100} className={`${field} mt-1`} disabled={saving} value={editor.form.name} onChange={e=>changeForm({name:e.target.value})}/></label><label className="text-sm font-medium">Role code<input required disabled={saving||editor.id!==null} pattern="[A-Z][A-Z0-9_]{1,63}" className={`${field} mt-1`} value={editor.form.code} onChange={e=>changeForm({code:e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g,"_")})}/></label></div><label className="block text-sm font-medium">Description<textarea maxLength={500} rows={2} className={`${field} mt-1`} disabled={saving} value={editor.form.description} onChange={e=>changeForm({description:e.target.value})}/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" disabled={saving} checked={editor.form.active} onChange={e=>changeForm({active:e.target.checked})}/> Active</label></>}
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Module Permissions <span className="ml-2 text-xs font-normal text-slate-500">{selected.length} selected</span></h3><div className="flex flex-wrap gap-2"><button type="button" className="btn-secondary" disabled={saving||!visibleCodes.length} onClick={()=>toggle(visibleCodes,true)}>Select shown</button><button type="button" className="btn-secondary" disabled={saving||!visibleCodes.length} onClick={()=>toggle(visibleCodes,false)}>Clear shown</button>{editor.kind==="builtin"&&<button type="button" className="btn-secondary" disabled={saving} onClick={()=>setEditor(old=>old?.kind==="builtin"?{...old,permissions:[...(old.role.defaultPermissions??[])]}:old)}>Restore defaults</button>}</div></div>
      <p className="rounded-lg border p-2 text-xs text-slate-500">Additional grants are active only on enabled migrated routes. Designations permissions also control Job Roles. Shifts grants are live with the shift pilot enabled. Employee View can open the scoped directory with an explicit scope. Payroll View authorizes company-wide dashboard and payslip viewing when enabled; payroll actions remain legacy-restricted. Other new grants are staged.</p>
      <input className={field} aria-label="Search permissions" placeholder="Search module or action…" value={permissionSearch} onChange={e=>setPermissionSearch(e.target.value)}/>
      <div className="space-y-2">{visibleModules.map(m=>{const codes=m.actions.map(a=>`${m.code}.${a}`);const all=codes.every(c=>selected.includes(c));const open=!!permissionSearch.trim()||expanded.includes(m.code);return <div key={m.code} className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"><div className="flex items-center gap-3 bg-slate-50 p-3 dark:bg-slate-800"><input type="checkbox" className="h-4 w-4 accent-violet-600" aria-label={`Select ${label(m.code)} permissions`} disabled={saving} checked={all} ref={el=>{if(el)el.indeterminate=!all&&codes.some(c=>selected.includes(c));}} onChange={e=>toggle(codes,e.target.checked)}/><button type="button" aria-expanded={open} className="flex flex-1 items-center justify-between gap-2 text-left text-sm font-semibold" onClick={()=>setExpanded(old=>old.includes(m.code)?old.filter(c=>c!==m.code):[...old,m.code])}>{label(m.code)}<span className="text-xs font-normal text-slate-500">{codes.filter(c=>selected.includes(c)).length}/{codes.length} · {open?"−":"+"}</span></button></div>{open&&<div className="grid gap-3 p-3 sm:grid-cols-3">{codes.map((c,i)=><label key={c} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" disabled={saving} checked={selected.includes(c)} onChange={e=>toggle([c],e.target.checked)}/>{label(m.actions[i])}</label>)}</div>}</div>;})}{!visibleModules.length&&<p className="py-3 text-sm text-slate-500">No matching permissions.</p>}</div>
      </div><footer className="flex items-center justify-end gap-2 border-t border-slate-200 p-4 dark:border-slate-800"><button type="button" className="btn-secondary" disabled={saving} onClick={()=>setEditor(null)}>Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving?"Saving…":"Save permissions"}</button></footer></form>
    </section></div>}
  </section>;
}
