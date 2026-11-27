import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Building2, CirclePlus, Pencil, RefreshCw } from "lucide-react";
import { apiErrorMessage } from "../services/api";
import { saasService, type TenantRecord } from "../services/saasService";
import { TenantBrandingEditor } from "./TenantBrandingEditor";
import { TenantInvitePanel } from "./TenantInvitePanel";

const modulePaths: Record<string,string> = {
  "Employees": "employees", "Departments": "departments",
  "Designations": "designations", "Attendance & Leave": "attendance",
  "Attendance": "attendance", "Leave Approvals": "leave", "Leave": "leave",
  "Payroll": "payroll", "Projects & Tasks": "projects", "Projects": "projects",
  "Tasks": "tasks", "Timesheets": "timesheets", "Performance": "performance",
  "Documents": "documents", "My Attendance": "attendance",
  "My Leave": "leave", "My Payslips": "payroll",
};
const editable = new Set(["Employees", "Departments", "Designations"]);

type FormValues = {
  id?: number; code: string; name: string; firstName: string;
  lastName: string; email: string; phone: string; departmentId: string;
  description: string;
};
const blank: FormValues = {
  code: "", name: "", firstName: "", lastName: "", email: "",
  phone: "", departmentId: "", description: "",
};
const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100";

export function TenantModulePanel({companySlug, companyName, module, role}: {
  companySlug: string; companyName: string; module: string; role: string;
}) {
  const [records,setRecords] = useState<TenantRecord[]>([]);
  const [departments,setDepartments] = useState<TenantRecord[]>([]);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [form,setForm] = useState<FormValues | null>(null);
  const [saving,setSaving] = useState(false);
  const [dashboard,setDashboard] = useState<{
    totalEmployees:number; presentToday:number; pendingApprovals:number;
    onLeave:number;
  } | null>(null);
  const [ownProfile,setOwnProfile] = useState<{
    employeeCode: string;firstName:string;lastName:string;
  } | null>(null);

  const personal = module.startsWith("My ");
  const isAdmin = ["PLATFORM", "ADMIN", "HR"].includes(role);
  const canEdit = isAdmin && editable.has(module);
  const kind = modulePaths[module];
  const reload = useCallback(async () => {
    setError(""); setLoading(true); setRecords([]);setDashboard(null);setOwnProfile(null);
    try {
      if (module === "Company Dashboard") {
        if (isAdmin) setDashboard(await saasService.companyDashboard(companySlug));
        else setOwnProfile(await saasService.companyMyProfile(companySlug));
      } else if (module === "My Profile") {
        setOwnProfile(await saasService.companyMyProfile(companySlug));
      } else if (kind) {
        if (personal) setRecords(await saasService.selfRecords(companySlug,kind));
        else if (isAdmin) setRecords(await saasService.companyRecords(companySlug,kind));
        else throw new Error("This company-wide view requires an Admin or HR membership");
      }
    } catch (e) {setError(apiErrorMessage(e));}
    finally {setLoading(false);}
  },[companySlug,module,kind,personal,isAdmin]);

  useEffect(()=>{void reload();},[reload]);
  useEffect(()=>{
    if (module === "Designations" && isAdmin) {
      saasService.companyRecords(companySlug,"departments")
        .then(setDepartments).catch(()=>setDepartments([]));
    }
  },[companySlug,module,isAdmin]);

  const change = (name:keyof FormValues,value:string) => {
    setForm(previous => previous ? {...previous,[name]:value} : previous);
  };
  const startEdit = (record:TenantRecord) => {
    const name=String(record.name??"");
    const split=name.split(" ");
    const department = departments.find(d=>String(d.name)===String(record.department));
    setForm({
      ...blank,id:Number(record.id),code:String(record.code??""),name,
      email:String(record.email??""),firstName:split.shift()??"",
      lastName:split.join(" "),departmentId:department ? String(department.id):"",
    });
  };
  const save = async (event:FormEvent) => {
    event.preventDefault(); if (!form || !kind || !canEdit) return;
    setSaving(true);setError("");setNotice("");
    try {
      const payload = module === "Employees" ? {
        code:form.code,firstName:form.firstName,lastName:form.lastName,
        email:form.email,phone:form.phone,
      } : module === "Departments" ? {
        code:form.code,name:form.name,description:form.description,
      } : {
        code:form.code,name:form.name,
        departmentId:Number(form.departmentId),description:form.description,
      };
      await saasService.saveCompanyRecord(companySlug,kind,payload,form.id);
      setNotice(`${module === "Employees" ? "Basic employee record" : module} saved for ${companyName}.`);
      setForm(null);await reload();
    } catch(e) {setError(apiErrorMessage(e));}
    finally {setSaving(false);}
  };

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-violet-600">{companyName}</p>
        <h2 className="mt-1 text-2xl font-black text-slate-950">{module}</h2>
        <p className="mt-1 text-sm text-slate-500">Verified company context: {companySlug}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={()=>void reload()} className="rounded-xl border border-slate-200 p-2.5" aria-label="Refresh"><RefreshCw size={18}/></button>
        {canEdit && <button type="button" onClick={()=>setForm({...blank})} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white"><CirclePlus size={17}/>Add {module.slice(0,-1)}</button>}
      </div>
    </div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    {loading && <p className="rounded-xl bg-white p-6 text-sm text-slate-500">Loading company records…</p>}
    {!loading && dashboard && <div className="grid gap-4 md:grid-cols-4">
      {[{label:"Active employees",value:dashboard.totalEmployees},{label:"Present today",value:dashboard.presentToday},{label:"On leave",value:dashboard.onLeave},{label:"Pending approvals",value:dashboard.pendingApprovals}]
        .map(card=><div key={card.label} className="rounded-3xl border bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{card.label}</p><p className="mt-2 text-3xl font-black">{card.value}</p></div>)}
    </div>}
    {!loading && ownProfile && <div className="rounded-3xl border bg-white p-6 shadow-sm">
      <p className="text-sm font-bold text-violet-600">My employee profile</p>
      <h3 className="mt-3 text-xl font-black">{ownProfile.firstName} {ownProfile.lastName}</h3>
      <p className="text-sm text-slate-500">Employee code: {ownProfile.employeeCode}</p>
    </div>}
    {module==="Company Settings" && ["ADMIN","PLATFORM"].includes(role) && <TenantBrandingEditor slug={companySlug}/>}
    {module==="Invite members" && ["ADMIN","PLATFORM"].includes(role) && <TenantInvitePanel slug={companySlug}/>}
    {!loading && !kind && !["Company Dashboard","My Profile","Company Settings","Invite members"].includes(module) && <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
      <AlertTriangle size={20}/><span>This HRMS module has not yet been migrated to company-scoped operations. No unscoped data is exposed.</span>
    </div>}
    {!loading && kind && !error && <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm">
      {!records.length ? <p className="p-8 text-sm text-slate-500">No records are available for this company.</p> : <table className="w-full text-left text-sm">
        <thead className="border-b bg-slate-50"><tr>{Object.keys(records[0]).map(key=><th key={key} className="px-4 py-3 font-bold text-slate-600">{key.replaceAll("_"," ")}</th>)}{canEdit&&<th className="px-4 py-3">Actions</th>}</tr></thead>
        <tbody className="divide-y divide-slate-100">{records.map((record,index)=><tr key={String(record.id??index)}>
          {Object.entries(record).map(([key,value])=><td key={key} className="whitespace-nowrap px-4 py-3 text-slate-700">{value==null?"—":String(value)}</td>)}
          {canEdit&&<td className="px-4 py-3"><button type="button" onClick={()=>startEdit(record)} aria-label="Edit record" className="rounded-lg border p-2 text-violet-600"><Pencil size={15}/></button></td>}
        </tr>)}</tbody>
      </table>}
    </div>}
    {module === "Employees" && <div className="flex gap-2 rounded-xl bg-violet-50 p-4 text-xs text-violet-900"><Building2 size={16}/>Creating an employee adds a basic master record only. Login invitations, statutory details, contracts and salary setup use separately authorized workflows.</div>}
    {form && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
      <form onSubmit={e=>void save(e)} className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-label={`Edit ${module}`}>
        <h3 className="text-xl font-black">{form.id?"Edit":"Add"} {module}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Code<input className={`${field} mt-1`} value={form.code} required maxLength={30} disabled={module==="Employees"&&!!form.id} onChange={e=>change("code",e.target.value)}/></label>
          {module==="Employees" ? <>
            <label className="text-sm font-medium">First name<input className={`${field} mt-1`} required value={form.firstName} onChange={e=>change("firstName",e.target.value)}/></label>
            <label className="text-sm font-medium">Last name<input className={`${field} mt-1`} required value={form.lastName} onChange={e=>change("lastName",e.target.value)}/></label>
            <label className="text-sm font-medium">Email<input type="email" className={`${field} mt-1`} required disabled={!!form.id} value={form.email} onChange={e=>change("email",e.target.value)}/></label>
            <label className="text-sm font-medium">Phone<input className={`${field} mt-1`} value={form.phone} onChange={e=>change("phone",e.target.value)}/></label>
          </> : <>
            <label className="text-sm font-medium">Name<input className={`${field} mt-1`} required value={form.name} onChange={e=>change("name",e.target.value)}/></label>
            {module==="Designations"&&<label className="text-sm font-medium sm:col-span-2">Department<select className={`${field} mt-1`} required value={form.departmentId} onChange={e=>change("departmentId",e.target.value)}><option value="">Select department</option>{departments.map(d=><option key={String(d.id)} value={String(d.id)}>{String(d.name)}</option>)}</select></label>}
            <label className="text-sm font-medium sm:col-span-2">Description<input className={`${field} mt-1`} value={form.description} onChange={e=>change("description",e.target.value)}/></label>
          </>}
        </div>
        <div className="flex justify-end gap-3"><button type="button" className="rounded-xl border px-4 py-2" onClick={()=>setForm(null)}>Cancel</button><button disabled={saving} className="rounded-xl bg-violet-600 px-4 py-2 font-bold text-white disabled:opacity-50">{saving?"Saving…":"Save"}</button></div>
      </form>
    </div>}
  </section>;
}
