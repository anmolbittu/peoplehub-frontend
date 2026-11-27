import { useState, type FormEvent } from "react";
import { saasService } from "../services/saasService";
import { apiErrorMessage } from "../services/api";

export function TenantInvitePanel({slug}:{slug:string}) {
  const [email,setEmail]=useState("");
  const [role,setRole]=useState<"ADMIN"|"HR"|"MANAGER"|"EMPLOYEE">("EMPLOYEE");
  const [link,setLink]=useState("");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const submit=async(e:FormEvent)=>{
    e.preventDefault();setError("");setLink("");setSaving(true);
    try {setLink((await saasService.inviteCompanyMember(slug,email,role)).url);}
    catch(ex){setError(apiErrorMessage(ex));}
    finally{setSaving(false);}
  };
  return <form onSubmit={e=>void submit(e)} className="max-w-xl space-y-4 rounded-3xl border bg-white p-6">
    <h3 className="text-xl font-black">Invite a company member</h3>
    <p className="text-sm text-slate-500">An invitation is generated for this company only. The email is not sent automatically.</p>
    <label className="block text-sm">Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label>
    <label className="block text-sm">Role<select className="mt-1 w-full rounded-xl border p-3" value={role} onChange={e=>setRole(e.target.value as typeof role)}>
      {["EMPLOYEE","MANAGER","HR","ADMIN"].map(name=><option key={name} value={name}>{name}</option>)}
    </select></label>
    {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
    {link&&<div className="rounded-xl bg-amber-50 p-3 text-sm"><p className="font-bold">Save and securely share this one-time invitation URL:</p><p className="mt-2 break-all">{link}</p></div>}
    <button disabled={saving} className="rounded-xl bg-violet-600 px-4 py-2.5 font-bold text-white disabled:opacity-50">{saving?"Creating…":"Create invitation"}</button>
  </form>;
}
