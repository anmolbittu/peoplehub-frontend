import {
  BadgeCheck,
  Banknote,
  CheckCheck,
  Download,
  LockKeyhole,
  Mail,
  RefreshCcw,
  Search,
  ShieldCheck,
  TriangleAlert,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ActionDialog } from "../components/ActionDialog";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { PayrollCalculationScope } from "../components/PayrollCalculationScope";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { payrollService } from "../services/payrollService";
import type {
  PayrollCalculationResult,
  PayrollDashboard,
  PayrollReadiness,
  PayrollRecord,
  PayrollRun,
} from "../types";
import { money } from "../utils/format";

const monthValue = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

export default function PayrollPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const isAdmin = user?.role === "ADMIN";
  const [dashboard, setDashboard] = useState<PayrollDashboard | null>(null);
  const [readiness, setReadiness] = useState<PayrollReadiness | null>(null);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [selectedRun, setSelectedRun] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<PayrollRecord | null>(
    null,
  );
  const [emailRecord, setEmailRecord] = useState<PayrollRecord | null>(null);
  const [draftToDelete, setDraftToDelete] = useState<PayrollRecord | null>(
    null,
  );
  const [recalculationTarget, setRecalculationTarget] =
    useState<PayrollRecord | null>(null);
  const [sendWorkEmail, setSendWorkEmail] = useState(true);
  const [sendPersonalEmail, setSendPersonalEmail] = useState(true);
  const [payMonth, setPayMonth] = useState(monthValue());
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadManagement = async (preferredRun?: number | null) => {
    setError("");
    try {
      const [dash, runData, ready] = await Promise.all([
        payrollService.dashboard(),
        payrollService.runs(),
        payrollService.readiness(payMonth),
      ]);
      setDashboard(dash);
      setRuns(runData);
      setReadiness(ready);

      // Payroll rows may be deleted directly from the test database while this
      // page is still open. Never keep a stale selectedRun id after refresh.
      const availableRunIds = new Set(runData.map((run) => run.id));
      const validPreferredRun =
        preferredRun != null && availableRunIds.has(preferredRun)
          ? preferredRun
          : null;
      const validSelectedRun =
        selectedRun != null && availableRunIds.has(selectedRun)
          ? selectedRun
          : null;
      const id =
        validPreferredRun ?? validSelectedRun ?? runData[0]?.id ?? null;

      setSelectedRun(id);
      setSelectedIds([]);
      setSelectedRecord(null);

      if (id == null) {
        setRecords([]);
        return;
      }

      setRecords(await payrollService.records(id));
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const loadEmployee = async () => {
    try {
      setRecords(await payrollService.mine());
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canManage) void loadManagement();
    else void loadEmployee();
  }, [canManage]);
  useEffect(() => {
    if (canManage)
      payrollService
        .readiness(payMonth)
        .then(setReadiness)
        .catch(() => undefined);
  }, [payMonth, canManage]);

  const calculationCompleted = async (result: PayrollCalculationResult) => {
    setMessage(
      `Payroll calculation completed: ${result.calculatedEmployees} calculated, ${result.recalculatedEmployees} recalculated, ${result.skippedEmployees} skipped.`,
    );
    setNotes("");
    await loadManagement(result.run.id);
  };

  const recalculateEmployee = async (record: PayrollRecord) => {
    setRecalculationTarget(null);
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await payrollService.calculate({
        payMonth: record.payMonth,
        scope: "EMPLOYEES",
        employeeIds: [record.employeeId],
        departmentIds: [],
        excludedEmployeeIds: [],
        calculationMode: "FORCE_SELECTED",
        notes: `Employee recalculation: ${record.employeeCode}`,
      });

      await calculationCompleted(result);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setBusy(false);
    }
  };

  const openRun = async (id: number) => {
    setSelectedRun(id);
    setSelectedIds([]);
    setSelectedRecord(null);
    setError("");
    try {
      setRecords(await payrollService.records(id));
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const refresh = async () => {
    if (canManage) await loadManagement(selectedRun);
    else await loadEmployee();
  };
  const idsForAction = () => (selectedIds.length ? selectedIds : undefined);

  const runBulk = async (
    label: string,
    action: () => Promise<{
      succeeded: number;
      skipped: number;
      messages: string[];
    }>,
  ) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      setMessage(
        `${label}: ${result.succeeded} succeeded${result.skipped ? `, ${result.skipped} skipped` : ""}.${result.messages[0] ? ` ${result.messages[0]}` : ""}`,
      );
      await refresh();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const runOne = async (label: string, action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(`${label} completed.`);
      await refresh();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setBusy(false);
    }
  };

  const openEmailDialog = (record: PayrollRecord) => {
    setEmailRecord(record);
    setSendWorkEmail(Boolean(record.officialEmail));
    setSendPersonalEmail(Boolean(record.personalEmail));
  };

  const sendOnePayslip = async () => {
    if (!emailRecord || (!sendWorkEmail && !sendPersonalEmail)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await payrollService.emailPayslip(
        emailRecord.id,
        sendWorkEmail,
        sendPersonalEmail,
      );
      setMessage(
        `Payslip email for ${emailRecord.employeeName}: ${result.message ?? "completed"}.`,
      );
      setEmailRecord(null);
      await refresh();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      `${r.employeeName} ${r.employeeCode} ${r.departmentName ?? ""} ${r.workflowStatus}`
        .toLowerCase()
        .includes(q),
    );
  }, [records, search]);

  const allVisibleSelected =
    filtered.length > 0 &&
    filtered.every((record) => selectedIds.includes(record.id));
  const toggleAll = () =>
    setSelectedIds(
      allVisibleSelected
        ? selectedIds.filter((id) => !filtered.some((r) => r.id === id))
        : Array.from(new Set([...selectedIds, ...filtered.map((r) => r.id)])),
    );

  if (loading) return <LoadingBlock label="Loading payroll…" />;

  if (!canManage)
    return (
      <div>
        <PageHeader
          title="My Payslips"
          description="View your day-based monthly payroll and download payslips."
        />
        <ErrorAlert message={error} />
        {records.length === 0 ? (
          <EmptyState title="No payslips yet" />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {records.map((record) => (
              <EmployeePayslipCard
                key={record.id}
                record={record}
                onDownload={() =>
                  payrollService.downloadPayslipPdf(
                    record.id,
                    `payslip-${record.employeeCode}-${record.payMonth.slice(0, 7)}.pdf`,
                  )
                }
              />
            ))}
          </div>
        )}
      </div>
    );

  return (
    <div>
      <PageHeader
        title="Payroll"
        description="Check readiness, calculate by payable days, confirm, approve, record payment, email payslips and lock the month."
      />
      <ErrorAlert message={error} />
      {message && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          {message}
        </div>
      )}

      {dashboard && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Metric label="Gross Pay" value={money(dashboard.summary.grossPay)} />
          <Metric
            label="Deductions"
            value={money(dashboard.summary.deductions)}
          />
          <Metric label="Net Pay" value={money(dashboard.summary.netPayroll)} />
          <Metric label="CTC" value={money(dashboard.summary.ctc)} />
          <Metric
            label="Pending Reimbursements"
            value={money(dashboard.summary.pendingReimbursementAmount)}
            hint={`${dashboard.summary.pendingReimbursements} request(s)`}
          />
        </div>
      )}

      <section className="card mb-6 p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="section-title">Payroll readiness · {payMonth}</h2>
            <p className="text-sm text-slate-500">
              Contract and Salary & CTC are required. Bank/statutory gaps are
              shown before payment.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              payrollService
                .readiness(payMonth)
                .then(setReadiness)
                .catch((e) => setError(apiErrorMessage(e)))
            }
          >
            <RefreshCcw size={16} />
            Refresh
          </button>
        </div>
        {readiness && (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <SmallMetric label="Active" value={readiness.activeEmployees} />
              <SmallMetric label="Ready" value={readiness.readyEmployees} />
              <SmallMetric label="Blocked" value={readiness.blockedEmployees} />
              <SmallMetric
                label="Warnings"
                value={readiness.warningEmployees}
              />
            </div>
            {readiness.issues.length > 0 && (
              <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
                {readiness.issues.map((issue, i) => (
                  <div
                    key={`${issue.employeeId}-${issue.code}-${i}`}
                    className={`rounded-xl border px-3 py-2 text-sm ${issue.severity === "BLOCKER" ? "border-rose-200 bg-rose-50" : "border-amber-200 bg-amber-50"}`}
                  >
                    <div className="flex gap-2">
                      <TriangleAlert size={16} className="mt-0.5 shrink-0" />
                      <div>
                        <b>
                          {issue.employeeName} · {issue.employeeCode}
                        </b>
                        <p>{issue.message}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <PayrollCalculationScope
        payMonth={payMonth}
        notes={notes}
        disabled={busy}
        onPayMonthChange={setPayMonth}
        onNotesChange={setNotes}
        onCalculated={calculationCompleted}
      />

      <section className="mb-5 flex gap-3 overflow-x-auto pb-2">
        {runs.map((run) => (
          <button
            key={run.id}
            type="button"
            onClick={() => void openRun(run.id)}
            className={`card min-w-64 p-4 text-left ${selectedRun === run.id ? "ring-2 ring-violet-500" : ""}`}
          >
            <div className="flex justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-violet-600">
                  {run.payMonth.slice(0, 7)}
                </p>
                <p className="mt-1 text-lg font-black">
                  {run.recordCount}/
                  {run.expectedEmployeeCount || run.recordCount} employees
                </p>
              </div>
              <StatusBadge status={run.status} />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Remaining {run.remainingEmployeeCount ?? 0} · Needs recalculation{" "}
              {run.needsRecalculationCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Confirmed {run.confirmedCount} · Approved {run.approvedCount} ·
              Paid {run.paidCount} · Locked {run.lockedCount}
            </p>
          </button>
        ))}
      </section>

      {selectedRun && (
        <section className="card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">Payroll records</h2>
              <p className="text-sm text-slate-500">
                {selectedIds.length
                  ? `${selectedIds.length} selected`
                  : "No selection = action applies to all eligible employees"}
              </p>
            </div>
            <label className="relative w-full sm:w-80">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee…"
              />
            </label>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            <button
              className="btn-secondary"
              disabled={busy}
              onClick={() =>
                void runBulk("Confirm", () =>
                  payrollService.bulkConfirm(selectedRun, idsForAction()),
                )
              }
            >
              <CheckCheck size={16} />
              Confirm {selectedIds.length ? "Selected" : "All"}
            </button>
            {isAdmin && (
              <button
                className="btn-secondary"
                disabled={busy}
                onClick={() =>
                  void runBulk("Approve", () =>
                    payrollService.bulkApprove(selectedRun, idsForAction()),
                  )
                }
              >
                <ShieldCheck size={16} />
                Approve {selectedIds.length ? "Selected" : "All"}
              </button>
            )}
            {isAdmin && (
              <div className="flex min-w-[310px] flex-1 gap-2 sm:flex-none">
                <input
                  className="input"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Batch payment / bank reference"
                />
                <button
                  className="btn-primary whitespace-nowrap"
                  disabled={busy || !paymentReference.trim()}
                  onClick={() =>
                    void runBulk("Pay", () =>
                      payrollService.bulkPay(
                        selectedRun,
                        paymentReference.trim(),
                        idsForAction(),
                      ),
                    )
                  }
                >
                  <Banknote size={16} />
                  Pay {selectedIds.length ? "Selected" : "All"}
                </button>
              </div>
            )}
            <button
              className="btn-secondary"
              disabled={busy}
              onClick={() =>
                void runBulk("Email payslips", () =>
                  payrollService.bulkEmail(selectedRun, idsForAction()),
                )
              }
            >
              <Mail size={16} />
              Email {selectedIds.length ? "Selected" : "All"}
            </button>
            {isAdmin && (
              <button
                className="btn-secondary"
                disabled={busy}
                onClick={() =>
                  void runBulk("Lock", () =>
                    payrollService.bulkLock(selectedRun, idsForAction()),
                  )
                }
              >
                <LockKeyhole size={16} />
                Lock {selectedIds.length ? "Selected" : "All"}
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="No payroll records" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1500px] text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAll}
                      />
                    </th>
                    <th className="px-3 py-3">Employee</th>
                    <th className="px-3 py-3">Days</th>
                    <th className="px-3 py-3">Payable Basic</th>
                    <th className="px-3 py-3">Gross</th>
                    <th className="px-3 py-3">Deductions</th>
                    <th className="px-3 py-3">Loan Recovery</th>
                    <th className="px-3 py-3">Net Pay</th>
                    <th className="px-3 py-3">CTC</th>
                    <th className="px-3 py-3">Pending Reimb.</th>
                    <th className="px-3 py-3">Workflow</th>
                    <th className="px-3 py-3">Email</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((record) => (
                    <tr key={record.id} className="table-row">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(record.id)}
                          onChange={() =>
                            setSelectedIds((ids) =>
                              ids.includes(record.id)
                                ? ids.filter((id) => id !== record.id)
                                : [...ids, record.id],
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-3">
                        <button
                          className="text-left"
                          onClick={() => setSelectedRecord(record)}
                        >
                          <p className="font-bold">{record.employeeName}</p>
                          <p className="text-xs text-slate-500">
                            {record.employeeCode} ·{" "}
                            {record.departmentName ?? "Unassigned"}
                          </p>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <b>{record.paidDays}</b> / {record.payrollDays}
                        <p className="text-xs text-slate-500">
                          LOP {record.lopDays}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <b>{money(record.basicSalary)}</b>
                        <p className="text-xs text-slate-500">
                          Contract {money(record.actualBasicSalary)}
                        </p>
                      </td>
                      <td className="px-3 py-3">{money(record.grossSalary)}</td>
                      <td className="px-3 py-3">
                        {money(record.totalDeductions)}
                      </td>
                      <td className="px-3 py-3">
                        {money(record.loanDeduction)}
                      </td>
                      <td className="px-3 py-3 font-black">
                        {money(record.netSalary)}
                      </td>
                      <td className="px-3 py-3">{money(record.monthlyCtc)}</td>
                      <td className="px-3 py-3">
                        {money(record.pendingReimbursementAmount)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          status={
                            record.needsRecalculation
                              ? "NEEDS_RECALCULATION"
                              : record.workflowStatus
                          }
                        />
                        {record.needsRecalculation &&
                          record.recalculationReason && (
                            <p
                              className="mt-1 max-w-52 text-xs text-amber-700"
                              title={record.recalculationReason}
                            >
                              {record.recalculationReason}
                            </p>
                          )}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <p>Work: {record.workEmailStatus ?? "—"}</p>
                        <p>Personal: {record.personalEmailStatus ?? "—"}</p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1">
                          {record.needsRecalculation &&
                            ["DRAFT", "CALCULATED", "REVIEW"].includes(
                              record.workflowStatus,
                            ) && (
                              <button
                                className="icon-button text-amber-600"
                                title={`Recalculate: ${record.recalculationReason ?? "payroll source changed"}`}
                                disabled={busy}
                                onClick={() => setRecalculationTarget(record)}
                              >
                                <RefreshCcw size={16} />
                              </button>
                            )}
                          {["DRAFT", "CALCULATED", "REVIEW"].includes(
                            record.workflowStatus,
                          ) && (
                            <button
                              className="icon-button"
                              title="Confirm employee payroll"
                              disabled={busy}
                              onClick={() =>
                                void runOne(
                                  `Confirmed ${record.employeeName}`,
                                  () => payrollService.confirm(record.id),
                                )
                              }
                            >
                              <CheckCheck size={16} />
                            </button>
                          )}

                          {isAdmin && record.workflowStatus === "CONFIRMED" && (
                            <button
                              className="icon-button"
                              title="Approve employee payroll"
                              disabled={busy}
                              onClick={() =>
                                void runOne(
                                  `Approved ${record.employeeName}`,
                                  () => payrollService.approve(record.id),
                                )
                              }
                            >
                              <ShieldCheck size={16} />
                            </button>
                          )}

                          {isAdmin &&
                            ["APPROVED", "CONFIRMED"].includes(
                              record.workflowStatus,
                            ) && (
                              <button
                                className="icon-button"
                                title="Mark employee paid"
                                disabled={busy}
                                onClick={() => {
                                  if (!paymentReference.trim()) {
                                    setError(
                                      "Enter a payment / bank reference in the payroll action bar before marking an employee paid.",
                                    );
                                    return;
                                  }
                                  void runOne(
                                    `Paid ${record.employeeName}`,
                                    () =>
                                      payrollService.markPaid(
                                        record.id,
                                        `${paymentReference.trim()}-${record.employeeCode}`,
                                      ),
                                  );
                                }}
                              >
                                <Banknote size={16} />
                              </button>
                            )}

                          <button
                            className="icon-button"
                            title={
                              !record.officialEmail && !record.personalEmail
                                ? "No employee email address"
                                : ["APPROVED", "PAID", "LOCKED"].includes(
                                      record.workflowStatus,
                                    )
                                  ? "Send payslip email"
                                  : "Approve payroll before sending email"
                            }
                            disabled={
                              busy ||
                              (!record.officialEmail &&
                                !record.personalEmail) ||
                              !["APPROVED", "PAID", "LOCKED"].includes(
                                record.workflowStatus,
                              )
                            }
                            onClick={() => openEmailDialog(record)}
                          >
                            <Mail size={16} />
                          </button>

                          {isAdmin && record.workflowStatus === "PAID" && (
                            <button
                              className="icon-button"
                              title="Lock employee payroll"
                              disabled={busy}
                              onClick={() =>
                                void runOne(
                                  `Locked ${record.employeeName}`,
                                  () => payrollService.lock(record.id),
                                )
                              }
                            >
                              <LockKeyhole size={16} />
                            </button>
                          )}

                          <button
                            className="icon-button"
                            title="Download payslip"
                            onClick={() =>
                              void payrollService
                                .downloadPayslipPdf(
                                  record.id,
                                  `payslip-${record.employeeCode}-${record.payMonth.slice(0, 7)}.pdf`,
                                )
                                .catch((e) => setError(apiErrorMessage(e)))
                            }
                          >
                            <Download size={16} />
                          </button>

                          {["DRAFT", "CALCULATED"].includes(
                            record.workflowStatus,
                          ) && (
                            <button
                              className="icon-button"
                              title="Delete calculated draft"
                              disabled={busy}
                              onClick={() => setDraftToDelete(record)}
                            >
                              <Trash2 size={16} />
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

      {emailRecord && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4"
          onClick={() => setEmailRecord(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-950"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5">
              <h2 className="text-xl font-black">Send payslip</h2>
              <p className="mt-1 text-sm text-slate-500">
                {emailRecord.employeeName} · {emailRecord.employeeCode} ·{" "}
                {emailRecord.payMonth.slice(0, 7)}
              </p>
            </div>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-3 rounded-2xl border p-4 ${emailRecord.officialEmail ? "cursor-pointer border-slate-200 dark:border-slate-700" : "border-slate-100 opacity-60 dark:border-slate-800"}`}
              >
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  checked={sendWorkEmail}
                  disabled={!emailRecord.officialEmail}
                  onChange={(event) => setSendWorkEmail(event.target.checked)}
                />
                <div>
                  <p className="font-bold">Work email</p>
                  <p className="text-sm text-slate-500">
                    {emailRecord.officialEmail ?? "Not available"}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Previous status: {emailRecord.workEmailStatus ?? "Not sent"}
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 rounded-2xl border p-4 ${emailRecord.personalEmail ? "cursor-pointer border-slate-200 dark:border-slate-700" : "border-slate-100 opacity-60 dark:border-slate-800"}`}
              >
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  checked={sendPersonalEmail}
                  disabled={!emailRecord.personalEmail}
                  onChange={(event) =>
                    setSendPersonalEmail(event.target.checked)
                  }
                />
                <div>
                  <p className="font-bold">Personal email</p>
                  <p className="text-sm text-slate-500">
                    {emailRecord.personalEmail ?? "Not available"}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Previous status:{" "}
                    {emailRecord.personalEmailStatus ?? "Not sent"}
                  </p>
                </div>
              </label>
            </div>

            {emailRecord.officialEmail &&
              emailRecord.personalEmail &&
              emailRecord.officialEmail.toLowerCase() ===
                emailRecord.personalEmail.toLowerCase() && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Both entries use the same address. Iiiqbets HRMS sends only
                  one email and marks the duplicate as skipped.
                </p>
              )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEmailRecord(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={busy || (!sendWorkEmail && !sendPersonalEmail)}
                onClick={() => void sendOnePayslip()}
              >
                <Mail size={16} />
                {busy ? "Sending…" : "Send Email"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ActionDialog
        open={Boolean(recalculationTarget)}
        title={
          recalculationTarget
            ? `Recalculate ${recalculationTarget.employeeName}?`
            : "Recalculate payroll?"
        }
        description={
          recalculationTarget
            ? `This replaces the current unapproved payroll calculation for ${recalculationTarget.employeeCode} using the latest attendance, leave, salary, allowance/deduction, loan, reimbursement, encashment and tax inputs.${
                recalculationTarget.recalculationReason
                  ? ` Reason: ${recalculationTarget.recalculationReason}`
                  : ""
              }`
            : undefined
        }
        confirmLabel="Recalculate payroll"
        tone="primary"
        busy={busy}
        onCancel={() => setRecalculationTarget(null)}
        onConfirm={() => {
          if (!recalculationTarget) return;
          void recalculateEmployee(recalculationTarget);
        }}
      />

      <ActionDialog
        open={Boolean(draftToDelete)}
        title="Delete payroll draft?"
        description={
          draftToDelete
            ? `${draftToDelete.employeeName} · ${draftToDelete.employeeCode} · ${draftToDelete.payMonth.slice(0, 7)}. This deletes only the calculated draft so it can be calculated again.`
            : undefined
        }
        confirmLabel="Delete draft"
        tone="danger"
        busy={busy}
        onCancel={() => setDraftToDelete(null)}
        onConfirm={() => {
          if (!draftToDelete) return;

          const record = draftToDelete;
          setDraftToDelete(null);

          void runOne(`Deleted ${record.employeeName} payroll draft`, () =>
            payrollService.removeDraft(record.id),
          );
        }}
      />

      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
          onClick={() => setSelectedRecord(null)}
        >
          <aside
            className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl dark:bg-slate-950"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">
                  {selectedRecord.employeeName}
                </h2>
                <p className="text-sm text-slate-500">
                  {selectedRecord.employeeCode} ·{" "}
                  {selectedRecord.payMonth.slice(0, 7)}
                </p>
              </div>
              <button
                className="btn-secondary"
                onClick={() => setSelectedRecord(null)}
              >
                Close
              </button>
            </div>
            <RecordDetails record={selectedRecord} />
          </aside>
        </div>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="card p-5">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-black">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
function SmallMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900">
      <p className="text-xs font-bold uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-black">{value}</p>
    </div>
  );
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
          <Detail label="PAN" value={record.pan ?? "—"} />
          <Detail label="UAN" value={record.uan ?? "—"} />
          <Detail label="PF Member ID" value={record.pfMemberId ?? "—"} />
          <Detail label="ESI IP" value={record.esiIpNumber ?? "—"} />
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
