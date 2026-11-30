import { useCallback, useEffect, useState } from "react";
import { Edit3, Plus } from "lucide-react";
import { ErrorAlert, EmptyState, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { holidayService } from "../services/holidayService";
import type { Holiday } from "../types";
import { shortDate } from "../utils/format";

const emptyHoliday = {
  holidayDate: "",
  name: "",
  description: "",
  holidayType: "PUBLIC",
};

export default function HolidaysPage() {
  const { user } = useAuth();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [form, setForm] = useState(emptyHoliday);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [modal,setModal] = useState(false);
  const [year,setYear] = useState(String(new Date().getFullYear()));
  const [query,setQuery] = useState("");
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
  const yearly = holidays.filter(h=>h.holidayDate.startsWith(year));
  const visible = yearly.filter(h=>`${h.name} ${h.holidayType??""} ${h.description??""}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.holidayDate.localeCompare(b.holidayDate));
  const years = [...new Set([year,String(now.getFullYear()-1),String(now.getFullYear()),String(now.getFullYear()+1),...holidays.map(h=>h.holidayDate.slice(0,4))])].sort().reverse();
  const canEdit = user?.role === "ADMIN" || user?.role === "HR";

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setHolidays([]);

    try {
      setHolidays(await holidayService.list(Number(year)));
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void load();
  }, [load]);

  const addHoliday = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      if (editingId !== null) await holidayService.update(editingId, form);
      else await holidayService.create(form);
      setForm(emptyHoliday);
      setEditingId(null);
      setYear(form.holidayDate.slice(0,4));
      setModal(false);
      if (year === form.holidayDate.slice(0,4)) await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Holiday calendar"
        description="Manage company, public and optional holidays."
        actions={canEdit && <button className="btn-primary" onClick={()=>{setForm(emptyHoliday);setEditingId(null);setError("");setModal(true);}}><Plus size={16}/>Add Holiday</button>}
      />

      <div className="mb-5">
        <a href="/optional-holidays" className="btn-secondary">
          Optional holiday requests &amp; policy
        </a>
      </div>

      <ErrorAlert message={error} />

      <div className="mb-3 grid grid-cols-3 gap-2">{[["Total",yearly.length],["Past",yearly.filter(h=>h.holidayDate<today).length],["Upcoming",yearly.filter(h=>h.holidayDate>=today&&h.status==="ACTIVE").length]].map(([label,value])=><div key={label} className="card min-h-[65px] rounded-lg px-3 py-2"><div className="text-xs text-slate-500">{label}</div><div className="text-xl font-bold">{value}</div></div>)}</div>
      <div className="mb-3 flex gap-2"><input className="input" placeholder="Search holidays" value={query} onChange={e=>setQuery(e.target.value)}/><select className="select" value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select><input aria-label="Choose any year" className="input max-w-[110px]" type="number" min="1900" max="9998" value={year} onChange={e=>{if(e.target.value.length===4 && Number(e.target.value)>=1900 && Number(e.target.value)<=9998)setYear(e.target.value);}}/></div>
      {canEdit && modal && (<div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-4">
        <form role="dialog" aria-modal="true" aria-label="Holiday"
          onSubmit={addHoliday}
          className="card grid w-full max-w-lg gap-3 p-5"
        >
          <h2 className="section-title">{editingId!==null?"Edit Holiday":"Add Holiday"}</h2><ErrorAlert message={error}/>
          <input
            aria-label="Holiday date"
            required
            type="date"
            className="input"
            value={form.holidayDate}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                holidayDate: event.target.value,
              }))
            }
          />

          <input
            required
            className="input"
            placeholder="Holiday name"
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
          />

          <input
            className="input"
            placeholder="Description"
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
          />

          <select
            className="select"
            value={form.holidayType}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                holidayType: event.target.value,
              }))
            }
          >
            <option value="PUBLIC">Public</option>
            <option value="COMPANY">Company</option>
            <option value="OPTIONAL">Optional</option>
          </select>

          <button disabled={saving} className="btn-primary">
            <Plus size={16} />
            {saving ? "Saving…" : editingId !== null ? "Save Changes" : "Add"}
          </button>
          {(
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setEditingId(null);
                setForm(emptyHoliday);
                setModal(false);
              }}
            >
              Cancel
            </button>
          )}
        </form></div>
      )}

      {loading ? (
        <LoadingBlock label="Loading holidays…" />
      ) : visible.length === 0 ? (
        <EmptyState title="No matching holidays" description="Choose another year or add a holiday." />
      ) : (
        <div className="table-shell overflow-x-auto"><table className="table min-w-[760px]"><thead><tr><th>Holiday</th><th>Date</th><th>Type</th><th>Status</th><th>Timing</th>{canEdit && <th>Actions</th>}</tr></thead><tbody>
          {visible.map(holiday=><tr key={holiday.id}><td><div className="font-bold">{holiday.name}</div><div className="text-xs text-slate-500">{holiday.description}</div></td><td>{shortDate(holiday.holidayDate)}</td><td>{holiday.holidayType??"PUBLIC"}</td><td>{holiday.status}</td><td>{holiday.holidayDate<today?"Past":holiday.holidayDate===today?"Today":"Upcoming"}</td>{canEdit&&<td><div className="flex gap-2"><button className="icon-button" title="Edit holiday" onClick={()=>{setEditingId(holiday.id);setForm({holidayDate:holiday.holidayDate,name:holiday.name,description:holiday.description??"",holidayType:holiday.holidayType??"COMPANY"});setError("");setModal(true);}}><Edit3 size={16}/></button><button className="btn-secondary" disabled={saving} onClick={async()=>{setSaving(true);setError("");try{await holidayService.setStatus(holiday.id,holiday.status==="ACTIVE"?"INACTIVE":"ACTIVE");await load();}catch(e){setError(apiErrorMessage(e));}finally{setSaving(false);}}}>{holiday.status==="ACTIVE"?"Deactivate":"Activate"}</button></div></td>}</tr>)}
        </tbody></table></div>
      )}
    </>
  );
}
