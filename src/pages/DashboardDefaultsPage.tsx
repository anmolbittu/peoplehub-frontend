import { recommendedLayout, wideWidgets } from "../components/dashboardPresentation";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { personalDashboardService as api } from "../services/personalDashboardService";
import type { DashboardPresets, Placement } from "../services/personalDashboardService";
import { apiErrorMessage } from "../services/api";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";

export default function DashboardDefaultsPage() {
  const [data,setData]=useState<DashboardPresets|null>(null);
  const [key,setKey]=useState("COMPANY");
  const [draft,setDraft]=useState<Placement[]>([]);
  const [query,setQuery]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const request=useRef<AbortController|null>(null);
  function apply(d:DashboardPresets,k:string){setData(d);setDraft(d.presets.find(p=>p.key===k)?.layout??[]);}
  useEffect(()=>{const c=new AbortController();request.current=c;api.defaults(c.signal).then(d=>{if(!c.signal.aborted)apply(d,"COMPANY");}).catch(e=>{if(!c.signal.aborted)setError(apiErrorMessage(e));});return()=>request.current?.abort();},[]);
  async function save(reset=false){if(busy)return;setBusy(true);setError("");setMessage("");request.current?.abort();const c=new AbortController();request.current=c;try{const d=reset?await api.resetDefaults(key,c.signal):await api.saveDefaults(key,draft,c.signal);if(!c.signal.aborted){apply(d,key);setMessage(reset?"Default removed. Users inherit the next applicable layout.":"Default layout saved.");}}catch(e){if(!c.signal.aborted)setError(apiErrorMessage(e));}finally{if(!c.signal.aborted)setBusy(false);}}
  function toggle(id:string){setMessage("");setDraft(old=>old.some(p=>p.id===id)?old.filter(p=>p.id!==id):[...old,{id,wide:wideWidgets.has(id)}]);}
  function move(i:number,delta:number){setMessage("");setDraft(old=>{const j=i+delta;if(j<0||j>=old.length)return old;const next=[...old];[next[i],next[j]]=[next[j],next[i]];return next;});}
  if(!data)return error?<ErrorAlert message={error}/>:<LoadingBlock label="Loading dashboard defaults…"/>;
  const configured=data.presets.find(p=>p.key===key)?.configured;
  const chartIds=wideWidgets;
  const visible=data.registry.filter(w=>!w.adminOnly).filter(w=>w.label.toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="space-y-4">
    <div><h2 className="text-xl font-bold">Dashboard Defaults</h2><p className="mt-1 text-sm text-slate-500">Configure widget layouts for non-admin users. The Company Admin uses the original dashboard. A layout never grants permission to view data.</p></div>
    <ErrorAlert message={error}/>{message&&<p role="status" className="text-sm text-emerald-600">{message}</p>}
    <div className="card p-4"><label htmlFor="dashboard-audience" className="block text-sm font-semibold">Audience</label><select id="dashboard-audience" className="mt-2 w-full max-w-lg rounded-lg border px-3 py-2 text-sm dark:bg-slate-900" value={key} disabled={busy} onChange={e=>{setKey(e.target.value);apply(data,e.target.value);setMessage("");setError("");}}>{data.audiences.filter(a=>a.key!=="LEGACY:ADMIN").map(a=><option key={a.key} value={a.key}>{a.label}</option>)}</select><p className="mt-2 text-xs text-slate-500">{configured?"Saved default exists":"No saved default; inherits another layout"}</p></div>
    <div className="grid gap-3 lg:grid-cols-2">
      <section className="card p-4"><h3 className="font-semibold">Available widgets</h3><input aria-label="Search widgets" className="mt-3 w-full rounded-lg border p-2 text-sm dark:bg-slate-900" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search widgets…"/><div className="my-3 flex gap-2"><button type="button" className="btn-secondary" disabled={busy} onClick={()=>{setDraft(old=>[...old,...visible.filter(w=>!old.some(p=>p.id===w.id)).map(w=>({id:w.id,wide:chartIds.has(w.id)}))]);setMessage("");}}>Select shown</button><button type="button" className="btn-secondary" disabled={busy} onClick={()=>{setDraft(recommendedLayout(data.registry.filter(w=>!w.adminOnly),key.replace("LEGACY:","")));setMessage("");}}>Recommended layout</button><button type="button" className="btn-secondary" disabled={busy||!draft.length} onClick={()=>{setDraft([]);setMessage("");}}>Clear</button></div><div className="max-h-96 space-y-2 overflow-y-auto">{visible.map(w=><label key={w.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700"><input className="h-4 w-4 accent-violet-600" type="checkbox" disabled={busy} checked={draft.some(p=>p.id===w.id)} onChange={()=>toggle(w.id)}/><span>{w.label}<span className="block text-xs text-slate-500">{w.adminOnly?"Administrator-only":w.permission}</span></span></label>)}{!visible.length&&<p className="text-sm text-slate-500">No matching widgets.</p>}</div></section>
      <section className="card p-4"><h3 className="font-semibold">Widget order <span className="text-xs font-normal text-slate-500">({draft.length})</span></h3><p className="my-3 text-xs text-slate-500">Change the order and width of each selected widget.</p><div className="max-h-96 space-y-2 overflow-y-auto">{draft.map((p,i)=><div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm dark:border-slate-700"><span className="min-w-0 flex-1">{data.registry.find(w=>w.id===p.id)?.label??p.id}</span><button type="button" aria-label="Move up" className="rounded p-1" disabled={busy||i===0} onClick={()=>move(i,-1)}><ArrowUp size={16}/></button><button type="button" aria-label="Move down" className="rounded p-1" disabled={busy||i===draft.length-1} onClick={()=>move(i,1)}><ArrowDown size={16}/></button><button type="button" className="btn-secondary" disabled={busy} onClick={()=>{setDraft(old=>old.map(x=>x.id===p.id?{...x,wide:!x.wide}:x));setMessage("");}}>{p.wide?"Wide":"Compact"}</button><button type="button" className="rounded p-1" disabled={busy} aria-label={`Remove ${p.id}`} onClick={()=>toggle(p.id)}><X size={16}/></button></div>)}{!draft.length&&<p className="py-6 text-center text-sm text-slate-500">No widgets selected.</p>}</div></section>
    </div>
    <section className="card p-4"><h3 className="mb-3 font-semibold">Layout preview</h3><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{draft.map(p=><div key={p.id} className={`rounded-lg border p-3 ${p.wide?"sm:col-span-2":""}`}><p className="text-sm font-medium">{data.registry.find(w=>w.id===p.id)?.label??p.id}</p><div className="mt-3 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700"/></div>)}</div>{!draft.length&&<p className="text-xs text-slate-500">Select widgets to preview the layout.</p>}</section>
    <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" disabled={busy||!configured} onClick={()=>void save(true)}>Remove Default</button><button type="button" className="btn-primary" disabled={busy} onClick={()=>void save()}>{busy?"Saving…":"Save Default"}</button></div>
  </section>;
}
