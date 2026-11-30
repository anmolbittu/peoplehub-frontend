import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCcw, ArrowRight } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { ErrorAlert, LoadingBlock, EmptyState } from "../components/Feedback";
import { StatusBadge } from "../components/StatusBadge";
import { useSelectedCompany } from "../context/SelectedCompany";
import { useAuth } from "../context/AuthContext";
import { useWorkspaceAccess, navigationAllowed } from "../hooks/useWorkspaceAccess";
import api, { apiErrorMessage } from "../services/api";
import type { PayrollRecord, PayrollRun } from "../types";
import { money } from "../utils/format";

const monthNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; };
const monthAt = (month: string, offset: number) => {
  const [y,m] = month.split("-").map(Number);
  const d = new Date(y,m-1+offset,1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
};
const statusList = [
  ["DRAFT", "Draft", "#94a3b8"], ["REVIEW", "Under Review", "#d97706"],
  ["CONFIRMED", "Confirmed", "#2563eb"], ["APPROVED", "Approved", "#7138f5"],
  ["PAID", "Paid", "#16a34a"], ["LOCKED", "Locked", "#475569"], ["OTHER", "Other", "#a16207"],
] as const;
const statusOf = (value: string) => {
  const s = (value || "").toUpperCase();
  if(s === "CALCULATED") return "DRAFT";
  return statusList.some(([key])=>key===s) ? s : "OTHER";
};
const deptOf = (r: Row) => r.departmentName?.trim() || "Unassigned";
const isPaid = (r: Row) => r.paymentStatus?.toUpperCase() === "PAID";
type Row = Pick<PayrollRecord,"id"|"runId"|"payMonth"|"employeeId"|"employeeCode"|"employeeName"|"departmentName"|"grossSalary"|"totalDeductions"|"netSalary"|"workflowStatus"|"paymentStatus">;
function minimal(r: PayrollRecord): Row {
  const {id,runId,payMonth,employeeId,employeeCode,employeeName,departmentName,grossSalary,totalDeductions,netSalary,workflowStatus,paymentStatus}=r;
  return {id,runId,payMonth,employeeId,employeeCode,employeeName,departmentName,grossSalary,totalDeductions,netSalary,workflowStatus,paymentStatus};
}
function totals(rows: Row[]) {
  return rows.reduce((a,r)=>({gross:a.gross+Number(r.grossSalary), deductions:a.deductions+Number(r.totalDeductions), net:a.net+Number(r.netSalary), paid:a.paid+(isPaid(r)?Number(r.netSalary):0), pending:a.pending+(isPaid(r)?0:Number(r.netSalary))}),{gross:0,deductions:0,net:0,paid:0,pending:0});
}
function Bars({items,onSelect}: {items:{label:string;amount:number;key:string}[];onSelect?:(key:string)=>void}) {
  const max=Math.max(1,...items.map(x=>Math.abs(x.amount)));
  if(!items.length)return <p className="py-4 text-sm text-slate-500">No payslips in this selection.</p>;
  return <div className="space-y-3">{items.map(x=>{
    const content=<><div className="flex flex-wrap justify-between gap-1 text-xs"><span className="font-semibold text-slate-700">{x.label}</span><span>{money(x.amount)}</span></div><div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-violet-600" style={{width:`${Math.abs(x.amount)/max*100}%`}}/></div></>;
    return onSelect?<button key={x.key} type="button" className="block w-full rounded text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-violet-500" onClick={()=>onSelect(x.key)}>{content}</button>:<div key={x.key}>{content}</div>;
  })}</div>;
}
export default function PayrollDashboardPage(){
  const company=useSelectedCompany();
  const {user}=useAuth();
  const {navigation,loading:checkingAccess}=useWorkspaceAccess();
  const allowed=navigationAllowed("/payroll-dashboard",navigation);
  const [month,setMonth]=useState(monthNow);
  const [department,setDepartment]=useState("");
  const [status,setStatus]=useState("");
  const [employee,setEmployee]=useState("");
  const [payment,setPayment]=useState("");
  const [refresh,setRefresh]=useState(0);
  const key=`${company?.id??"tenant"}:${user?.id??""}:${month}:${refresh}`;
  const [result,setResult]=useState<{key:string;runs:PayrollRun[];rows:Row[];months:string[];error:string}|null>(null);
  const current=result?.key===key?result:null;
  useEffect(()=>{
    if(!allowed){setResult(null);return;}
    const abort=new AbortController();
    const load=async()=>{
      try{
        const {data:runs}=await api.get<PayrollRun[]>("/payroll/runs",{signal:abort.signal});
        const months=Array.from({length:6},(_,i)=>monthAt(month,i-5));
        const wanted=runs.filter(r=>months.includes(r.payMonth.slice(0,7)));
        const rows:Row[]=[];
        // Bound requests to two at a time; no persistent storage of salary data.
        for(let i=0;i<wanted.length;i+=2){
          const batches=await Promise.all(wanted.slice(i,i+2).map(async run=>{
            const {data}=await api.get<PayrollRecord[]>(`/payroll/runs/${run.id}/records`,{signal:abort.signal});
            return data.map(minimal);
          }));
          rows.push(...batches.flat());
        }
        if(!abort.signal.aborted)setResult({key,runs,rows,months,error:""});
      }catch(e){if(!abort.signal.aborted)setResult({key,runs:[],rows:[],months:[],error:apiErrorMessage(e)});}
    };
    void load(); return ()=>abort.abort();
  },[allowed,key,month]);
  const monthRows=useMemo(()=>current?.rows.filter(r=>r.payMonth.slice(0,7)===month)??[],[current,month]);
  const departments=useMemo(()=>[...new Set(monthRows.map(deptOf))].sort(),[monthRows]);
  const scoped=monthRows.filter(r=>!department||deptOf(r)===department);
  const summary=totals(scoped);
  const counts=statusList.map(([key,label,color])=>({key,label,color,count:scoped.filter(r=>statusOf(r.workflowStatus)===key).length})).filter(x=>x.key!=="OTHER"||x.count>0);
  const shown=scoped.filter(r=>(!status||statusOf(r.workflowStatus)===status)&&(!employee||String(r.employeeId)===employee)&&(!payment||(payment==="paid"?isPaid(r):!isPaid(r))));
  const departmentBars=departments.filter(d=>!department||d===department).map(d=>({key:d,label:d,amount:totals(monthRows.filter(r=>deptOf(r)===d)).gross})).sort((a,b)=>b.amount-a.amount);
  const employeeGroups=new Map<number,{key:string;label:string;amount:number}>();
  for(const r of scoped){const group=employeeGroups.get(r.employeeId);if(group)group.amount+=Number(r.netSalary);else employeeGroups.set(r.employeeId,{key:String(r.employeeId),label:`${r.employeeName} (${r.employeeCode})`,amount:Number(r.netSalary)});}
  const employeeBars=[...employeeGroups.values()].sort((a,b)=>b.amount-a.amount).slice(0,10);
  const trend=(current?.months??[]).map(m=>({key:m,label:m,amount:totals((current?.rows??[]).filter(r=>r.payMonth.slice(0,7)===m&&(!department||deptOf(r)===department))).gross}));
  const changeMonth=(m:string)=>{if(!/^\d{4}-\d{2}$/.test(m))return;setMonth(m);setDepartment("");setStatus("");setEmployee("");setPayment("");};
  const resetDrill=()=>{setStatus("");setEmployee("");setPayment("");};
  const drill=(s:string,e="",p="")=>{setStatus(s);setEmployee(e);setPayment(p);};
  let arc=0;
  const donut=counts.filter(x=>x.count).map(x=>{const start=arc;arc+=x.count/scoped.length*100;return `${x.color} ${start}% ${arc}%`;}).join(",");
  const linkFor=(r:Row)=>{const p=new URLSearchParams({runId:String(r.runId),month,employeeId:String(r.employeeId)});if(department)p.set("department",department);if(status)p.set("status",status);if(payment)p.set("payment",payment);return `/payroll?${p}`;};
  if(checkingAccess&&!navigation)return <LoadingBlock label="Verifying payroll access…"/>;
  if(!allowed)return <EmptyState title="Payroll dashboard unavailable" description="Your account does not currently have verified payroll view access."/>;
  return <div>
    <PageHeader title="Payroll Dashboard" description="Monthly payslip status, payroll expense and payment overview." actions={<><button type="button" className="btn-secondary" onClick={()=>setRefresh(v=>v+1)}><RefreshCcw size={16}/> Refresh</button><Link className="btn-primary" to={`/payroll?month=${month}`}>Payslips <ArrowRight size={16}/></Link></>}/>
    <section className="card mb-4 flex flex-wrap items-end gap-3 p-3">
      <label className="text-xs font-semibold text-slate-600">Payroll Month<input className="input mt-1" type="month" value={month} onChange={e=>changeMonth(e.target.value)}/></label>
      <label className="text-xs font-semibold text-slate-600">Department<select className="input mt-1" value={department} onChange={e=>{setDepartment(e.target.value);resetDrill();}}><option value="">All Departments</option>{departments.map(d=><option key={d}>{d}</option>)}</select></label>
      <button className="btn-secondary" type="button" onClick={()=>{changeMonth(monthNow());setDepartment("");resetDrill();}}>Reset</button>
    </section>
    {!current?<LoadingBlock label="Loading payroll dashboard…"/>:current.error?<ErrorAlert message={current.error}/>:<>
      {monthRows.length===0&&<div className="mb-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-500">No payslip records found for this month in the available payroll runs.</div>}
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">{counts.map(c=><button type="button" key={c.key} aria-pressed={status===c.key} onClick={()=>drill(status===c.key?"":c.key)} className={`card min-h-[70px] p-3 text-left ${status===c.key?"ring-2 ring-violet-500":""}`}><p className="text-xs font-semibold text-slate-500">{c.label}</p><p className="text-xl font-bold" style={{color:c.color}}>{c.count}</p></button>)}</div>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">{[["Total Payslips",String(scoped.length)],["Gross Salary",money(summary.gross)],["Deductions",money(summary.deductions)],["Net Salary",money(summary.net)],["Recorded Paid",money(summary.paid)],["Pending Payment",money(summary.pending)]].map(([label,value])=><div key={label} className="card min-h-[70px] p-3"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="break-words text-base font-bold text-slate-900">{value}</p></div>)}</div>
      <div className="mb-4 grid gap-3 lg:grid-cols-2">
        <section className="card p-4"><h2 className="section-title mb-3">Payslip Status</h2><div className="flex flex-wrap items-center justify-center gap-5"><div role="img" aria-label="Payslip status distribution" className="grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{background:donut?`conic-gradient(${donut})`:"#e2e8f0"}}><div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center"><div><p className="text-xl font-bold">{scoped.length}</p><p className="text-xs text-slate-500">Payslips</p></div></div></div><div className="min-w-32 flex-1 space-y-1">{counts.map(c=><button key={c.key} type="button" className="flex w-full items-center gap-2 rounded px-1 py-1 text-left text-xs hover:bg-slate-50" onClick={()=>drill(c.key)}><span className="h-2.5 w-2.5 rounded-full" style={{background:c.color}}/><span className="flex-1">{c.label}</span><strong>{c.count}</strong></button>)}</div></div></section>
        <section className="card p-4"><h2 className="section-title mb-3">Department Payroll Expense</h2><div className="max-h-64 overflow-auto"><Bars items={departmentBars} onSelect={d=>{setDepartment(d);resetDrill();}}/></div><p className="mt-2 text-xs text-slate-500">Gross salary by recorded department.</p></section>
        <section className="card p-4"><h2 className="section-title mb-3">Employee Salary Overview</h2><div className="max-h-64 overflow-auto"><Bars items={employeeBars} onSelect={e=>drill("",e)}/></div><p className="mt-2 text-xs text-slate-500">Top 10 by net salary.</p></section>
        <section className="card p-4"><h2 className="section-title mb-3">Monthly Payroll Trend</h2><Bars items={trend} onSelect={changeMonth}/><p className="mt-2 text-xs text-slate-500">Gross salary for six months ending in the selected month. Missing records count as zero; history is limited to the latest 24 available runs.</p></section>
        <section className="card p-4 lg:col-span-2"><h2 className="section-title mb-3">Paid vs Pending Salary</h2><Bars items={[{key:"paid",label:"Recorded Paid",amount:summary.paid},{key:"pending",label:"Pending Payment",amount:summary.pending}]} onSelect={p=>drill("","",p)}/><p className="mt-2 text-xs text-slate-500">Based on recorded payment status, not bank confirmation.</p></section>
      </div>
      <section className="card p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="section-title">Payslip Records</h2><p className="text-xs text-slate-500">{shown.length} matching records · first 20 displayed{status?` · ${status}`:""}{payment?` · ${payment}`:""}</p></div><button type="button" className="btn-secondary" onClick={resetDrill}>Clear chart selection</button></div>
      {shown.length===0?<EmptyState title="No matching payslips"/>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr>{["Employee","Department","Month","Gross","Net","Status","Action"].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{shown.slice(0,20).map(r=><tr key={r.id} className="border-b border-slate-100"><td className="p-3 font-semibold">{r.employeeName}<div className="text-xs font-normal text-slate-500">{r.employeeCode}</div></td><td className="p-3">{deptOf(r)}</td><td className="p-3">{r.payMonth.slice(0,7)}</td><td className="p-3">{money(r.grossSalary)}</td><td className="p-3">{money(r.netSalary)}</td><td className="p-3"><StatusBadge status={r.workflowStatus}/></td><td className="p-3"><Link className="font-semibold text-violet-700" to={linkFor(r)}>View</Link></td></tr>)}</tbody></table></div>}
      <div className="mt-3 flex flex-wrap gap-2">{(current.runs.filter(r=>r.payMonth.slice(0,7)===month)).map(run=>{const p=new URLSearchParams({runId:String(run.id),month});if(department)p.set("department",department);if(status)p.set("status",status);if(employee)p.set("employeeId",employee);if(payment)p.set("payment",payment);return <Link key={run.id} className="btn-secondary" to={`/payroll?${p}`}>Open matching payslips · Run {run.id}</Link>;})}</div></section>
    </>}
  </div>;
}
