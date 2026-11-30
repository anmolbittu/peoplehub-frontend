import { useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { navigationAllowed, useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import api, { apiErrorMessage } from "../services/api";

type Entry = { id:number; employeeCode:string; name:string; department:string|null; designation:string|null };
type Result = { content:Entry[]; page:number; size:number; hasNext:boolean };
const SIZE=20;
export default function ScopedEmployeeDirectoryPage(){
  const {navigation,loading,error}=useWorkspaceAccess();
  const {user}=useAuth();
  const company=useSelectedCompany();
  if(loading) return <LoadingBlock label="Checking directory access…"/>;
  if(!navigationAllowed("/scoped-directory",navigation)) return <ErrorAlert message={error||"You do not have an active scoped directory grant."}/>;
  return <Directory key={`${user?.id}:${company?.slug??window.location.hostname}`}/>;
}
function Directory(){
  const [draft,setDraft]=useState("");
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(0);
  const [refresh,setRefresh]=useState(0);
  const [data,setData]=useState<Result|null>(null);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState("");
  useEffect(()=>{
    const renew=()=>setRefresh(v=>v+1);
    window.addEventListener("focus",renew);
    const timer=window.setInterval(renew,60000);
    return ()=>{window.removeEventListener("focus",renew);window.clearInterval(timer);};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    let active=true;
    setData(null);setError("");setBusy(true);
    api.get<Result>("/tenant/scoped-directory",{params:{search,page,size:SIZE},signal:controller.signal})
      .then(r=>{if(active)setData(r.data);})
      .catch(e=>{if(active)setError(apiErrorMessage(e));})
      .finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;controller.abort();};
  },[search,page,refresh]);
  return <>
    <PageHeader title="Scoped Directory" description="Read-only employee directory within your assigned data scope." actions={<button className="btn-secondary" type="button" onClick={()=>setRefresh(v=>v+1)} disabled={busy}><RefreshCw size={16}/> Refresh</button>}/>
    <section className="card overflow-hidden">
      <form className="flex flex-wrap gap-2 p-3" onSubmit={e=>{e.preventDefault();setPage(0);setSearch(draft.trim());setRefresh(v=>v+1);}}>
        <div className="relative min-w-[180px] flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className="input input-with-icon" aria-label="Search scoped employees" value={draft} maxLength={100} onChange={e=>setDraft(e.target.value)} placeholder="Search name or employee code"/></div>
        <button className="btn-secondary" type="submit" disabled={busy}>Search</button>
      </form>
      <ErrorAlert message={error}/>
      {busy?<LoadingBlock label="Loading authorized employees…"/>:!error&&data&&<>
        {data.content.length===0?<EmptyState title="No matching employees" description="Only active employees in your configured scope are shown."/>:
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-y border-slate-200 text-xs text-slate-500 dark:border-slate-700">{["Employee Code","Employee Name","Department","Designation"].map(h=><th key={h} className="px-4 py-3" scope="col">{h}</th>)}</tr></thead><tbody>{data.content.map(r=><tr key={r.id} className="border-b border-slate-100 dark:border-slate-800"><td className="px-4 py-3">{r.employeeCode}</td><td className="px-4 py-3 font-medium">{r.name}</td><td className="px-4 py-3">{r.department||"—"}</td><td className="px-4 py-3">{r.designation||"—"}</td></tr>)}</tbody></table></div>}
        <div className="flex items-center justify-between gap-2 p-3"><span className="text-xs text-slate-500">Page {page+1} · {data.content.length} records</span><div className="flex gap-2"><button className="btn-secondary" type="button" disabled={page===0} onClick={()=>setPage(v=>v-1)}>Previous</button><button className="btn-secondary" type="button" disabled={!data.hasNext} onClick={()=>setPage(v=>v+1)}>Next</button></div></div>
      </>}
    </section>
  </>;
}
