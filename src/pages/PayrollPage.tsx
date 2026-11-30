import { BadgeCheck, Download, Eye, Plus, RefreshCcw } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { getSelectedCompanySlug, useSelectedCompany } from "../context/SelectedCompany";
import { apiErrorMessage } from "../services/api";
import { payrollService } from "../services/payrollService";
import { departmentService } from "../services/departmentService";
import { employeeService } from "../services/employeeService";
import type { Department, Employee, PayrollCalculationScope, PayrollRecord, PayrollRun, PayrollScopePreview } from "../types";
import { money } from "../utils/format";

const monthValue = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; };
const validMonth = (v: string | null): v is string => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const statusOf = (r: PayrollRecord) => r.workflowStatus === "CALCULATED" ? "DRAFT" : r.workflowStatus;
const statuses = ["DRAFT","REVIEW","CONFIRMED","APPROVED","PAID","LOCKED"];
const statusLabel = (s: string) => ({DRAFT:"Draft",REVIEW:"Under Review",CONFIRMED:"Confirmed",APPROVED:"Approved",PAID:"Paid",LOCKED:"Locked"}[s] || s);
const department = (r: PayrollRecord) => r.departmentName?.trim() || "Unassigned";
const download = (r: PayrollRecord) => payrollService.downloadPayslipPdf(r.id, `payslip-${r.employeeCode}-${r.payMonth.slice(0,7)}.pdf`);
const sum = (rows: PayrollRecord[], field: "grossSalary" | "totalDeductions" | "netSalary") => rows.reduce((n,r)=>n+Number(r[field] || 0),0);
type Action = "review"|"confirm"|"approve"|"pay"|"lock"|"recalculate"|"email"|"download"|"delete";
const labels: Record<Action,string> = {review:"Move to Review",confirm:"Confirm",approve:"Approve",pay:"Mark as Paid",lock:"Lock",recalculate:"Recalculate",email:"Email Payslips",download:"Download PDFs",delete:"Delete Drafts"};
function eligible(r: PayrollRecord, action: Action, admin: boolean) {
  const s = statusOf(r);
  switch(action){
    case "review": return s === "DRAFT" && !r.needsRecalculation;
    case "confirm": return ["DRAFT","REVIEW"].includes(s) && !r.needsRecalculation;
    case "approve": return admin && s === "CONFIRMED" && !r.needsRecalculation;
    case "pay": return admin && s === "APPROVED" && !r.needsRecalculation && r.paymentStatus !== "PAID";
    case "lock": return admin && s === "PAID";
    case "recalculate": return ["DRAFT","REVIEW"].includes(s);
    case "email": return ["APPROVED","PAID","LOCKED"].includes(s) && Boolean(r.officialEmail || r.personalEmail);
    case "download": return true;
    case "delete": return s === "DRAFT";
  }
}
function Modal({title,children,onClose,busy=false}:{title:string;children:React.ReactNode;onClose:()=>void;busy?:boolean}) {
  return <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label={title}><div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button className="btn-secondary" disabled={busy} onClick={onClose}>Close</button></div>{children}</div></div>;
}
function GenerateDialog({initialMonth,onClose,onGenerated}:{initialMonth:string;onClose:()=>void;onGenerated:(month:string,runId:number)=>void}) {
  const [month,setMonth]=useState(initialMonth);
  const [scope,setScope]=useState<PayrollCalculationScope>("ALL");
  const [departmentIds,setDepartmentIds]=useState<number[]>([]);
  const [employeeIds,setEmployeeIds]=useState<number[]>([]);
  const [departments,setDepartments]=useState<Department[]>([]);
  const [employees,setEmployees]=useState<Employee[]>([]);
  const [search,setSearch]=useState("");
  const [previewState,setPreviewState]=useState<{key:string;data:PayrollScopePreview}|null>(null);
  const [result,setResult]=useState<{runId:number;generated:number;skipped:number;messages:string[]}|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  useEffect(()=>{let active=true;if(scope==="DEPARTMENTS") departmentService.list().then(d=>{if(active)setDepartments(d.filter(r=>r.status!=="INACTIVE"));}).catch(e=>{if(active)setError(apiErrorMessage(e));});return()=>{active=false;};},[scope]);
  useEffect(()=>{let active=true;if(scope!=="EMPLOYEES")return;setLoading(true);const timer=setTimeout(()=>employeeService.list({search:search.trim()||undefined,status:"ACTIVE",page:0,size:100}).then(p=>{if(active)setEmployees(p.content);}).catch(e=>{if(active)setError(apiErrorMessage(e));}).finally(()=>{if(active)setLoading(false);}),250);return()=>{active=false;clearTimeout(timer);};},[search,scope]);
  const valid=validMonth(month)&&(scope==="ALL"||(scope==="DEPARTMENTS"?departmentIds.length>0:employeeIds.length>0));
  const request=useMemo(()=>({payMonth:month,scope,departmentIds:scope==="DEPARTMENTS"?departmentIds:[],employeeIds:scope==="EMPLOYEES"?employeeIds:[],excludedEmployeeIds:[]}),[month,scope,departmentIds,employeeIds]);
  const requestKey=JSON.stringify(request);
  const preview=previewState?.key===requestKey?previewState.data:null;
  useEffect(()=>{let active=true;setPreviewState(null);if(!valid)return;const timer=setTimeout(()=>payrollService.previewScope(request).then(p=>{if(active)setPreviewState({key:requestKey,data:p});}).catch(e=>{if(active)setError(apiErrorMessage(e));}),300);return()=>{active=false;clearTimeout(timer);};},[request,requestKey,valid]);
  const generate=async()=>{if(!valid||!preview||busy)return;setBusy(true);setError("");const companyAtStart=getSelectedCompanySlug();try{const r=await payrollService.calculate({...request,calculationMode:"REMAINING"});if(getSelectedCompanySlug()!==companyAtStart)return;setResult({runId:r.run.id,generated:r.calculatedEmployees,skipped:r.skippedEmployees,messages:r.messages??[]});}catch(e){setError(apiErrorMessage(e));}finally{setBusy(false);}};
  return <Modal title={result?"Generation result":"Generate Payslips"} busy={busy} onClose={()=>result?onGenerated(month,result.runId):onClose()}><ErrorAlert message={error}/>{result?<><div className="grid grid-cols-2 gap-2"><Detail label="Generated" value={String(result.generated)}/><Detail label="Skipped / not generated" value={String(result.skipped)}/></div><p className="my-3 text-sm text-slate-500">Before generation: {preview?.alreadyCalculatedEmployees??0} already existed; {preview?.blockedEmployees??0} blocked (these counts may overlap).</p><div className="max-h-52 overflow-y-auto text-sm">{result.messages.map((m,i)=><p key={i}>{m}</p>)}{preview?.issues.filter(i=>i.severity==="BLOCKER").map((i,n)=><p key={`issue-${n}`}>{i.employeeName} ({i.employeeCode}): {i.message}</p>)}</div><button className="btn-primary mt-4" onClick={()=>onGenerated(month,result.runId)}>View Payslips</button></>:<><fieldset disabled={busy} className="space-y-4"><div className="grid grid-cols-2 gap-3"><label>Month<select className="input" value={month.split("-")[1]||"01"} onChange={e=>setMonth(`${month.split("-")[0]}-${e.target.value}`)}>{Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0")).map((m,i)=><option key={m} value={m}>{new Date(2000,i,1).toLocaleString("en",{month:"long"})}</option>)}</select></label><label>Year<input className="input" type="number" min={1900} max={9999} value={month.split("-")[0]} onChange={e=>setMonth(`${e.target.value}-${month.split("-")[1]||"01"}`)}/></label></div><div><p className="label">Generate For</p>{([ ["ALL","All Employees"],["DEPARTMENTS","Selected Departments"],["EMPLOYEES","Selected Employees"] ] as const).map(([v,l])=><label className="flex gap-2 py-1" key={v}><input type="radio" checked={scope===v} onChange={()=>{setScope(v);setError("");}}/>{l}</label>)}</div>{scope==="DEPARTMENTS"&&<div className="max-h-44 overflow-y-auto border rounded-lg p-2">{departments.map(d=><label className="flex gap-2 py-1" key={d.id}><input type="checkbox" checked={departmentIds.includes(d.id)} onChange={e=>setDepartmentIds(old=>e.target.checked?[...old,d.id]:old.filter(id=>id!==d.id))}/>{d.departmentName}</label>)}</div>}{scope==="EMPLOYEES"&&<><input className="input" placeholder="Search employees" value={search} onChange={e=>setSearch(e.target.value)}/><p className="text-xs text-slate-500">{employeeIds.length} selected · Search to find more employees</p><div className="max-h-44 overflow-y-auto border rounded-lg p-2">{loading?"Loading…":employees.map(e=><label className="flex gap-2 py-1" key={e.id}><input type="checkbox" checked={employeeIds.includes(e.id)} onChange={ev=>setEmployeeIds(old=>ev.target.checked?[...old,e.id]:old.filter(id=>id!==e.id))}/>{e.firstName} {e.lastName} · {e.employeeCode}</label>)}</div></>}<p className="text-sm text-slate-500">{preview?`${preview.matchedEmployees} matched · ${preview.employees.filter(e=>e.ready&&!e.alreadyCalculated).length} ready to generate · ${preview.alreadyCalculatedEmployees} existing` : valid?"Checking eligible employees…":"Select a valid payroll period and scope."}</p></fieldset><div className="mt-4 flex justify-end gap-2"><button className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!valid||!preview||busy||!preview.employees.some(e=>e.ready&&!e.alreadyCalculated)} onClick={()=>void generate()}>{busy?"Generating…":"Generate"}</button></div></>}</Modal>;
}

export default function PayrollPage(){
  const {user}=useAuth();const company=useSelectedCompany();
  return <PayslipsWorkspace key={`${user?.id??"anonymous"}:${company?.slug??"default"}`} />;
}
function PayslipsWorkspace(){
  const {user}=useAuth();const [params,setParams]=useSearchParams();
  const {navigation}=useWorkspaceAccess();
  const role=navigation?.role;
  const canManage=navigation?.permissions["PAYROLL_WORKSPACE.VIEW"]===true;
  const has=(code:string)=>navigation?.permissions[code]===true;
  const legacyOperator=(role==="ADMIN"||role==="HR")&&has("PAYROLL.VIEW"),admin=role==="ADMIN";
  const canGenerate=canManage&&legacyOperator&&has("PAYROLL.CREATE");
  const actionAllowed=(action:Action)=>{
    if(!canManage||!legacyOperator)return false;
    if(action==="download")return has("PAYROLL.VIEW");
    if(action==="recalculate")return has("PAYROLL.CREATE")&&has("PAYROLL.EDIT");
    if(action==="approve"||action==="pay"||action==="lock")return admin&&has("PAYROLL.APPROVE");
    if(action==="delete")return has("PAYROLL.DELETE");
    return has("PAYROLL.EDIT");
  };
  const month=validMonth(params.get("month"))?params.get("month")!:monthValue();
  const runParam=params.get("runId"),status=params.get("status")||"",dept=params.get("department")||"",employee=params.get("employeeId")||"",payment=params.get("payment")||"",designation=params.get("designation")||"",location=params.get("location")||"";
  const [runs,setRuns]=useState<PayrollRun[]>([]),[records,setRecords]=useState<PayrollRecord[]>([]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [search,setSearch]=useState(""),[group,setGroup]=useState("None"),[collapsed,setCollapsed]=useState<string[]>([]),[page,setPage]=useState(0),[ids,setIds]=useState<number[]>([]);
  const [showFilters,setShowFilters]=useState(false),[generate,setGenerate]=useState(false),[view,setView]=useState<PayrollRecord|null>(null);
  const [pending,setPending]=useState<{action:Action;rows:PayrollRecord[]}|null>(null),[reference,setReference]=useState(""),[remarks,setRemarks]=useState(""),[actualAmounts,setActualAmounts]=useState<Record<number,string>>({}),[date,setDate]=useState(()=>{const d=new Date();return `${monthValue()}-${String(d.getDate()).padStart(2,"0")}`;}),[mode,setMode]=useState("BANK_TRANSFER"),[verified,setVerified]=useState(false),[workEmail,setWorkEmail]=useState(true),[personalEmail,setPersonalEmail]=useState(false);
  const requestRef=useRef(0),busyRef=useRef(false);
  const setFilter=(key:string,value:string)=>{setIds([]);setPage(0);const p=new URLSearchParams(params);if(value)p.set(key,value);else p.delete(key);if(key==="month")p.delete("runId");setParams(p);};
  const load=async()=>{const token=++requestRef.current;setLoading(true);setError("");setIds([]);setRecords([]);setView(null);try{if(!canManage){const r=await payrollService.mine();if(token===requestRef.current)setRecords(r);return;}const r=await payrollService.runs();if(token!==requestRef.current)return;setRuns(r);const match=r.filter(x=>x.payMonth.slice(0,7)===month&&(!runParam||String(x.id)===runParam));const result=await Promise.all(match.map(x=>payrollService.records(x.id)));if(token===requestRef.current)setRecords(result.flat());}catch(e){if(token===requestRef.current)setError(apiErrorMessage(e));}finally{if(token===requestRef.current)setLoading(false);}};
  useEffect(()=>{void load();return()=>{requestRef.current++;};},[canManage,legacyOperator,month,runParam,user?.id]);
  useEffect(()=>{setIds([]);setPage(0);setCollapsed([]);},[search,status,dept,employee,payment,designation,location,group]);
  const filtered=useMemo(()=>records.filter(r=>(!status||(statuses.includes(status)?statusOf(r)===status:status==="OTHER"&&!statuses.includes(statusOf(r))))&&(!dept||department(r)===dept)&&(!employee||String(r.employeeId)===employee)&&(!payment||(payment==="paid"?r.paymentStatus==="PAID":r.paymentStatus!=="PAID"))&&(!designation||r.designationName===designation)&&(!location||r.workLocation===location)&&`${r.employeeName} ${r.employeeCode} ${department(r)}`.toLowerCase().includes(search.trim().toLowerCase())),[records,status,dept,employee,payment,designation,location,search]);
  const chosen=filtered.filter(r=>ids.includes(r.id));
  const groupKey=(r:PayrollRecord)=>group==="Department"?department(r):group==="Employee"?`${r.employeeName} (${r.employeeCode})`:group==="Designation"?r.designationName||"Unassigned":group==="Status"?statusOf(r):group==="Work Location"?r.workLocation||"Unassigned":group==="Month"?r.payMonth.slice(0,7):"All";
  const sorted=[...filtered].sort((a,b)=>groupKey(a).localeCompare(groupKey(b))||a.employeeName.localeCompare(b.employeeName));
  const pageSize=20,maxPage=Math.max(0,Math.ceil(sorted.length/pageSize)-1),currentPage=Math.min(page,maxPage),visible=sorted.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  const groups=Array.from(new Set(visible.map(groupKey)));
  const toggle=(rows:PayrollRecord[],checked:boolean)=>setIds(old=>checked?[...new Set([...old,...rows.map(r=>r.id)])]:old.filter(id=>!rows.some(r=>r.id===id)));
  const available=(rows:PayrollRecord[])=>(Object.keys(labels) as Action[]).filter(a=>actionAllowed(a)&&rows.some(r=>eligible(r,a,admin)));
  const openAction=(action:Action,rows:PayrollRecord[])=>{if(busy||!rows.length||!actionAllowed(action))return;setReference("");setRemarks("");setActualAmounts({});setVerified(false);setWorkEmail(true);setPersonalEmail(false);setPending({action,rows:[...rows]});};
  const execute=async()=>{if(!pending||busyRef.current)return;const {action,rows}=pending;if(!actionAllowed(action))return;const companyAtStart=getSelectedCompanySlug();const valid=rows.filter(r=>eligible(r,action,admin));if(!valid.length||action==="pay"&&(!reference.trim()||!verified||!date||valid.some(r=>!actualAmounts[r.id]?.trim()||!Number.isFinite(Number(actualAmounts[r.id]))||Number(actualAmounts[r.id])!==Number(r.netSalary)))||action==="email"&&!workEmail&&!personalEmail)return;busyRef.current=true;setBusy(true);setError("");setMessage("");let success=0,skipped=rows.length-valid.length;const failures:string[]=[];for(const r of valid){if(getSelectedCompanySlug()!==companyAtStart){failures.push(`${r.employeeCode}: Company changed; action not performed`);continue;}try{switch(action){case "review":await payrollService.review(r.id);break;case "confirm":await payrollService.confirm(r.id);break;case "approve":await payrollService.approve(r.id);break;case "pay":await payrollService.markPaid(r.id,reference.trim(),date,mode,verified,Number(actualAmounts[r.id]),remarks.trim());break;case "lock":await payrollService.lock(r.id);break;case "delete":await payrollService.removeDraft(r.id);break;case "download":await download(r);break;case "recalculate":{const result=await payrollService.calculate({payMonth:r.payMonth,scope:"EMPLOYEES",employeeIds:[r.employeeId],calculationMode:"FORCE_SELECTED"});if(!result.calculatedEmployees){skipped++;continue;}break;}case "email":{const w=workEmail&&!!r.officialEmail,p=personalEmail&&!!r.personalEmail;if(!w&&!p){skipped++;continue;}const result=await payrollService.emailPayslip(r.id,w,p);if(!(w&&result.workEmailStatus==="SENT")&&!(p&&result.personalEmailStatus==="SENT")){failures.push(`${r.employeeCode}: ${result.message||"Email not sent"}`);continue;}break;}}success++;}catch(e){failures.push(`${r.employeeCode}: ${apiErrorMessage(e)}`);}}setPending(null);setMessage(`${labels[action]}: ${success} succeeded, ${skipped} skipped, ${failures.length} failed.${failures.length?" "+failures.join(" | "):""}`);if(action!=="download"&&getSelectedCompanySlug()===companyAtStart)await load();setBusy(false);busyRef.current=false;};
  if(!canManage)return <div><PageHeader title="My Payslips" description="View and download your monthly payslips."/><ErrorAlert message={error}/>{loading?<LoadingBlock label="Loading payslips…"/>:records.length?<div className="grid gap-4 lg:grid-cols-2">{records.map(r=><EmployeePayslipCard key={r.id} record={r} onDownload={()=>download(r).catch(e=>setError(apiErrorMessage(e)))}/>)}</div>:<EmptyState title="No payslips yet"/>}</div>;
  const options=(values:(string|null|undefined)[])=>[...new Set(values.filter((x):x is string=>!!x))].sort();
  const selectFilter=(label:string,key:string,value:string,values:string[]) => <label className="text-sm">{label}<select className="input" value={value} onChange={e=>setFilter(key,e.target.value)}><option value="">All</option>{options([...values,value]).map(x=><option key={x} value={x}>{key==="status"?statusLabel(x):x}</option>)}</select></label>;
  const pendingEligible=pending&&actionAllowed(pending.action)?pending.rows.filter(r=>eligible(r,pending.action,admin)):[];
  return <div><PageHeader title="Payslips" description={legacyOperator?"Manage monthly payroll records":"View authorized company payroll records · read only"} actions={<div className="flex gap-2"><Link className="btn-secondary" to="/payroll-dashboard">Dashboard</Link>{canGenerate&&<button className="btn-primary" disabled={busy||loading} onClick={()=>setGenerate(true)}><Plus size={16}/>Generate Payslips</button>}</div>}/><ErrorAlert message={error}/>{message&&<div role="status" className="card mb-3 p-3 text-sm break-words">{message}</div>}
  <fieldset disabled={busy||loading}><div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-6">{statuses.map(s=><button key={s} className={`card p-3 text-left ${status===s?"ring-2 ring-violet-500":""}`} onClick={()=>setFilter("status",status===s?"":s)}><p className="text-xs text-slate-500">{statusLabel(s)}</p><b className="text-lg">{records.filter(r=>statusOf(r)===s).length}</b></button>)}</div>
  <section className="card p-3"><div className="mb-3 flex flex-wrap items-end gap-2"><label className="text-xs">Payroll month<input className="input" type="month" value={month} onChange={e=>{if(validMonth(e.target.value))setFilter("month",e.target.value);}}/></label><input className="input max-w-64" placeholder="Search name or employee code" value={search} onChange={e=>setSearch(e.target.value)}/><button className="btn-secondary" onClick={()=>setShowFilters(v=>!v)}>Filter</button><label className="text-xs">Group By<select className="input" value={group} onChange={e=>setGroup(e.target.value)}>{["None","Department","Employee","Designation","Status","Month","Work Location"].map(g=><option key={g}>{g}</option>)}</select></label><select aria-label="Bulk actions" className="input max-w-48" value="" disabled={!available(chosen).length} onChange={e=>{if(e.target.value)openAction(e.target.value as Action,chosen);}}><option value="">Actions</option>{available(chosen).map(a=><option value={a} key={a}>{labels[a]}</option>)}</select><button className="btn-secondary" onClick={()=>void load()}><RefreshCcw size={15}/>Refresh</button></div>
  {showFilters&&<div className="mb-3 grid gap-3 rounded-lg border p-3 sm:grid-cols-3">{selectFilter("Department","department",dept,records.map(department))}{selectFilter("Status","status",status,statuses)}{selectFilter("Designation","designation",designation,options(records.map(r=>r.designationName)))}{selectFilter("Work location","location",location,options(records.map(r=>r.workLocation)))}{selectFilter("Payment","payment",payment,["paid","pending"])}<label className="text-sm">Employee<select className="input" value={employee} onChange={e=>setFilter("employeeId",e.target.value)}><option value="">All</option>{[...new Map(records.map(r=>[r.employeeId,r])).values()].map(r=><option key={r.employeeId} value={r.employeeId}>{r.employeeName} ({r.employeeCode})</option>)}</select></label></div>}
  {(status||dept||employee||payment||designation||location||runParam)&&<div className="mb-3 flex flex-wrap items-center gap-2 text-xs"><span>Filters: {[status&&statusLabel(status),dept,employee&&`Employee ${employee}`,payment,designation,location,runParam&&`Run ${runParam}`].filter(Boolean).join(" · ")}</span><button className="btn-secondary" onClick={()=>{setIds([]);setParams({month});}}>Clear filters</button></div>}
  <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><b>{chosen.length} selected</b><span className="text-slate-500">of {filtered.length} matching · Net {money(sum(chosen,"netSalary"))}</span><button className="btn-secondary" disabled={!filtered.length} onClick={()=>toggle(filtered,true)}>Select All Matching</button><button className="btn-secondary" onClick={()=>setIds([])}>Clear selection</button></div>
  {loading?<LoadingBlock label="Loading payslips…"/>:!filtered.length?<EmptyState title={runs.some(r=>r.payMonth.slice(0,7)===month)?"No matching payslips":"No payslips for this month"}/>:<div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-sm"><thead className="table-head"><tr><th className="p-2"><input aria-label="Select current page" type="checkbox" checked={visible.length>0&&visible.every(r=>ids.includes(r.id))} onChange={e=>toggle(visible,e.target.checked)}/></th>{["Employee","Department / Designation","Month","Gross","Deductions","Net Pay","Status","Actions"].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{groups.map(g=>{const all=sorted.filter(r=>groupKey(r)===g),shown=visible.filter(r=>groupKey(r)===g);return <Fragment key={g}>{group!=="None"&&<tr className="bg-slate-50 dark:bg-slate-800"><td className="p-2"><input type="checkbox" aria-label={`Select ${g}`} checked={all.every(r=>ids.includes(r.id))} onChange={e=>toggle(all,e.target.checked)}/></td><td colSpan={8} className="p-2"><button className="font-bold" onClick={()=>setCollapsed(old=>old.includes(g)?old.filter(x=>x!==g):[...old,g])}>{collapsed.includes(g)?"▸":"▾"} {g} · {all.length}</button><span className="ml-3 text-xs">Gross {money(sum(all,"grossSalary"))} · Deductions {money(sum(all,"totalDeductions"))} · Net {money(sum(all,"netSalary"))}</span></td></tr>}{!collapsed.includes(g)&&shown.map(r=><tr className="table-row" key={r.id}><td className="p-2"><input type="checkbox" aria-label={`Select ${r.employeeCode}`} checked={ids.includes(r.id)} onChange={e=>toggle([r],e.target.checked)}/></td><td className="p-2"><b>{r.employeeName}</b><p className="text-xs text-slate-500">{r.employeeCode}</p></td><td className="p-2">{department(r)}<p className="text-xs text-slate-500">{r.designationName||"—"}</p></td><td className="p-2">{r.payMonth.slice(0,7)}</td><td className="p-2">{money(r.grossSalary)}</td><td className="p-2">{money(r.totalDeductions)}</td><td className="p-2 font-bold">{money(r.netSalary)}</td><td className="p-2"><StatusBadge status={statusOf(r)}/>{r.needsRecalculation&&<p className="text-xs text-amber-600">Needs recalculation</p>}</td><td className="p-2"><div className="flex gap-1"><button className="icon-button" title="View payslip" onClick={()=>setView(r)}><Eye size={16}/></button><select className="input max-w-40" aria-label={`Actions for ${r.employeeCode}`} disabled={!available([r]).length} value="" onChange={e=>{if(e.target.value)openAction(e.target.value as Action,[r]);}}><option value="">Actions</option>{available([r]).map(a=><option key={a} value={a}>{labels[a]}</option>)}</select></div></td></tr>)}</Fragment>;})}</tbody></table></div>}
  <div className="mt-3 flex justify-between items-center text-sm"><span>{filtered.length} records · Net {money(sum(filtered,"netSalary"))}</span><div className="flex items-center gap-2"><button className="btn-secondary" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous</button>{currentPage+1} / {maxPage+1}<button className="btn-secondary" disabled={currentPage>=maxPage} onClick={()=>setPage(currentPage+1)}>Next</button></div></div></section></fieldset>
  {generate&&canGenerate&&<GenerateDialog initialMonth={month} onClose={()=>setGenerate(false)} onGenerated={(m,id)=>{setGenerate(false);setParams({month:m,runId:String(id)});if(m===month&&(!runParam||runParam===String(id)))void load();}}/>}
  {view&&<Modal title={`${view.employeeName} · ${view.payMonth.slice(0,7)}`} onClose={()=>setView(null)}>{legacyOperator?<RecordDetails record={view}/>:<div className="grid grid-cols-2 gap-3"><Detail label="Basic" value={money(view.basicSalary)}/><Detail label="Gross" value={money(view.grossSalary)}/><Detail label="Deductions" value={money(view.totalDeductions)}/><Detail label="Net Pay" value={money(view.netSalary)}/><Detail label="Monthly CTC" value={money(view.monthlyCtc)}/><Detail label="Employer Contribution" value={money(view.employerContributionTotal)}/></div>}{actionAllowed("download")&&<button className="btn-secondary mt-3" onClick={()=>void download(view).catch(e=>setError(apiErrorMessage(e)))}><Download size={16}/>Download PDF</button>}</Modal>}
  {pending&&<Modal title={labels[pending.action]} busy={busy} onClose={()=>setPending(null)}><div className="grid grid-cols-3 gap-2"><Detail label="Selected" value={String(pending.rows.length)}/><Detail label="Eligible" value={String(pendingEligible.length)}/><Detail label="Ineligible" value={String(pending.rows.length-pendingEligible.length)}/></div><p className="my-3 text-sm">Eligible net salary: <b>{money(sum(pendingEligible,"netSalary"))}</b></p>{pending.action==="pay"&&<fieldset disabled={busy} className="space-y-3"><label>Payment Date<input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Payment Method<select className="input" value={mode} onChange={e=>setMode(e.target.value)}>{["BANK_TRANSFER","NEFT","RTGS","IMPS","CHEQUE","CASH"].map(m=><option key={m}>{m}</option>)}</select></label><label>{pendingEligible.length>1?"Shared bank batch reference":"Payment Reference"}<input className="input" value={reference} maxLength={120} onChange={e=>setReference(e.target.value)}/></label><div className="max-h-48 overflow-auto space-y-2"><p className="text-sm font-medium">Actual paid amounts (from payment records)</p>{pendingEligible.map(r=><label key={r.id} className="block text-sm">{r.employeeName} · Expected {money(Number(r.netSalary))}<input className="input" type="number" min="0" step="0.01" value={actualAmounts[r.id]??""} onChange={e=>{setActualAmounts(old=>({...old,[r.id]:e.target.value}));setVerified(false);}} placeholder="Actual paid amount"/></label>)}</div><label>Remarks<textarea className="input" maxLength={500} value={remarks} onChange={e=>setRemarks(e.target.value)}/></label><label className="flex gap-2 text-sm"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>I confirm that every eligible employee has already received the stated salary externally and the reference applies to all of them. This action does not transfer funds.</label></fieldset>}{pending.action==="email"&&<fieldset disabled={busy}><label className="flex gap-2"><input type="checkbox" checked={workEmail} onChange={e=>setWorkEmail(e.target.checked)}/>Work email</label><label className="flex gap-2"><input type="checkbox" checked={personalEmail} onChange={e=>setPersonalEmail(e.target.checked)}/>Personal email</label></fieldset>}{pending.action==="delete"&&<p className="text-sm text-rose-600">Only eligible drafts will be deleted.</p>}<div className="mt-4 flex justify-end gap-2"><button className="btn-secondary" disabled={busy} onClick={()=>setPending(null)}>Cancel</button><button className="btn-primary" disabled={busy||!pendingEligible.length||(pending.action==="pay"&&(!verified||!reference.trim()||!date||pendingEligible.some(r=>!actualAmounts[r.id]?.trim()||!Number.isFinite(Number(actualAmounts[r.id]))||Number(actualAmounts[r.id])!==Number(r.netSalary))))||(pending.action==="email"&&!workEmail&&!personalEmail)} onClick={()=>void execute()}>{busy?"Processing…":"Confirm"}</button></div></Modal>}
  </div>;
}
function EmployeePayslipCard({
  record,
  onDownload,
}: {
  record: PayrollRecord;
  onDownload: () => Promise<void>;
}) {
  return (
    <article className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-black">{record.payMonth.slice(0, 7)}</h3>
          <p className="text-sm text-slate-500">
            Paid days {record.paidDays} / {record.payrollDays}
          </p>
        </div>
        <StatusBadge status={record.workflowStatus} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
        <div>
          <p className="text-slate-500">Gross Pay</p>
          <b>{money(record.grossSalary)}</b>
        </div>
        <div>
          <p className="text-slate-500">Deductions</p>
          <b>{money(record.totalDeductions)}</b>
        </div>
        <div>
          <p className="text-slate-500">Net Pay</p>
          <b>{money(record.netSalary)}</b>
        </div>
        <div>
          <p className="text-slate-500">CTC</p>
          <b>{money(record.monthlyCtc)}</b>
        </div>
        <div>
          <p className="text-slate-500">Pending Reimb.</p>
          <b>{money(record.pendingReimbursementAmount)}</b>
        </div>
      </div>
      <button className="btn-secondary mt-4" onClick={() => void onDownload()}>
        <Download size={16} />
        Download payslip
      </button>
    </article>
  );
}
const maskIdentifier = (value?: string|null) => value ? `••••${value.slice(-4)}` : "—";
function RecordDetails({ record }: { record: PayrollRecord }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Detail label="Basic" value={money(record.basicSalary)} />
        <Detail label="Gross" value={money(record.grossSalary)} />
        <Detail label="Deductions" value={money(record.totalDeductions)} />
        <Detail label="Net Pay" value={money(record.netSalary)} />
        <Detail
          label="Employer Contribution"
          value={money(record.employerContributionTotal)}
        />
        <Detail label="Monthly CTC" value={money(record.monthlyCtc)} />
        <Detail
          label="Pending Reimbursement"
          value={money(record.pendingReimbursementAmount)}
        />
        <Detail
          label="Included Reimbursement"
          value={money(record.reimbursementTotal)}
        />
      </div>
      <div>
        <h3 className="font-black">Statutory</h3>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Detail label="PAN" value={maskIdentifier(record.pan)} />
          <Detail label="UAN" value={maskIdentifier(record.uan)} />
          <Detail label="PF Member ID" value={maskIdentifier(record.pfMemberId)} />
          <Detail label="ESI IP" value={maskIdentifier(record.esiIpNumber)} />
        </div>
      </div>
      <div>
        <h3 className="font-black">Components</h3>
        <div className="mt-2 space-y-2">
          {record.items.map((item) => (
            <div
              key={item.id}
              className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-900"
            >
              <span>{item.componentName}</span>
              <b>{money(item.amount)}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm">
        <div className="flex gap-2">
          <BadgeCheck size={18} />
          <div>
            <b>Payslip delivery</b>
            <p>Work email: {record.workEmailStatus ?? "Not sent"}</p>
            <p>Personal email: {record.personalEmailStatus ?? "Not sent"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-bold">{value}</p>
    </div>
  );
}
