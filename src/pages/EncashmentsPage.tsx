import { BadgeIndianRupee, Check, Coins, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { employeeService } from "../services/employeeService";
import type { PayrollAdjustment } from "../types";
import { money, shortDate } from "../utils/format";

const today = () => new Date().toISOString().slice(0, 10);

export default function EncashmentsPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";

  const [mine, setMine] = useState<PayrollAdjustment[]>([]);
  const [all, setAll] = useState<PayrollAdjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    adjustmentType: "LEAVE_ENCASHMENT" as
      "LEAVE_ENCASHMENT" | "BONUS_ENCASHMENT",
    allowanceOn: today(),
    title: "",
    description: "",
    amount: "",
  });

  const load = async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.allSettled([
        user?.employeeId
          ? employeeService.myEncashments()
          : Promise.resolve([] as PayrollAdjustment[]),
        canManage
          ? employeeService.allEncashments()
          : Promise.resolve([] as PayrollAdjustment[]),
      ]);

      if (results[0].status === "fulfilled") {
        setMine(results[0].value);
      }

      if (results[1].status === "fulfilled") {
        setAll(results[1].value);
      }

      const rejected = results.find((result) => result.status === "rejected");

      if (rejected?.status === "rejected") {
        throw rejected.reason;
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.employeeId, canManage]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid encashment amount.");
      return;
    }

    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await employeeService.createEncashment({
        adjustmentType: form.adjustmentType,
        allowanceOn: form.allowanceOn,
        title: form.title.trim(),
        description: form.description,
        amount,
      });

      setForm({
        adjustmentType: "LEAVE_ENCASHMENT",
        allowanceOn: today(),
        title: "",
        description: "",
        amount: "",
      });

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSubmitting(false);
    }
  };

  const approve = async (row: PayrollAdjustment) => {
    try {
      await employeeService.approveEncashment(row.id);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const reject = async (row: PayrollAdjustment) => {
    const reason = window.prompt("Rejection reason") ?? undefined;

    try {
      await employeeService.rejectEncashment(row.id, reason);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const remove = async (row: PayrollAdjustment) => {
    if (!window.confirm("Delete this requested encashment?")) return;

    try {
      await employeeService.deleteEncashment(row.id);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Encashments"
        description="Request leave or bonus encashment and manage HR approval before payroll."
      />

      <ErrorAlert message={error} />

      {user?.employeeId && (
        <form
          className="card p-5 sm:p-6"
          onSubmit={(event) => void submit(event)}
        >
          <div className="mb-5 flex items-center gap-3">
            <div className="phase2-icon">
              <Coins size={19} />
            </div>
            <div>
              <h2 className="section-title">New encashment request</h2>
              <p className="text-sm text-slate-500">
                Create a leave encashment or bonus encashment request.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label>
              <span className="label">Encashment type</span>
              <select
                className="select"
                value={form.adjustmentType}
                onChange={(event) =>
                  setForm({
                    ...form,
                    adjustmentType: event.target.value as
                      "LEAVE_ENCASHMENT" | "BONUS_ENCASHMENT",
                  })
                }
              >
                <option value="LEAVE_ENCASHMENT">Leave Encashment</option>
                <option value="BONUS_ENCASHMENT">Bonus Encashment</option>
              </select>
            </label>

            <label>
              <span className="label">Amount</span>
              <input
                required
                className="input"
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
              />
            </label>

            <label>
              <span className="label">Payroll / allowance date</span>
              <input
                required
                className="input"
                type="date"
                value={form.allowanceOn}
                onChange={(event) =>
                  setForm({ ...form, allowanceOn: event.target.value })
                }
              />
            </label>

            <label>
              <span className="label">Title</span>
              <input
                required
                className="input"
                value={form.title}
                placeholder="Example: 5 days leave encashment"
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />
            </label>
          </div>

          <label className="mt-4 block">
            <span className="label">Description</span>
            <textarea
              className="input min-h-24"
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
            />
          </label>

          <button className="btn-primary mt-5" disabled={submitting}>
            <BadgeIndianRupee size={16} />
            {submitting ? "Submitting..." : "Submit encashment"}
          </button>
        </form>
      )}

      {canManage && (
        <section className="mt-6">
          <h2 className="mb-3 section-title">HR encashment queue</h2>

          {loading ? (
            <LoadingBlock />
          ) : all.length === 0 ? (
            <EmptyState title="No encashment requests" />
          ) : (
            <div className="table-shell overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-4">Employee</th>
                    <th className="px-5 py-4">Type</th>
                    <th className="px-5 py-4">Title</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Amount</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {all.map((row) => (
                    <tr key={row.id} className="table-row">
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-800 dark:text-slate-100">
                          {row.employeeName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.employeeCode}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        {row.adjustmentType === "LEAVE_ENCASHMENT"
                          ? "Leave Encashment"
                          : "Bonus Encashment"}
                      </td>
                      <td className="px-5 py-4">{row.title}</td>
                      <td className="px-5 py-4">
                        {shortDate(row.allowanceOn)}
                      </td>
                      <td className="px-5 py-4 font-bold">
                        {money(row.amount)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {row.status === "REQUESTED" && (
                            <>
                              <button
                                type="button"
                                className="icon-button text-emerald-600"
                                title="Approve"
                                onClick={() => void approve(row)}
                              >
                                <Check size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-button text-rose-600"
                                title="Reject"
                                onClick={() => void reject(row)}
                              >
                                <X size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-button text-rose-600"
                                title="Delete requested encashment"
                                onClick={() => void remove(row)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {user?.employeeId && (
        <section className="mt-6">
          <h2 className="mb-3 section-title">My encashment history</h2>

          {loading ? (
            <LoadingBlock />
          ) : mine.length === 0 ? (
            <EmptyState title="No encashment requests yet" />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {mine.map((row) => (
                <article key={row.id} className="card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-violet-600">
                        {row.adjustmentType === "LEAVE_ENCASHMENT"
                          ? "Leave Encashment"
                          : "Bonus Encashment"}
                      </p>
                      <h3 className="mt-1 font-black">{row.title}</h3>
                      <p className="mt-1 text-xl font-black">
                        {money(row.amount)}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {shortDate(row.allowanceOn)}
                      </p>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>

                  {row.description && (
                    <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                      {row.description}
                    </p>
                  )}

                  {row.status === "REQUESTED" && (
                    <div className="mt-4 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
                      <button
                        type="button"
                        className="btn-secondary text-rose-600"
                        onClick={() => void remove(row)}
                      >
                        <Trash2 size={15} />
                        Delete request
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
