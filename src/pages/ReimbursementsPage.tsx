import {
  Check,
  Download,
  ReceiptIndianRupee,
  Upload,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { employeeService } from "../services/employeeService";
import type { Reimbursement } from "../types";
import { money, shortDate } from "../utils/format";

const today = () => new Date().toISOString().slice(0, 10);

export default function ReimbursementsPage() {
  const { user } = useAuth();

  const canReview =
    user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER";

  const canMarkPaid = user?.role === "ADMIN" || user?.role === "HR";

  const [mine, setMine] = useState<Reimbursement[]>([]);
  const [pending, setPending] = useState<Reimbursement[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    expenseType: "Travel",
    amount: "",
    expenseDate: today(),
    description: "",
  });

  const receiptRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.allSettled([
        user?.employeeId
          ? employeeService.myReimbursements()
          : Promise.resolve([] as Reimbursement[]),
        canReview
          ? employeeService.pendingReimbursements()
          : Promise.resolve([] as Reimbursement[]),
      ]);

      if (results[0].status === "fulfilled") {
        setMine(results[0].value);
      }

      if (results[1].status === "fulfilled") {
        setPending(results[1].value);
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
  }, [user?.employeeId, canReview]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid reimbursement amount.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await employeeService.submitReimbursement({
        expenseType: form.expenseType,
        amount,
        expenseDate: form.expenseDate,
        description: form.description,
        receipt: receiptRef.current?.files?.[0] ?? null,
      });

      setForm({
        expenseType: "Travel",
        amount: "",
        expenseDate: today(),
        description: "",
      });

      if (receiptRef.current) {
        receiptRef.current.value = "";
      }

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSubmitting(false);
    }
  };

  const approve = async (row: Reimbursement) => {
    try {
      await employeeService.approveReimbursement(row.id);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const reject = async (row: Reimbursement) => {
    const reason = window.prompt("Rejection reason") ?? undefined;

    try {
      await employeeService.rejectReimbursement(row.id, reason);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const markPaid = async (row: Reimbursement) => {
    const reference = window.prompt("Payment / UTR reference");
    if (!reference?.trim()) return;

    try {
      await employeeService.markReimbursementPaid(row.id, reference.trim());
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Reimbursements"
        description="Submit employee expense claims and manage the approval/payment queue."
      />

      <ErrorAlert message={error} />

      {user?.employeeId && (
        <form
          className="card p-5 sm:p-6"
          onSubmit={(event) => void submit(event)}
        >
          <div className="mb-5 flex items-center gap-3">
            <div className="phase2-icon">
              <ReceiptIndianRupee size={19} />
            </div>
            <div>
              <h2 className="section-title">New reimbursement</h2>
              <p className="text-sm text-slate-500">
                Submit travel, food, internet, office, medical or other
                expenses.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label>
              <span className="label">Expense type</span>
              <select
                className="select"
                value={form.expenseType}
                onChange={(event) =>
                  setForm({ ...form, expenseType: event.target.value })
                }
              >
                <option value="Travel">Travel</option>
                <option value="Food">Food</option>
                <option value="Internet">Internet</option>
                <option value="Office">Office</option>
                <option value="Medical">Medical</option>
                <option value="Other">Other</option>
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
              <span className="label">Expense date</span>
              <input
                required
                className="input"
                type="date"
                value={form.expenseDate}
                onChange={(event) =>
                  setForm({ ...form, expenseDate: event.target.value })
                }
              />
            </label>

            <label>
              <span className="label">Receipt</span>
              <input
                ref={receiptRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="phase2-file-input"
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
            <Upload size={16} />
            {submitting ? "Submitting..." : "Submit reimbursement"}
          </button>
        </form>
      )}

      {canReview && (
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="section-title">Approval queue</h2>
            <span className="text-sm font-semibold text-slate-500">
              {pending.length} pending
            </span>
          </div>

          {loading ? (
            <LoadingBlock />
          ) : pending.length === 0 ? (
            <EmptyState title="No pending reimbursements" />
          ) : (
            <div className="table-shell overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-4">Employee</th>
                    <th className="px-5 py-4">Expense</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Amount</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((row) => (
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
                        <p className="font-semibold">{row.expenseType}</p>
                        <p className="max-w-[260px] truncate text-xs text-slate-500">
                          {row.description || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        {shortDate(row.expenseDate)}
                      </td>
                      <td className="px-5 py-4 font-bold">
                        {money(row.amount)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {row.receiptUrl && (
                            <button
                              type="button"
                              className="icon-button"
                              title="Download receipt"
                              onClick={() =>
                                void employeeService.downloadReimbursementReceipt(
                                  row.id,
                                )
                              }
                            >
                              <Download size={16} />
                            </button>
                          )}

                          {[
                            "SUBMITTED",
                            "REQUESTED",
                            "PENDING",
                            "PENDING_MANAGER",
                          ].includes(row.status?.toUpperCase()) ? (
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
                            </>
                          ) : null}

                          {canMarkPaid &&
                            row.status?.toUpperCase() === "APPROVED" && (
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => void markPaid(row)}
                              >
                                <WalletCards size={15} />
                                Mark paid
                              </button>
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
          <h2 className="mb-3 section-title">My reimbursement history</h2>

          {loading ? (
            <LoadingBlock />
          ) : mine.length === 0 ? (
            <EmptyState title="No reimbursements yet" />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {mine.map((row) => (
                <article key={row.id} className="card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-violet-600">
                        {row.expenseType}
                      </p>
                      <h3 className="mt-1 text-xl font-black">
                        {money(row.amount)}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Expense {shortDate(row.expenseDate)}
                      </p>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>

                  {row.description && (
                    <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                      {row.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <span className="text-xs text-slate-500">
                      Requested {shortDate(row.createdAt?.slice(0, 10))}
                    </span>

                    {row.receiptUrl && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          void employeeService.downloadReimbursementReceipt(
                            row.id,
                          )
                        }
                      >
                        <Download size={15} />
                        Receipt
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
