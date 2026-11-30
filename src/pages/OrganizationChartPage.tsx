import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, RefreshCw, Search, UsersRound, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { navigationAllowed, useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { employeeService } from "../services/employeeService";
import { apiErrorMessage } from "../services/api";
import type { Employee } from "../types";

const PAGE_SIZE = 100;
const MAX_EMPLOYEES = 5000;
const nameOf = (e: Employee) => e.fullName || `${e.firstName} ${e.lastName}`.trim();
type Node = { id: number; name: string; code: string; photo?: string | null; department: string; departmentId: number | null; designation: string; jobRole: string; managerId: number | null };
type Forest = { nodes: Map<number, Node>; parent: Map<number, number | null>; children: Map<number, number[]>; roots: number[]; issues: Map<number, string> };
function toNode(e: Employee): Node {
  return { id: e.id, name: nameOf(e), code: e.employeeCode, photo: e.profilePhoto,
    department: e.employment?.departmentName || "Unassigned department", departmentId: e.employment?.departmentId ?? null,
    designation: e.employment?.designationName || "No designation", jobRole: e.employment?.jobRoleName || "",
    managerId: e.employment?.managerId ?? null };
}

// Never manufacture relationships. Separate invalid links into visible roots.
function buildForest(rows: Node[]): Forest {
  const nodes = new Map(rows.map(n => [n.id, n]));
  const parent = new Map<number, number | null>();
  const issues = new Map<number, string>();
  for (const n of nodes.values()) {
    if (n.managerId == null) parent.set(n.id, null);
    else if (n.managerId === n.id) { parent.set(n.id, null); issues.set(n.id, "Self-reporting relationship"); }
    else if (!nodes.has(n.managerId)) { parent.set(n.id, null); issues.set(n.id, "Manager outside this active or authorized view"); }
    else parent.set(n.id, n.managerId);
  }
  const checked = new Set<number>();
  for (const id of nodes.keys()) {
    const path = new Map<number, number>();
    let cursor: number | null = id;
    while (cursor != null && !checked.has(cursor)) {
      if (path.has(cursor)) {
        // Break every edge in the cycle, not just an arbitrary one.
        const cycleStart = path.get(cursor)!;
        for (const [member, index] of path) if (index >= cycleStart) {
          parent.set(member, null); issues.set(member, "Circular reporting relationship");
        }
        break;
      }
      path.set(cursor, path.size);
      cursor = parent.get(cursor) ?? null;
    }
    for (const member of path.keys()) checked.add(member);
  }
  const children = new Map<number, number[]>();
  const roots: number[] = [];
  for (const [id, p] of parent) {
    if (p == null) roots.push(id);
    else { const list = children.get(p) ?? []; list.push(id); children.set(p, list); }
  }
  const compare = (a: number, b: number) => nodes.get(a)!.name.localeCompare(nodes.get(b)!.name) || a - b;
  roots.sort(compare); for (const list of children.values()) list.sort(compare);
  return { nodes, parent, children, roots, issues };
}

export default function OrganizationChartPage() {
  const { user } = useAuth();
  const company = useSelectedCompany();
  const { navigation, loading, error } = useWorkspaceAccess();
  if (loading) return <LoadingBlock label="Checking organization access…" />;
  if (!navigationAllowed("/organization-chart", navigation, ["ADMIN", "HR", "MANAGER"])) {
    return <ErrorAlert message={error || "You do not have permission to view this organization chart."} />;
  }
  return <OrganizationChart key={`${user?.id}:${company?.slug ?? window.location.hostname}:${navigation?.role}`} managerOnly={navigation?.role === "MANAGER"} canOpenProfile={navigation?.permissions["EMPLOYEES.VIEW"] === true && navigation?.role !== "MANAGER"} />;
}

function OrganizationChart({ managerOnly, canOpenProfile }: { managerOnly: boolean; canOpenProfile: boolean }) {
  const [rows, setRows] = useState<Node[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [zoom,setZoom]=useState(1);
  const viewport=useRef<HTMLDivElement>(null);
  const pan=useRef<{x:number;y:number;left:number;top:number}|null>(null);
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setRows([]);
    async function load() {
      try {
        const result = new Map<number, Node>();
        const first = await employeeService.list({status: "ACTIVE", page: 0, size: PAGE_SIZE});
        if (!active) return;
        if (first.totalElements > MAX_EMPLOYEES) throw new Error(`The authorized chart contains more than ${MAX_EMPLOYEES} active employees. A server-side hierarchy API is required for this company size.`);
        const add = (items: Employee[]) => { for (const e of items) if (!e.archived && e.employmentStatus.toUpperCase() === "ACTIVE") result.set(e.id, toNode(e)); };
        add(first.content);
        for (let page = 1; page < first.totalPages; page++) {
          if (!active) return;
          const next = await employeeService.list({status: "ACTIVE", page, size: PAGE_SIZE});
          if (!active) return;
          if (next.totalElements !== first.totalElements || next.totalPages !== first.totalPages) throw new Error("Employee directory changed while loading. Refresh the chart.");
          add(next.content);
        }
        if (result.size !== first.totalElements) throw new Error("Employee directory changed while loading or returned inconsistent records. Refresh the chart.");
        if (active) { setRows([...result.values()]); setCollapsed(new Set()); setDepartment("ALL"); }
      } catch (e) { if (active) setError(e instanceof Error && !('response' in e) ? e.message : apiErrorMessage(e)); }
      finally { if (active) setLoading(false); }
    }
    void load(); return () => { active = false; };
  }, [refresh]);
  const forest = useMemo(() => buildForest(rows), [rows]);
  const departments = useMemo(() => [...new Map(rows.map(n => [String(n.departmentId ?? "NONE"), n.department])).entries()].sort((a,b) => a[1].localeCompare(b[1])), [rows]);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matching = new Set(rows.filter(n => (department === "ALL" || department === String(n.departmentId ?? "NONE")) && (!term || [n.name,n.code,n.designation,n.jobRole,n.department].some(v => v.toLowerCase().includes(term)))).map(n => n.id));
    const visible = new Set(matching);
    for (const id of matching) {
      let p = forest.parent.get(id);
      while (p != null && !visible.has(p)) { visible.add(p); p = forest.parent.get(p); }
    }
    return { matching, visible };
  }, [rows, forest, query, department]);
  const filtering = Boolean(query.trim()) || department !== "ALL";
  const display = useMemo(() => {
    const output: { id: number; depth: number }[] = [];
    const stack = forest.roots.slice().reverse().map(id => ({id, depth:0}));
    while (stack.length) {
      const item = stack.pop()!;
      if (!filtered.visible.has(item.id)) continue;
      output.push(item);
      if (!filtering && collapsed.has(item.id)) continue;
      const kids = forest.children.get(item.id) ?? [];
      for (let i = kids.length - 1; i >= 0; i--) stack.push({id:kids[i],depth:item.depth+1});
    }
    return output;
  }, [forest, filtered, filtering, collapsed]);
  const tree=useMemo(()=>{
    const visibleIds=new Set(display.map(x=>x.id));
    const widths=new Map<number,number>();
    const positions=new Map<number,{x:number;y:number}>();
    const gap=24, cardWidth=216, levelHeight=176;
    for(let i=display.length-1;i>=0;i--){const id=display[i].id;const kids=(forest.children.get(id)??[]).filter(k=>visibleIds.has(k));widths.set(id,Math.max(cardWidth,kids.reduce((sum,k)=>sum+(widths.get(k)??cardWidth),0)+Math.max(0,kids.length-1)*gap));}
    let rootX=24,maxDepth=0;
    const stack:{id:number;left:number;depth:number}[]=[];
    for(const id of forest.roots.filter(k=>visibleIds.has(k))){stack.push({id,left:rootX,depth:0});rootX+=(widths.get(id)??cardWidth)+gap;}
    while(stack.length){const {id,left,depth}=stack.pop()!;const width=widths.get(id)??cardWidth;positions.set(id,{x:left+(width-cardWidth)/2,y:24+depth*levelHeight});maxDepth=Math.max(maxDepth,depth);const kids=(forest.children.get(id)??[]).filter(k=>visibleIds.has(k));let childX=left+(width-kids.reduce((sum,k)=>sum+(widths.get(k)??cardWidth),0)-Math.max(0,kids.length-1)*gap)/2;for(const child of kids){stack.push({id:child,left:childX,depth:depth+1});childX+=(widths.get(child)??cardWidth)+gap;}}
    return {positions,width:Math.max(264,rootX),height:Math.max(180,(maxDepth+1)*levelHeight+24),cardWidth};
  },[display,forest]);
  const fit=()=>{if(viewport.current){setZoom(Math.max(0.1,Math.min(1,(viewport.current.clientWidth-24)/tree.width,(viewport.current.clientHeight-24)/tree.height)));viewport.current.scrollTo(0,0);}};
  return <>
    <PageHeader title="Organization Chart" description={managerOnly ? "Your authorized direct reports. Company-wide hierarchy is not available in this view." : "Explore active employees and their actual reporting relationships."} actions={<button type="button" className="btn-secondary" disabled={loading} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={16}/> Refresh</button>} />
    <ErrorAlert message={error}/>
    {loading ? <LoadingBlock label="Loading reporting relationships…"/> : !error && <>
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Active employees",rows.length],["Departments",departments.filter(([id])=>id!=="NONE").length],["Visible managers",forest.children.size],["Reporting roots",forest.roots.length]].map(([label,value])=><div className="card px-4 py-2" key={label}><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-semibold">{value}</p></div>)}
      </div>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-700">
          <div className="relative min-w-[180px] flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className="input input-with-icon" aria-label="Search organization" placeholder="Search name, code, designation or job role" value={query} onChange={e=>setQuery(e.target.value)}/></div>
          <select className="input w-auto" aria-label="Filter department" value={department} onChange={e=>setDepartment(e.target.value)}><option value="ALL">All departments</option>{departments.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
          <button type="button" className="btn-secondary" disabled={filtering} onClick={()=>setCollapsed(new Set())}>Expand all</button>
          <button type="button" className="btn-secondary" disabled={filtering} onClick={()=>setCollapsed(new Set(forest.children.keys()))}>Collapse all</button>
        </div>
        <div className="flex flex-wrap gap-3 border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-slate-700"><span>{filtered.matching.size} matching employees · {display.length} displayed</span>{filtering && <span>Reporting ancestors are retained for context.</span>}{forest.issues.size>0 && <span>{forest.issues.size} unavailable or invalid manager links (see chart).</span>}</div>
        <div className="flex items-center justify-end gap-2 border-b p-2 dark:border-slate-700"><button className="icon-button" type="button" aria-label="Zoom out" onClick={()=>setZoom(z=>Math.max(.1,z-.1))}><ZoomOut size={16}/></button><span className="text-xs tabular-nums">{Math.round(zoom*100)}%</span><button className="icon-button" type="button" aria-label="Zoom in" onClick={()=>setZoom(z=>Math.min(1.8,z+.1))}><ZoomIn size={16}/></button><button className="btn-secondary" type="button" onClick={fit}><Maximize2 size={15}/> Fit</button><button className="btn-secondary" type="button" onClick={()=>setZoom(1)}>Reset</button></div>
        {display.length===0 ? <EmptyState title="No matching employees" description="Try a different search or department."/> : <div ref={viewport} className="h-[65vh] min-h-[360px] overflow-auto bg-slate-50 dark:bg-slate-950" onPointerDown={e=>{if((e.target as HTMLElement).closest?.("button,a,[data-node]"))return;pan.current={x:e.clientX,y:e.clientY,left:e.currentTarget.scrollLeft,top:e.currentTarget.scrollTop};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(pan.current){e.currentTarget.scrollLeft=pan.current.left+pan.current.x-e.clientX;e.currentTarget.scrollTop=pan.current.top+pan.current.y-e.clientY;}}} onPointerUp={()=>{pan.current=null;}} onPointerCancel={()=>{pan.current=null;}}>
          <div className="mx-auto relative overflow-hidden" style={{width:tree.width*zoom,height:tree.height*zoom}}><div className="absolute left-0 top-0 origin-top-left" style={{width:tree.width,height:tree.height,transform:`scale(${zoom})`}}>
            <svg className="pointer-events-none absolute inset-0 text-slate-400" width={tree.width} height={tree.height} aria-hidden="true">{display.map(({id})=>{const p=forest.parent.get(id),a=p==null?undefined:tree.positions.get(p),b=tree.positions.get(id);if(!a||!b)return null;const x=a.x+108,y=a.y+138,x2=b.x+108,y2=b.y;return <path key={id} d={`M${x} ${y} V${(y+y2)/2} H${x2} V${y2}`} fill="none" stroke="currentColor" strokeWidth="1.5"/>;})}</svg>
            {display.map(({id})=>{const n=forest.nodes.get(id)!,pos=tree.positions.get(id)!,kids=forest.children.get(id)??[],expanded=filtering||!collapsed.has(id);return <article data-node key={id} className={`absolute flex flex-col items-center justify-center rounded-xl border border-violet-200 bg-white px-2 py-2 text-center shadow-sm dark:border-violet-700 dark:bg-slate-900 ${filtered.matching.has(id)?"":"opacity-70"}`} style={{left:pos.x,top:pos.y,width:tree.cardWidth,height:138}}><Avatar name={n.name} src={n.photo} size="sm"/>{canOpenProfile?<Link to={`/employees/${id}`} title={n.name} className="mt-1 max-w-full truncate text-sm font-semibold text-violet-700 dark:text-violet-300">{n.name}</Link>:<span title={n.name} className="mt-1 max-w-full truncate text-sm font-semibold">{n.name}</span>}<p title={n.designation} className="max-w-full truncate text-xs">{n.designation}</p><p title={`${n.code} · ${n.department}`} className="max-w-full truncate text-xs text-slate-500">{n.code} · {n.department}</p>{n.jobRole&&<p title={n.jobRole} className="max-w-full truncate text-xs text-slate-500">{n.jobRole}</p>}{forest.issues.has(id)&&<span title={forest.issues.get(id)} className="text-[10px] text-amber-600">Manager link unavailable</span>}{kids.length>0&&<button type="button" className="mt-1 flex items-center gap-1 rounded bg-violet-50 px-2 text-xs text-violet-700 dark:bg-slate-800 dark:text-violet-300" aria-expanded={expanded} disabled={filtering} onClick={()=>setCollapsed(old=>{const next=new Set(old);if(next.has(id))next.delete(id);else next.add(id);return next;})}>{expanded?<ChevronDown size={13}/>:<ChevronRight size={13}/>}<UsersRound size={12}/>{kids.length} reports</button>}</article>;})}
          </div></div>
        </div>}
      </section>
    </>}
  </>;
}
