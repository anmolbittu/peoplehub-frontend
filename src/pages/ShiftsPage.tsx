import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  Ban,
  CheckCircle2,
  Clock3,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import { ActionDialog } from "../components/ActionDialog";
import { ErrorAlert, EmptyState, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { usePermissions } from "../hooks/usePermissions";
import { useSelectedCompany } from "../context/SelectedCompany";
import { apiErrorMessage } from "../services/api";
import { shiftService, type ShiftPayload } from "../services/shiftService";
import type { Shift } from "../types";

const emptyForm: ShiftPayload = {
  name: "",
  startTime: "09:00",
  endTime: "18:00",
  graceMinutes: 15,
};

// The backend may return LocalTime as HH:mm:ss; <input type="time"> accepts HH:mm.
function toTimeInput(value: string) {
  return value?.slice(0, 5) || "";
}

export default function ShiftsPage() {
  const company = useSelectedCompany();
  return <ShiftWorkspace key={company?.slug || "own-company"} />;
}
function ShiftWorkspace() {
  const { can, loading: permissionsLoading } = usePermissions();
  const company = useSelectedCompany();
  const canEdit = !permissionsLoading && can("SHIFTS.EDIT");
  const canCreate = !permissionsLoading && can("SHIFTS.CREATE");
  const canDeactivate = canEdit;

  const [shifts, setShifts] = useState<Shift[]>([]);
  const [form, setForm] = useState<ShiftPayload>({ ...emptyForm });
  const [formOpen,setFormOpen]=useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [deactivatingShift, setDeactivatingShift] = useState<Shift | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setShifts(await shiftService.list());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [company?.slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleShifts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return shifts.filter(
      (shift) =>
        (statusFilter === "ALL" || shift.status === statusFilter) &&
        (!query ||
          `${shift.name} ${shift.startTime} ${shift.endTime}`
            .toLowerCase()
            .includes(query)),
    );
  }, [shifts, search, statusFilter]);

  function resetForm() {
    setFormOpen(false);
    setEditingId(null);
    setForm({ ...emptyForm });
  }

  function beginEdit(shift: Shift) {
    setFormOpen(true);
    setEditingId(shift.id);
    setForm({
      name: shift.name,
      startTime: toTimeInput(shift.startTime),
      endTime: toTimeInput(shift.endTime),
      graceMinutes: shift.graceMinutes,
    });
    setError("");
    setNotice("");

  }

  async function saveShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if ((editingId !== null ? !canEdit : !canCreate) || saving) return;
    setError("");
    setNotice("");

    const payload: ShiftPayload = {
      name: form.name.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      graceMinutes: Number(form.graceMinutes),
    };

    if (!payload.name || !payload.startTime || !payload.endTime) {
      setError("Enter a shift name and both start and end times.");
      return;
    }
    if (
      !Number.isInteger(payload.graceMinutes) ||
      payload.graceMinutes < 0 ||
      payload.graceMinutes > 180
    ) {
      setError("Grace minutes must be a whole number between 0 and 180.");
      return;
    }

    setSaving(true);
    try {
      if (editingId !== null) {
        await shiftService.update(editingId, payload);
        setNotice("Shift updated successfully.");
      } else {
        await shiftService.create(payload);
        setNotice("Shift created successfully.");
      }
      resetForm();
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeactivate() {
    if (!canDeactivate || !deactivatingShift || deactivating) return;
    setDeactivating(true);
    setError("");
    setNotice("");
    try {
      await shiftService.setStatus(
        deactivatingShift.id,
        deactivatingShift.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      );
      if (editingId === deactivatingShift.id) resetForm();
      setNotice(
        `${deactivatingShift.name} was ${deactivatingShift.status === "ACTIVE" ? "deactivated" : "activated"}.`,
      );
      setDeactivatingShift(null);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setDeactivating(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Shifts"
        description="Manage working hours and grace periods."
        actions={canCreate && <button type="button" className="btn-primary" onClick={()=>{resetForm();setError("");setFormOpen(true);}}><Plus size={16}/> Add Shift</button>}
      />

      <ErrorAlert message={error} />
      {notice && (
        <div
          role="status"
          className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700"
        >
          {notice}
        </div>
      )}

      <div
        className="grid grid-cols-1 gap-4"
      >
        {formOpen && (editingId !== null ? canEdit : canCreate) && (
          <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-4" onKeyDown={e=>{if(e.key==="Escape"&&!saving)resetForm();}}>
          <form role="dialog" aria-modal="true" aria-label={editingId!==null?"Edit Shift":"Add Shift"} onSubmit={saveShift} className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-cyan-50 p-3 text-cyan-600">
                  <Clock3 size={20} />
                </div>
                <h2 className="font-bold">
                  {editingId !== null ? "Edit shift" : "Add shift"}
                </h2>
              </div>
              {(
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={resetForm}
                  disabled={saving}
                >
                  <X size={16} /> Cancel
                </button>
              )}
            </div>

            <ErrorAlert message={error}/>
            <label className="label mt-5" htmlFor="shiftName">
              Shift name
            </label>
            <input
              id="shiftName"
              required
              maxLength={80}
              className="input"
              value={form.name}
              placeholder="Morning"
              onChange={(event) =>
                setForm((old) => ({ ...old, name: event.target.value }))
              }
            />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="shiftStart">
                  Start time
                </label>
                <input
                  id="shiftStart"
                  type="time"
                  required
                  className="input"
                  value={form.startTime}
                  onChange={(event) =>
                    setForm((old) => ({
                      ...old,
                      startTime: event.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className="label" htmlFor="shiftEnd">
                  End time
                </label>
                <input
                  id="shiftEnd"
                  type="time"
                  required
                  className="input"
                  value={form.endTime}
                  onChange={(event) =>
                    setForm((old) => ({ ...old, endTime: event.target.value }))
                  }
                />
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              End time may be on the next day for overnight shifts.
            </p>

            <label className="label mt-4" htmlFor="shiftGrace">
              Grace minutes
            </label>
            <input
              id="shiftGrace"
              type="number"
              required
              min={0}
              max={180}
              step={1}
              className="input"
              value={form.graceMinutes}
              onChange={(event) =>
                setForm((old) => ({
                  ...old,
                  graceMinutes: Number(event.target.value),
                }))
              }
            />

            <button
              type="submit"
              disabled={saving}
              className="btn-primary mt-5 w-full"
            >
              {editingId !== null ? <Pencil size={16} /> : <Plus size={16} />}
              {saving
                ? "Saving…"
                : editingId !== null
                  ? "Save changes"
                  : "Add shift"}
            </button>
          </form></div>
        )}

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap gap-3">
            <label className="relative min-w-[190px] flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <span className="sr-only">Search shifts</span>
              <input
                className="input input-with-icon"
                value={search}
                placeholder="Search shifts"
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label>
              <span className="sr-only">Filter shift status</span>
              <select
                className="select"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="ALL">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>
          </div>

          {loading ? (
            <LoadingBlock label="Loading shifts…" />
          ) : visibleShifts.length === 0 ? (
            <EmptyState
              title="No matching shifts"
              description={
                shifts.length === 0
                  ? "Add your first shift to get started."
                  : "Try a different search or status filter."
              }
            />
          ) : (
            <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {visibleShifts.map((shift) => (
                <article key={shift.id} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="rounded-2xl bg-cyan-50 p-3 text-cyan-600">
                        <Clock3 size={20} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">
                          {shift.name}
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                          {toTimeInput(shift.startTime)} –{" "}
                          {toTimeInput(shift.endTime)}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1"><StatusBadge status={shift.status}/>{(canEdit||canDeactivate)&&<details className="relative"><summary aria-label={`Actions for ${shift.name}`} className="icon-button cursor-pointer list-none [&::-webkit-details-marker]:hidden"><MoreHorizontal size={17}/></summary><div className="absolute right-0 top-full z-20 mt-1 w-40 rounded-md border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">{canEdit&&<button type="button" className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");beginEdit(shift);}}><Pencil size={14}/> Edit</button>}{canDeactivate&&<button type="button" className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");setDeactivatingShift(shift);}}>{shift.status==="ACTIVE"?<Ban size={14}/>:<CheckCircle2 size={14}/>} {shift.status==="ACTIVE"?"Deactivate":"Activate"}</button>}</div></details>}</div>
                  </div>

                  <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs font-medium text-slate-500">
                    Grace period:{" "}
                    <b className="text-slate-700">
                      {shift.graceMinutes} minutes
                    </b>
                  </div>

                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <ActionDialog
        open={deactivatingShift !== null}
        title={
          deactivatingShift?.status === "ACTIVE"
            ? "Deactivate shift?"
            : "Activate shift?"
        }
        description={`The shift ${deactivatingShift?.name ?? ""} will be marked ${deactivatingShift?.status === "ACTIVE" ? "inactive" : "active"}. Existing attendance history is retained. Existing employee assignments are not removed.`}
        confirmLabel={
          deactivatingShift?.status === "ACTIVE"
            ? "Deactivate shift"
            : "Activate shift"
        }
        tone={deactivatingShift?.status === "ACTIVE" ? "danger" : "primary"}
        busy={deactivating}
        onCancel={() => {
          if (!deactivating) setDeactivatingShift(null);
        }}
        onConfirm={() => {
          void confirmDeactivate();
        }}
      />
    </>
  );
}
