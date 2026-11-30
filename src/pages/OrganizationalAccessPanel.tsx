import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Search, X } from "lucide-react";
import api, { apiErrorMessage } from "../services/api";
import { getSelectedCompanySlug } from "../context/SelectedCompany";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
export type GroupKind = "DEPARTMENT" | "DESIGNATION" | "JOB_ROLE";
type Rule = "ALLOW" | "DENY" | "INHERIT";
type Target = { id:number; name:string };
type Option = { code:string; editable:boolean; detail:string };
type GroupMember = {membershipId:number;employmentId:number;name:string;employeeCode:string;email:string;approved:boolean};
type Policy = { decisions:Record<string,Rule>; catalog:Option[]; members:GroupMember[]; approvals:Record<string,number> };
const nameFor:Record<GroupKind,string>={DEPARTMENT:"Department",DESIGNATION:"Designation",JOB_ROLE:"Job Role"};
const human=(value:string)=>value.toLowerCase().replaceAll("_"," ").replace(/(^| )\w/g,c=>c.toUpperCase());
const base="/tenant/application-access/groups";
export default function OrganizationalAccessPanel({kind}:{kind:GroupKind}) {
  const [targets,setTargets]=useState<Target[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [query,setQuery]=useState("");
  const [opening,setOpening]=useState(false);
  const [edit,setEdit]=useState<{target:Target;policy:Policy}|null>(null);
  const slug=getSelectedCompanySlug();
  useEffect(()=>{let active=true;api.get<Target[]>(`${base}/${kind}`).then(r=>{if(active)setTargets(r.data)}).catch(e=>{if(active)setError(apiErrorMessage(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[kind]);
  async function open(t:Target){setOpening(true);setError("");try{const r=await api.get<Policy>(`${base}/${kind}/${t.id}`);if(getSelectedCompanySlug()===slug)setEdit({target:t,policy:r.data});}catch(e){setError(apiErrorMessage(e))}finally{setOpening(false)}}
  if(loading)return <LoadingBlock label="Loading groups…"/>;
  return <section className="space-y-3"><header><h2 className="text-xl font-bold">{nameFor[kind]} Access</h2><p className="text-sm text-slate-500">Grant permissions to selected group members. New or changed employment assignments require approval; individual overrides and security restrictions still apply.</p></header>
    <ErrorAlert message={error}/><div className="card overflow-hidden"><div className="relative p-3"><Search className="absolute left-6 top-6 text-slate-400" size={16}/><input className="input pl-9" placeholder={`Search ${nameFor[kind].toLowerCase()}…`} value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <table className="w-full text-left text-sm"><thead className="table-head"><tr><th className="p-3">{nameFor[kind]}</th><th className="p-3 text-right">Action</th></tr></thead><tbody>{targets.filter(t=>t.name.toLowerCase().includes(query.toLowerCase())).map(t=><tr className="table-row" key={t.id}><td className="p-3 font-medium">{t.name}</td><td className="p-3 text-right"><button type="button" className="btn-secondary inline-flex items-center gap-2" disabled={opening} onClick={()=>void open(t)}><Pencil size={14}/>Edit Access</button></td></tr>)}</tbody></table>{!targets.filter(t=>t.name.toLowerCase().includes(query.toLowerCase())).length&&<p className="p-4 text-center text-sm text-slate-500">No matching active groups.</p>}</div>
    {edit&&<Editor kind={kind} target={edit.target} initial={edit.policy} slug={slug} close={()=>setEdit(null)}/>}</section>;
}
function Editor({kind,target,initial,slug,close}:{kind:GroupKind;target:Target;initial:Policy;slug:string|null;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [policy,setPolicy]=useState(initial);
  const [changes,setChanges]=useState<Record<string,Rule>>({});
  const [tab,setTab]=useState<"VIEW"|"ACTION"|"MEMBERS">("VIEW");
  const [approved,setApproved]=useState<Record<string,number>>(()=>Object.fromEntries(initial.members.filter(m=>m.approved).map(m=>[String(m.membershipId),m.employmentId])));
  const [open,setOpen]=useState<string[]>(["PAYROLL","DEPARTMENTS"]);
  const [query,setQuery]=useState("");
  const [ack,setAck]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const approvalsChanged=JSON.stringify(Object.entries(approved).sort())!==JSON.stringify(Object.entries(policy.approvals).sort());
  const dirty=Object.keys(changes).length>0||approvalsChanged;
  const groups=Array.from(new Set(policy.catalog.map(o=>o.code.split(".")[0])));
  const rule=(code:string)=>changes[code]??policy.decisions[code]??"INHERIT";
  function setRule(code:string,r:Rule){setChanges(old=>{const next={...old};if(r===(policy.decisions[code]??"INHERIT"))delete next[code];else next[code]=r;return next});setMessage("");setAck(false)}
  const needsAck=rule("PAYROLL.VIEW")==="ALLOW"&&(changes["PAYROLL.VIEW"]==="ALLOW"||Object.entries(approved).some(([id,employment])=>policy.approvals[id]!==employment));
  useEffect(()=>{const node=ref.current;node?.showModal();return()=>node?.close()},[]);
  function leave(){if(!saving&&(!dirty||window.confirm("Discard unsaved group changes?")))close()}
  async function save(){if(saving||!dirty)return;setSaving(true);setError("");try{if(getSelectedCompanySlug()!==slug)throw new Error("Selected company changed. Reopen the group.");const response=await api.put<Policy>(`${base}/${kind}/${target.id}`,{expected:policy.decisions,decisions:changes,acknowledgeCompanySalary:ack,expectedApprovals:policy.approvals,approvals:approved});setPolicy(response.data);setApproved(Object.fromEntries(response.data.members.filter(m=>m.approved).map(m=>[String(m.membershipId),m.employmentId])));setChanges({});setAck(false);setMessage("Saved organization rules. Individual denials, company modules and data scopes still apply.")}catch(e){setError(apiErrorMessage(e))}finally{setSaving(false)}}
  return <dialog ref={ref} onCancel={e=>{e.preventDefault();leave()}} aria-labelledby="org-access-title" className="card fixed inset-0 m-auto w-[calc(100%-24px)] max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl p-0 text-slate-900 backdrop:bg-black/45 dark:text-slate-100"><form className="flex max-h-[90vh] flex-col" onSubmit={e=>{e.preventDefault();void save()}}>
    <header className="flex shrink-0 items-center justify-between border-b border-slate-200 p-4 dark:border-slate-700"><div><h3 className="text-lg font-bold" id="org-access-title">Edit {nameFor[kind]} Access</h3><p className="text-sm text-slate-500">{target.name} · approved current members</p></div><button type="button" className="btn-secondary" aria-label="Close" onClick={leave}><X size={18}/></button></header>
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"><ErrorAlert message={error}/>{message&&<p role="status" className="text-sm text-emerald-600">{message}</p>}
    <div className="flex flex-wrap gap-2"><button type="button" className={tab==="VIEW"?"btn-primary":"btn-secondary"} onClick={()=>setTab("VIEW")}>Module Access</button><button type="button" className={tab==="ACTION"?"btn-primary":"btn-secondary"} onClick={()=>setTab("ACTION")}>Action Permissions</button><button type="button" className={tab==="MEMBERS"?"btn-primary":"btn-secondary"} onClick={()=>setTab("MEMBERS")}>Approved Members ({Object.keys(approved).length})</button><input className="input min-w-[150px] flex-1" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search permissions…"/></div>
    <p className="text-xs text-slate-500">Allow applies to approved current members. Restrict applies to all current group members. Allow adds a group default; Restrict denies inherited access; both unchecked inherit other defaults. An individual override takes priority on migrated routes. Unavailable routes are shown, never silently staged.</p>
    {tab==="MEMBERS"?<div className="space-y-2"><p className="text-sm text-slate-500">Review the employee code and email before approving. A new or replaced employment record is not automatically authorized.</p><label className="flex gap-2 text-sm"><input type="checkbox" className="accent-violet-600" disabled={saving||!policy.members.length} checked={policy.members.length>0&&policy.members.every(m=>approved[String(m.membershipId)]===m.employmentId)} onChange={e=>{setApproved(e.target.checked?Object.fromEntries(policy.members.map(m=>[String(m.membershipId),m.employmentId])):{});setAck(false)}}/>Approve all current members</label><div className="divide-y rounded-lg border dark:border-slate-700">{policy.members.filter(m=>`${m.name} ${m.email} ${m.employeeCode}`.toLowerCase().includes(query.toLowerCase())).map(m=><label key={m.membershipId} className="flex items-center gap-3 p-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" checked={approved[String(m.membershipId)]===m.employmentId} disabled={saving} onChange={e=>{setApproved(old=>{const next={...old};if(e.target.checked)next[String(m.membershipId)]=m.employmentId;else delete next[String(m.membershipId)];return next});setAck(false)}}/><span><strong>{m.name}</strong><span className="block text-xs text-slate-500">{m.employeeCode} · {m.email}</span></span></label>)}{!policy.members.length&&<p className="p-3 text-sm text-slate-500">No eligible members.</p>}</div></div>:groups.map(g=>{const rows=policy.catalog.filter(o=>o.code.startsWith(g+".")&&(tab==="VIEW"?o.code.endsWith(".VIEW"):!o.code.endsWith(".VIEW"))&&human(o.code.replace("."," ")).toLowerCase().includes(query.trim().toLowerCase()));if(!rows.length)return null;const expanded=open.includes(g)||query.trim()!=="";return <div key={g} className="rounded-lg border border-slate-200 dark:border-slate-700"><button className="flex w-full items-center gap-2 p-3 text-left text-sm font-semibold" type="button" aria-expanded={expanded} onClick={()=>setOpen(old=>old.includes(g)?old.filter(x=>x!==g):[...old,g])}>{expanded?<ChevronDown size={16}/>:<ChevronRight size={16}/>} {human(g)}<span className="ml-auto text-xs font-normal text-slate-500">{rows.filter(o=>rule(o.code)==="ALLOW").length}/{rows.length}</span></button>{expanded&&<div className="overflow-x-auto border-t dark:border-slate-700"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Permission</th><th className="p-2 text-center">Allow</th><th className="p-2 text-center">Restrict</th></tr></thead><tbody>{rows.map(o=><tr key={o.code} className="border-t border-slate-100 dark:border-slate-800"><td className="p-2"><div>{human(o.code.split(".")[1])}</div><span className="text-xs text-slate-500">{o.editable?o.detail:"Unavailable · "+o.detail}</span>{!o.editable&&rule(o.code)!=="INHERIT"&&<button type="button" className="ml-2 text-xs text-violet-600" onClick={()=>setRule(o.code,"INHERIT")}>Remove stored rule</button>}</td>{(["ALLOW","DENY"] as const).map(r=><td key={r} className="p-2 text-center"><input type="checkbox" className="h-4 w-4 accent-violet-600" aria-label={`${human(o.code)} ${r}`} checked={rule(o.code)===r} disabled={saving||!o.editable} onChange={e=>setRule(o.code,e.target.checked?r:"INHERIT")}/></td>)}</tr>)}</tbody></table></div>}</div>})}
    {needsAck&&<label className="flex items-start gap-2 rounded border border-amber-300 p-3 text-sm"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>I authorize company-wide salary-summary viewing for selected approved members. This is not payroll processing access.</label>}
    </div><footer className="flex shrink-0 justify-end gap-2 border-t p-4 dark:border-slate-700"><button type="button" className="btn-secondary" onClick={leave} disabled={saving}>{dirty?"Cancel":"Close"}</button><button className="btn-primary" type="submit" disabled={saving||!dirty||(needsAck&&!ack)}>{saving?"Saving…":"Save Access"}</button></footer></form></dialog>
}
