import {
  Edit3,
  Plus,
  Power,
  PowerOff,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { apiErrorMessage } from "../services/api";
import { leaveService, type LeaveTypePayload } from "../services/leaveService";
import type { LeaveType } from "../types";

const emptyForm = (): LeaveTypePayload => ({
  name: "",
  code: "",
  daysPerYear: 0,
  paid: true,
  status: "ACTIVE",
});

export default function LeaveTypesPage() {
  const [items, setItems] = useState<LeaveType[]>([]);
  const [form, setForm] = useState<LeaveTypePayload>(emptyForm());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeaveType | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [query, setQuery] = useState("");
  const visible = items.filter(i=>`${i.name} ${i.code}`.toLowerCase().includes(query.toLowerCase()));

  const editingItem = editingId
    ? (items.find((item) => item.id === editingId) ?? null)
    : null;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await leaveService.manageTypes());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm());
    setModal(false);
  };

  const startEdit = (item: LeaveType) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      code: item.code,
      daysPerYear: item.daysPerYear,
      paid: item.paid,
      status: item.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    });
    setError("");
    setModal(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload: LeaveTypePayload = {
        ...form,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        daysPerYear: Number(form.daysPerYear),
      };

      if (editingId) {
        await leaveService.updateType(editingId, payload);
      } else {
        await leaveService.createType(payload);
      }

      resetForm();
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (item: LeaveType) => {
    setError("");
    try {
      await leaveService.changeTypeStatus(
        item.id,
        item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      );
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    setSaving(true);
    setError("");
    try {
      await leaveService.deleteType(deleteTarget.id);
      if (editingId === deleteTarget.id) {
        resetForm();
      }
      setDeleteTarget(null);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Leave Types"
        description="Admin and HR can add, edit, activate, deactivate and safely delete Casual, Sick, Earned and other leave types. Active types appear in the employee Apply Leave form."
        actions={<button className="btn-primary" onClick={()=>{resetForm();setError("");setModal(true);}}><Plus size={16}/>Add Leave Type</button>}
      />

      <ErrorAlert message={error} />

      <div className="mb-3 grid grid-cols-3 gap-2">{[["Total",items.length],["Paid",items.filter(i=>i.paid).length],["Unpaid",items.filter(i=>!i.paid).length]].map(([label,value])=><div key={label} className="card min-h-[65px] rounded-lg px-3 py-2"><div className="text-xs text-slate-500">{label}</div><div className="text-xl font-bold">{value}</div></div>)}</div>
      <input className="input mb-3" placeholder="Search leave types" value={query} onChange={e=>setQuery(e.target.value)}/>
      {modal && <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-4"><section role="dialog" aria-modal="true" aria-label="Leave type" className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="section-title">
              {editingId ? "Edit leave type" : "Add leave type"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Examples: Casual Leave (CL), Sick Leave (SL), Earned Leave (EL).
            </p>
          </div>

          {(
            <button type="button" className="btn-secondary" disabled={saving} onClick={resetForm}>
              <X size={16} /> Cancel
            </button>
          )}
        </div>

        <ErrorAlert message={error}/><form onSubmit={submit}>
          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="label">Leave name</span>
              <input
                className="input"
                required
                maxLength={100}
                placeholder="Casual Leave"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </label>

            <label>
              <span className="label">Code</span>
              <input
                className="input"
                required
                maxLength={30}
                placeholder="CL"
                value={form.code}
                onChange={(event) =>
                  setForm({ ...form, code: event.target.value.toUpperCase() })
                }
              />
            </label>

            <label>
              <span className="label">Annual days</span>
              <input
                className="input"
                required
                type="number"
                min="0"
                step="0.5"
                value={form.daysPerYear}
                onChange={(event) =>
                  setForm({ ...form, daysPerYear: Number(event.target.value) })
                }
              />
            </label>

            <label>
              <span className="label">Status</span>
              <select
                className="select"
                value={form.status}
                onChange={(event) =>
                  setForm({
                    ...form,
                    status: event.target.value as "ACTIVE" | "INACTIVE",
                  })
                }
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>

            <label className="flex min-h-[74px] items-end">
              <span className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={form.paid}
                  disabled={(editingItem?.requestCount ?? 0) > 0}
                  onChange={(event) =>
                    setForm({ ...form, paid: event.target.checked })
                  }
                />
                <span>
                  <span className="block text-sm font-bold text-slate-800 dark:text-slate-100">
                    Paid leave
                  </span>
                  <span className="text-xs text-slate-500">
                    {(editingItem?.requestCount ?? 0) > 0
                      ? "Locked because this type already has leave history."
                      : "Uncheck for unpaid/LOP leave."}
                  </span>
                </span>
              </span>
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              className="btn-primary"
              type="submit"
              disabled={saving || !form.name.trim() || !form.code.trim()}
            >
              {editingId ? <Edit3 size={16} /> : <Plus size={16} />}
              {saving
                ? "Saving…"
                : editingId
                  ? "Save changes"
                  : "Add leave type"}
            </button>
          </div>
        </form>
      </section></div>}

      <section className="card min-w-0 max-w-full overflow-hidden">
        {loading ? (
          <LoadingBlock label="Loading leave types…" />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No leave types configured"
            description="Add Casual Leave, Sick Leave, Earned Leave or your company's own leave policies using Add Leave Type."
          />
        ) : (
          <div className="max-w-full overflow-x-auto">
            <table className="table min-w-[880px]">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Leave type</th>
                  <th>Annual days</th>
                  <th>Pay</th>
                  <th>Status</th>
                  <th>Usage</th>
                  <th className="sticky right-0 z-10 bg-slate-50 text-right dark:bg-slate-900">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td className="font-black text-violet-700 dark:text-violet-300">
                      {item.code}
                    </td>
                    <td>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </div>
                    </td>
                    <td>{item.daysPerYear}</td>
                    <td>
                      <span
                        className={`badge ${
                          item.paid
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {item.paid ? "PAID" : "UNPAID"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {item.requestCount ?? 0} request(s)
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.balanceCount ?? 0} employee balance(s)
                      </div>
                    </td>
                    <td className="sticky right-0 z-[1] bg-white dark:bg-slate-900">
                      <div className="flex flex-nowrap justify-end gap-2">
                        <button
                          type="button"
                          className="icon-button"
                          title="Edit leave type"
                          onClick={() => startEdit(item)}
                        >
                          <Edit3 size={16} />
                        </button>

                        <button
                          type="button"
                          className={`icon-button ${
                            item.status === "ACTIVE"
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }`}
                          title={
                            item.status === "ACTIVE" ? "Deactivate" : "Activate"
                          }
                          onClick={() => void toggleStatus(item)}
                        >
                          {item.status === "ACTIVE" ? (
                            <PowerOff size={16} />
                          ) : (
                            <Power size={16} />
                          )}
                        </button>

                        <button
                          type="button"
                          className="icon-button text-rose-600"
                          title="Delete leave type"
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {deleteTarget && (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Delete {deleteTarget.name}?
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {deleteTarget.hardDeletable
                ? "This leave type has no consumed leave history, so it can be permanently deleted."
                : "This leave type already has leave history. It will be safely archived and removed from future leave selection without breaking old requests."}
            </p>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className="btn-secondary"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={saving}
                onClick={() => void confirmDelete()}
              >
                <Trash2 size={16} /> {saving ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
