import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpRight, CalendarDays, Clock3, FolderKanban, GripVertical, LayoutGrid, RefreshCw, Settings2, UsersRound, Wallet, X, CheckCircle2, Inbox, CalendarCheck, ChevronRight } from "lucide-react";
import AdminDashboard from "./AdminDashboard";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { useWorkspaceAccess, navigationAllowed } from "../hooks/useWorkspaceAccess";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { apiErrorMessage } from "../services/api";
import { personalDashboardService as api, type DashboardLayout, type Placement, type Widget, type Metric } from "../services/personalDashboardService";
import { preferredWide, recommendedLayout, wideWidgets, shortcutWidgets } from "../components/dashboardPresentation";
import "../styles/workspace-dashboard.css";

type MetricState = { result?: Metric; error?: string };
const titles:Record<string,string> = {
  "my-attendance":"Attendance today", "my-leave":"Pending leave", "my-payslips":"Paid payslips", "team-employees":"Direct reports",
  "my-attendance-history":"Recent attendance", "my-leave-balances":"Leave balance", "my-leave-history":"Leave requests", "my-payslip-history":"Recent payslips",
  "team-members":"My team", "team-leave-queue":"Team leave approvals", "team-attendance":"Team attendance", "holiday-calendar":"Upcoming holidays",
  "attendance-overview":"Attendance overview", "department-overview":"Departments", "projects":"My projects", "scoped-directory":"Employee directory",
};
const label=(w:Widget)=>titles[w.id]??w.label;
const iconFor=(id:string)=>id.includes("attendance")||id==="present"?Clock3:id.includes("leave")||id.includes("holiday")?CalendarDays:id.includes("pay")?Wallet:id==="projects"?FolderKanban:id.includes("employee")||id.includes("department")||id.includes("team")||id==="new-joiners"?UsersRound:LayoutGrid;
const pretty=(v:string)=>v.replaceAll("_"," ");
function statusClass(v:string) { const s=pretty(v).toUpperCase(); return ["PRESENT","APPROVED","PAID","LOCKED"].includes(s)?"positive":s.includes("PENDING")||s==="LATE"||s==="HALF DAY"?"warning":s==="ABSENT"||s==="REJECTED"?"negative":"neutral"; }
function Status({value}:{value:string}) { return <span className={`wd-status ${statusClass(value)}`}>{pretty(value)}</span>; }
function DateTile({date}:{date:string}) {
  const valid=/^\d{4}-\d{2}-\d{2}$/.test(date); const d=valid?new Date(`${date}T12:00:00`):null;
  return d&&!Number.isNaN(d.getTime())?<span className="wd-date-tile"><small>{d.toLocaleDateString("en-IN",{month:"short"})}</small><strong>{d.getDate()}</strong></span>:<span className="wd-date-tile"><CalendarDays size={19}/></span>;
}
function Empty({children}:{children:ReactNode}) { return <div className="wd-empty"><Inbox size={17}/><span>{children}</span></div>; }
function Panel({widget,state,children,extra}:{widget:Widget;state?:MetricState;children:ReactNode;extra?:string}) {
  return <section className="wd-panel"><header className="wd-panel-head"><div><h2>{label(widget)}</h2>{state?.result?.detail&&<p>{state.result.detail}{extra?` · ${extra}`:""}</p>}</div><Link className="wd-link" to={widget.path} aria-label={`View ${label(widget)}`}>View <ChevronRight size={14}/></Link></header>{state?.error?<div className="wd-error" role="alert">{state.error}</div>:!state?.result?<div className="wd-empty">Loading…</div>:children}</section>;
}
function Details({widget:w,state,extra}:{widget:Widget;state?:MetricState;extra?:string}) {
  const m=state?.result; const rows=m?.rows??[]; const items=m?.items??[];
  const chart=["team-attendance","attendance-overview","department-overview"].includes(w.id);
  const total=items.reduce((n,x)=>n+x.value,0);
  const colors=["#7c3aed","#0891b2","#ea580c","#16a34a","#64748b"];
  const color=(name:string,i:number)=>({PRESENT:"#16a34a",LATE:"#d97706",ABSENT:"#dc2626",ON_LEAVE:"#7c3aed"}[name.toUpperCase()]??colors[i%colors.length]);
  let end=0;
  const gradient=items.map((x,i)=>{const start=end;end+=total?x.value/total*100:0;return `${color(x.label,i)} ${start}% ${end}%`;}).join(",");
  let content:ReactNode;
  if(chart){
    content=!items.length||total===0?<Empty>No recorded data yet.</Empty>:w.id==="department-overview"?<div className="wd-bars">{items.map((x,i)=><div key={`${x.label}-${i}`}><div className="wd-between"><span>{x.label}</span><strong>{x.value}</strong></div><div className="wd-track"><div style={{width:`${Math.max(0,Math.min(100,x.value/Math.max(1,...items.map(y=>y.value))*100))}%`,background:color(x.label,i)}}/></div></div>)}</div>:<div className="wd-chart"><div className="wd-donut" role="img" aria-label={`${total} recorded attendance status counts`} style={{background:`conic-gradient(${gradient})`}}><div><strong>{total}</strong><small>Recorded</small></div></div><div className="wd-legend">{items.map((x,i)=><div key={`${x.label}-${i}`}><i style={{background:color(x.label,i)}}/><span>{pretty(x.label)}</span><strong>{x.value}</strong></div>)}</div></div>;
  }else if(!rows.length){ content=<Empty>{w.id==="team-members"?"No active direct reports assigned.":w.id==="team-leave-queue"?"No pending team leave requests.":w.id==="holiday-calendar"?"No upcoming holidays.":"No records yet."}</Empty>;
  }else if(w.id==="my-attendance-history"){
    content=<div className="wd-table-wrap"><table className="wd-table"><thead><tr><th>Date</th><th>In</th><th>Out</th><th>Status</th></tr></thead><tbody>{rows.map((r,i)=>{const [status,times=""]=r.detail.split(" · ");const [checkIn="—",checkOut="—"]=times.split(" – ");return <tr key={`${r.label}-${i}`}><td>{r.label}</td><td>{checkIn}</td><td>{checkOut}</td><td><Status value={status}/></td></tr>;})}</tbody></table></div>;
  }else if(w.id==="my-leave-balances"){
    content=<div className="wd-bars wd-balances">{rows.map((r,i)=>{const match=r.detail.match(/(-?\d+(?:\.\d+)?)\s+days remaining\s*\/\s*(-?\d+(?:\.\d+)?)\s+allocated/i);const remaining=match?Number(match[1]):null;const allocated=match?Number(match[2]):null;return <div key={`${r.label}-${i}`}><div className="wd-between"><span>{r.label}</span>{match&&<strong>{remaining} <small>/ {allocated} days</small></strong>}</div>{match&&allocated!==null&&allocated>0&&remaining!==null?<div className="wd-track"><div style={{width:`${Math.max(0,Math.min(100,remaining/allocated*100))}%`}}/></div>:<small>{r.detail}</small>}</div>;})}</div>;
  }else if(w.id==="holiday-calendar"){
    content=<div className="wd-list">{rows.map((r,i)=><div className="wd-list-row" key={`${r.label}-${i}`}><DateTile date={r.detail}/><div className="wd-list-text"><strong>{r.label}</strong><small>{r.detail}</small></div></div>)}</div>;
  }else if(w.id==="my-leave-history"||w.id==="my-payslip-history"){
    content=<div className="wd-list">{rows.map((r,i)=>{const parts=r.detail.split(" · ");const payslip=w.id==="my-payslip-history";const status=payslip?parts[0]:parts.at(-1)??"";const detail=payslip?parts.slice(1).join(" · "):parts.slice(0,-1).join(" · ");return <div className="wd-list-row" key={`${r.label}-${i}`}><span className="wd-row-icon">{payslip?<Wallet size={16}/>:<CalendarCheck size={16}/>}</span><div className="wd-list-text"><strong>{r.label}</strong>{detail&&<small>{detail}</small>}</div><Status value={status}/></div>;})}</div>;
  }else{
    content=<div className="wd-list">{rows.map((r,i)=><div className="wd-list-row" key={`${r.label}-${i}`}><span className="wd-avatar">{r.label.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</span><div className="wd-list-text"><strong>{r.label}</strong><small>{r.detail}</small></div></div>)}</div>;
  }
  return <Panel widget={w} state={state} extra={extra}>{content}</Panel>;
}
function Summary({widget:w,state}:{widget:Widget;state?:MetricState}) {
  const Icon=iconFor(w.id);const m=state?.result;
  const val=w.id==="payroll"&&m&&Number.isFinite(Number(m.value))?Number(m.value).toLocaleString("en-IN",{style:"currency",currency:"INR"}):m?.value;
  return <div className="wd-stat"><span className="wd-stat-icon"><Icon size={19}/></span><div className="wd-stat-content"><span className="wd-stat-label">{label(w)}</span>{state?.error?<small className="wd-error">{state.error}</small>:<><strong className="wd-stat-value">{w.id==="my-attendance"&&val?<Status value={val}/>:val!==undefined?pretty(val):"…"}</strong>{m?.detail&&<small>{m.detail}</small>}</>}</div><Link className="wd-link" to={w.path} aria-label={`Open ${label(w)}`}><ArrowUpRight size={15}/></Link></div>;
}
function DashboardWorkspace(){
  const {user}=useAuth(); const {navigation,loading:accessLoading,error:accessError}=useWorkspaceAccess();
  const [data,setData]=useState<DashboardLayout|null>(null); const [draft,setDraft]=useState<Placement[]>([]); const [editing,setEditing]=useState(false);
  const [query,setQuery]=useState(""); const [busy,setBusy]=useState(false); const [error,setError]=useState("");const [refresh,setRefresh]=useState(0);
  const [metrics,setMetrics]=useState<Record<string,MetricState>>({});const drag=useRef<string|null>(null);const mutation=useRef<AbortController|null>(null);
  useEffect(()=>()=>mutation.current?.abort(),[]);
  useEffect(()=>{if(!navigation){setData(null);setMetrics({});return;}if(busy)return;const c=new AbortController();setError("");api.get(c.signal).then(d=>{if(!c.signal.aborted){setData(d);setRefresh(v=>v+1);}}).catch(e=>{if(!c.signal.aborted){setData(null);setError(apiErrorMessage(e));}});return ()=>c.abort();},[navigation,busy]);
  const available=(data?.available??[]).filter(w=>navigation?.permissions[w.permission]===true&&navigationAllowed(w.path,navigation));
  const byId=new Map(available.map(w=>[w.id,w]));
  const selected=(editing?draft:data?.layout??[]).filter(p=>byId.has(p.id));
  const metricIds=[...new Set(selected.filter(p=>!shortcutWidgets.has(p.id)).map(p=>p.id))].sort().join("|");
  useEffect(()=>{const c=new AbortController();setMetrics({});for(const id of metricIds.split("|").filter(Boolean)){api.metric(id,c.signal).then(result=>{if(!c.signal.aborted)setMetrics(old=>({...old,[id]:{result}}));}).catch(e=>{if(!c.signal.aborted)setMetrics(old=>({...old,[id]:{error:apiErrorMessage(e)}}));});}return ()=>c.abort();},[metricIds,refresh,navigation]);
  function begin(recommend=false){setDraft(recommend?recommendedLayout(available,navigation?.role):selected.map(p=>({...p})));setQuery("");setEditing(true);}
  function toggle(id:string){setDraft(old=>old.some(p=>p.id===id)?old.filter(p=>p.id!==id):[...old,{id,wide:preferredWide(id)}]);}
  function move(id:string,target:string){if(id===target)return;setDraft(old=>{const next=[...old];const from=next.findIndex(p=>p.id===id),to=next.findIndex(p=>p.id===target);if(from<0||to<0)return old;const [p]=next.splice(from,1);next.splice(to,0,p);return next;});}
  async function persist(reset=false){setBusy(true);setError("");mutation.current?.abort();const c=new AbortController();mutation.current=c;try{const next=reset?await api.reset(c.signal):await api.save(selected,c.signal);if(!c.signal.aborted){setData(next);setEditing(false);setDraft([]);setRefresh(v=>v+1);}}catch(e){if(!c.signal.aborted)setError(apiErrorMessage(e));}finally{if(!c.signal.aborted)setBusy(false);}}
  const summary=selected.filter(p=>!wideWidgets.has(p.id)&&!shortcutWidgets.has(p.id)&&!(p.id==="holidays"&&selected.some(x=>x.id==="holiday-calendar")));
  const details=selected.filter(p=>wideWidgets.has(p.id));const shortcuts=selected.filter(p=>shortcutWidgets.has(p.id));
  const teamIds=new Set(["team-members","team-attendance","team-leave-queue"]);const team=details.filter(p=>teamIds.has(p.id));
  const emptyTeam=team.length>1&&team.every(p=>{const r=metrics[p.id]?.result;return r&&!(r.rows?.length)&&!(r.items?.length);});
  const panels=details.filter(p=>!emptyTeam||!teamIds.has(p.id));
  // Old layouts marked every activity card wide. Balance their presentation without changing the saved layout.
  const legacyWide=!editing&&panels.length>1&&panels.every(p=>p.wide);
  const main=panels.filter(p=>legacyWide?preferredWide(p.id):p.wide);const side=panels.filter(p=>legacyWide?!preferredWide(p.id):!p.wide);
  const recommended=()=>recommendedLayout(available,navigation?.role);
  const firstName=user?.fullName?.trim().split(/\s+/)[0]||"there";
  const renderDetails=(ps:Placement[])=>ps.map(p=><Details key={p.id} widget={byId.get(p.id)!} state={metrics[p.id]} extra={p.id==="holiday-calendar"&&selected.some(x=>x.id==="holidays")?(metrics.holidays?.result?`${metrics.holidays.result.value} upcoming` : metrics.holidays?.error?"Total unavailable":undefined):undefined}/>);
  return <div className="wd-root">
    <div className="wd-heading"><div><span className="wd-kicker">Your workspace</span><h1>Welcome back, {firstName}</h1><p>{new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Kolkata"}).format(new Date())}</p></div><div className="wd-actions"><button className="btn-secondary" type="button" aria-label="Refresh dashboard" onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={16}/></button><button className="btn-secondary" type="button" disabled={!data||!navigation||busy||editing} onClick={()=>begin()}><Settings2 size={16}/> Customize</button></div></div>
    <ErrorAlert message={accessError||error}/>{(accessLoading||(!data&&!error&&navigation))&&<LoadingBlock label="Loading dashboard…"/>}
    {data&&navigation&&<>
      {editing&&<section className="wd-panel wd-editor"><header className="wd-panel-head"><div><h2>Customize your workspace</h2><p>Choose widgets, arrange them, and select a main or side column for activity panels.</p></div><button type="button" aria-label="Cancel customization" disabled={busy} onClick={()=>{setEditing(false);setDraft([]);}}><X size={19}/></button></header>
        <div className="wd-edit-grid"><div><input className="input" placeholder="Search available widgets…" aria-label="Search widgets" value={query} onChange={e=>setQuery(e.target.value)}/><div className="wd-widget-options">{available.filter(w=>label(w).toLowerCase().includes(query.toLowerCase())).map(w=><label key={w.id}><input type="checkbox" checked={draft.some(p=>p.id===w.id)} disabled={busy} onChange={()=>toggle(w.id)}/>{label(w)}</label>)}</div></div><div className="wd-order"><h3>Selected widgets ({selected.length})</h3>{selected.map((p,i)=><div key={p.id} className="wd-order-row" draggable={!busy} onDragStart={e=>{drag.current=p.id;e.dataTransfer.setData("text/plain",p.id);}} onDragOver={e=>{if(!busy)e.preventDefault();}} onDragEnd={()=>{drag.current=null;}} onDrop={e=>{e.preventDefault();if(!busy&&drag.current)move(drag.current,p.id);drag.current=null;}}><GripVertical size={15}/><span>{label(byId.get(p.id)!)}</span>{wideWidgets.has(p.id)&&<button type="button" disabled={busy} onClick={()=>setDraft(old=>old.map(x=>x.id===p.id?{...x,wide:!x.wide}:x))}>{p.wide?"Main":"Side"}</button>}<button type="button" aria-label="Move up" disabled={busy||i===0} onClick={()=>move(p.id,selected[i-1].id)}><ArrowUp size={14}/></button><button type="button" aria-label="Move down" disabled={busy||i===selected.length-1} onClick={()=>move(p.id,selected[i+1].id)}><ArrowDown size={14}/></button></div>)}</div></div>
        <footer className="wd-actions"><button className="btn-secondary" disabled={busy} onClick={()=>setDraft(recommended())}>Recommended layout</button><button className="btn-secondary" disabled={busy} onClick={()=>void persist(true)}>Reset to role default</button><button className="btn-secondary" disabled={busy} onClick={()=>{setEditing(false);setDraft([]);}}>Cancel</button><button className="btn-primary" disabled={busy} onClick={()=>void persist()}>{busy?"Saving…":"Save layout"}</button></footer>
      </section>}
      {selected.length===0?<Empty>No widgets selected. Use Customize to choose your workspace.</Empty>:<>
        {summary.length>0&&<section className="wd-overview" aria-label="Overview">{summary.map(p=><Summary key={p.id} widget={byId.get(p.id)!} state={metrics[p.id]}/>)}</section>}
        {shortcuts.length>0&&<nav className="wd-shortcuts" aria-label="Quick access"><span>Quick access</span>{shortcuts.map(p=>{const w=byId.get(p.id)!;const Icon=iconFor(p.id);return <Link key={p.id} to={w.path}><Icon size={15}/>{label(w)}<ArrowUpRight size={13}/></Link>;})}</nav>}
        {emptyTeam&&<section className="wd-team-empty"><UsersRound size={20}/><div><strong>Team workspace</strong><p>{team.map(p=>({"team-members":"No active direct reports","team-attendance":"No recorded team attendance","team-leave-queue":"No pending team leave requests"}[p.id]??"No records")).join(" · ")}.</p></div><div className="wd-team-links">{team.map(p=><Link key={p.id} to={byId.get(p.id)!.path}>{label(byId.get(p.id)!)} <ChevronRight size={13}/></Link>)}</div></section>}
        {panels.length>0&&<div className={`wd-columns ${!main.length||!side.length?"single":""}`}><div className="wd-lane">{renderDetails(main.length?main:side)}</div>{main.length>0&&side.length>0&&<aside className="wd-lane">{renderDetails(side)}</aside>}</div>}
      </>}
      {!editing&&selected.length>0&&<div className="wd-bottom"><CheckCircle2 size={14}/><span>Showing your authorized workspace.</span><button type="button" onClick={()=>begin(true)}>Try recommended layout</button></div>}
    </>}
  </div>;
}
export default function DashboardPage(){
  const {user,accountScope}=useAuth();const company=useSelectedCompany();const {navigation,loading,error}=useWorkspaceAccess();
  if(accountScope?.platformAdmin&&!company)return <Navigate to="/super-admin" replace/>;
  if(loading&&!navigation)return <LoadingBlock label="Verifying dashboard access…"/>;
  if(!navigation)return <ErrorAlert message={error||"Unable to verify company dashboard access."}/>;
  if(navigation.role==="ADMIN")return <AdminDashboard key={`${user?.id??"none"}:${company?.slug??"own"}`}/>;
  return <DashboardWorkspace key={`${user?.id??"none"}:${company?.slug??"own"}`}/>;
}
