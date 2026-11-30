import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, X } from "lucide-react";
import { ErrorAlert } from "./Feedback";
import { getSelectedCompanySlug } from "../context/SelectedCompany";
import { downloadAttendanceList, type AttendanceExportFilters } from "../services/reportService";
import { apiErrorMessage } from "../services/api";

const fields: ReadonlyArray<readonly [string, string]> = [
  ["employee_code", "Employee Code"], ["employee", "Employee Name"],
  ["department", "Department"], ["designation", "Designation"],
  ["manager", "Reporting Manager"], ["attendance_date", "Attendance Date"],
  ["check_in", "Check In"], ["check_out", "Check Out"],
  ["working_minutes", "Working Minutes"], ["working_time", "Working Time"],
  ["status", "Status"], ["remarks", "Remarks"],
  ["source", "Source"], ["synthetic", "Derived Record"],
];
const labels = new Map(fields);

export function AttendanceExportDialog({filters, count, onClose}: {
  filters: AttendanceExportFilters;
  count: number;
  onClose: () => void;
}) {
  const [columns, setColumns] = useState(() => fields.map(([id]) => id));
  const [filename, setFilename] = useState("");
  const [format, setFormat] = useState<"XLSX" | "CSV">("XLSX");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const drag = useRef<string | null>(null);
  const company = useRef(getSelectedCompanySlug());
  const move = (from: string, to: string) => setColumns(old => {
    const next = [...old];
    const a = next.indexOf(from), b = next.indexOf(to);
    if (a < 0 || b < 0 || a === b) return old;
    next.splice(a, 1); next.splice(b, 0, from);
    return next;
  });
  async function submit() {
    if (busy || !columns.length) return;
    if (company.current !== getSelectedCompanySlug()) { setError("Company changed. Close and reopen the export."); return; }
    setBusy(true); setError("");
    try { await downloadAttendanceList(filters, columns, format, filename); onClose(); }
    catch(e) { setError(apiErrorMessage(e)); }
    finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-3 sm:p-6" onKeyDown={e => { if (e.key === "Escape" && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="attendance-export-title" className="flex min-h-0 max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white p-4 shadow-xl dark:bg-slate-900 sm:p-6">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <h2 id="attendance-export-title" className="text-lg font-bold">Export Attendance</h2>
          <button type="button" className="icon-button" aria-label="Close export" disabled={busy} onClick={onClose}><X size={18}/></button>
        </div>
        <p className="mb-3 shrink-0 text-sm text-slate-500">{count} matching rows at last refresh · {filters.from} – {filters.to}</p>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <ErrorAlert message={error}/>
          <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr]">
            <label className="text-sm">File name<input className="input mt-1" maxLength={100} disabled={busy} value={filename} onChange={e=>setFilename(e.target.value)} placeholder="Leave blank for default name"/></label>
            <label className="text-sm">Format<select className="select mt-1" disabled={busy} value={format} onChange={e=>setFormat(e.target.value as "XLSX" | "CSV")}><option value="XLSX">Excel (.xlsx)</option><option value="CSV">CSV (.csv)</option></select></label>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-700"><h3 className="text-sm font-semibold">Available fields</h3><input aria-label="Search fields" className="input !w-auto min-w-0 flex-1" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search fields"/></div>
              <label className="flex items-center gap-2 border-b border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" className="!h-4 !w-4 accent-violet-600" disabled={busy} checked={columns.length===fields.length} onChange={e=>setColumns(e.target.checked ? [...columns,...fields.map(([id])=>id).filter(id=>!columns.includes(id))] : [])}/>Select All</label>
              <div className="grid max-h-[40vh] content-start gap-2 overflow-y-auto p-3 sm:grid-cols-2">
                {fields.filter(([,label])=>label.toLowerCase().includes(search.toLowerCase())).map(([id,label])=><label key={id} className="flex items-center gap-2 rounded-md px-1 py-2 text-sm"><input type="checkbox" className="!h-4 !w-4 shrink-0 accent-violet-600" disabled={busy} checked={columns.includes(id)} onChange={e=>setColumns(old=>e.target.checked?[...old,id]:old.filter(v=>v!==id))}/>{label}</label>)}
              </div>
            </div>
            <div className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between border-b border-slate-200 p-3 dark:border-slate-700"><h3 className="text-sm font-semibold">Export order ({columns.length})</h3><button type="button" className="text-sm font-semibold text-violet-600" disabled={busy} onClick={()=>setColumns([])}>Clear</button></div>
              <p className="px-3 py-2 text-xs text-slate-500">Drag fields or use the arrows to rearrange columns.</p>
              <div className="max-h-[40vh] space-y-1 overflow-y-auto p-3">
                {columns.map((id,i)=><div key={id} draggable={!busy} onDragStart={e=>{drag.current=id;e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",id);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&drag.current)move(drag.current,id);drag.current=null;}} onDragEnd={()=>{drag.current=null;}} className="flex items-center gap-2 rounded-md border border-slate-200 p-2 text-sm dark:border-slate-700"><GripVertical size={15} className="cursor-grab text-slate-400"/><span className="text-xs text-slate-500">{i+1}</span><span className="min-w-0 flex-1">{labels.get(id)}</span><button type="button" className="rounded p-1" aria-label={`Move ${id} up`} disabled={busy||i===0} onClick={()=>move(id,columns[i-1])}><ChevronUp size={14}/></button><button type="button" className="rounded p-1" aria-label={`Move ${id} down`} disabled={busy||i===columns.length-1} onClick={()=>move(id,columns[i+1])}><ChevronDown size={14}/></button><button type="button" className="rounded p-1" aria-label={`Remove ${id}`} disabled={busy} onClick={()=>setColumns(old=>old.filter(v=>v!==id))}><X size={15}/></button></div>)}
                {!columns.length && <p className="text-sm text-slate-500">Select fields to export.</p>}
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">Exports all matching rows across pages using the latest server data and current filters. Derived attendance statuses are included.</p>
        </div>
        <div className="mt-3 flex shrink-0 justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-700"><button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="btn-primary" disabled={busy||!columns.length} onClick={()=>void submit()}>{busy?"Exporting…":"Export"}</button></div>
      </section>
    </div>
  );
}
