import {
  Check,
  Download,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Power,
  PowerOff,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { contractService } from "../services/contractService";
import { employeeService } from "../services/employeeService";
import type {
  EmployeeContract,
  PayrollAdjustment,
  Reimbursement,
  SalaryItem,
  SalaryStructure,
} from "../types";
import { money, shortDate } from "../utils/format";
import { ErrorAlert, LoadingBlock } from "./Feedback";
import { StatusBadge } from "./StatusBadge";

type AdjustmentTab = "REIMBURSEMENTS" | "ENCASHMENTS";

interface Props {
  employeeId: number;
  employeeName: string;
  employeeCode: string;
  currentSalary: SalaryStructure | null;
}

const today = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const conditionalLabel = (item: SalaryItem) => {
  if (item.percentage != null) return `${item.percentage}%`;
  return money(item.amount);
};

export function EmployeeCompensationPanel({
  employeeId,
  employeeName,
  employeeCode,
  currentSalary,
}: Props) {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const canApproveReimbursement = canManage || user?.role === "MANAGER";
  const self = user?.employeeId === employeeId;

  const [adjustmentTab, setAdjustmentTab] =
    useState<AdjustmentTab>("REIMBURSEMENTS");
  const [contracts, setContracts] = useState<EmployeeContract[]>([]);
  const [reimbursements, setReimbursements] = useState<Reimbursement[]>([]);
  const [encashments, setEncashments] = useState<PayrollAdjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reimbursementOpen, setReimbursementOpen] = useState(false);
  const [reimbursementForm, setReimbursementForm] = useState({
    expenseType: "Travel",
    amount: "",
    expenseDate: today(),
    description: "",
  });
  const receiptRef = useRef<HTMLInputElement>(null);

  const [encashmentOpen, setEncashmentOpen] = useState(false);
  const [encashmentForm, setEncashmentForm] = useState({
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
        contractService.forEmployee(employeeId),
        employeeService.reimbursements(employeeId),
        employeeService.encashments(employeeId),
      ]);
      if (results[0].status === "fulfilled") setContracts(results[0].value);
      if (results[1].status === "fulfilled")
        setReimbursements(results[1].value);
      if (results[2].status === "fulfilled") setEncashments(results[2].value);

      const failures = results.filter((result) => result.status === "rejected");
      if (failures.length === results.length) {
        throw (failures[0] as PromiseRejectedResult).reason;
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [employeeId]);

  const currentContract = useMemo(() => {
    const now = today();

    return (
      contracts.find(
        (contract) =>
          contract.status === "ACTIVE" &&
          contract.startDate <= now &&
          (!contract.endDate || contract.endDate >= now),
      ) ??
      contracts.find((contract) => contract.status === "ACTIVE") ??
      contracts[0] ??
      null
    );
  }, [contracts]);

  const changeContractStatus = async (
    contract: EmployeeContract,
    status: string,
  ) => {
    setError("");
    try {
      await contractService.changeStatus(contract.id, status);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const removeContract = async (contract: EmployeeContract) => {
    if (!window.confirm(`Delete the contract for ${employeeName}?`)) return;
    setError("");
    try {
      await contractService.remove(contract.id);
      setContracts((rows) => rows.filter((row) => row.id !== contract.id));
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const submitReimbursement = async () => {
    const amount = Number(reimbursementForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setError("");
    try {
      await employeeService.submitReimbursement({
        employeeId: canManage ? employeeId : undefined,
        expenseType: reimbursementForm.expenseType,
        amount,
        expenseDate: reimbursementForm.expenseDate,
        description: reimbursementForm.description,
        receipt: receiptRef.current?.files?.[0] ?? null,
      });
      setReimbursementForm({
        expenseType: "Travel",
        amount: "",
        expenseDate: today(),
        description: "",
      });
      if (receiptRef.current) receiptRef.current.value = "";
      setReimbursementOpen(false);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const reimbursementAction = async (
    row: Reimbursement,
    action: "approve" | "reject" | "paid",
  ) => {
    setError("");
    try {
      if (action === "approve")
        await employeeService.approveReimbursement(row.id);
      if (action === "reject")
        await employeeService.rejectReimbursement(
          row.id,
          window.prompt("Rejection reason") ?? undefined,
        );
      if (action === "paid") {
        const reference = window.prompt("Payment / UTR reference");
        if (!reference) return;
        await employeeService.markReimbursementPaid(row.id, reference);
      }
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const submitEncashment = async () => {
    const amount = Number(encashmentForm.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !encashmentForm.title.trim())
      return;
    setError("");
    try {
      await employeeService.createEncashment({
        employeeId: canManage ? employeeId : undefined,
        adjustmentType: encashmentForm.adjustmentType,
        allowanceOn: encashmentForm.allowanceOn,
        title: encashmentForm.title.trim(),
        description: encashmentForm.description,
        amount,
      });
      setEncashmentForm({
        adjustmentType: "LEAVE_ENCASHMENT",
        allowanceOn: today(),
        title: "",
        description: "",
        amount: "",
      });
      setEncashmentOpen(false);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const encashmentAction = async (
    row: PayrollAdjustment,
    action: "approve" | "reject" | "delete",
  ) => {
    setError("");
    try {
      if (action === "approve") await employeeService.approveEncashment(row.id);
      if (action === "reject")
        await employeeService.rejectEncashment(
          row.id,
          window.prompt("Rejection reason") ?? undefined,
        );
      if (action === "delete") {
        if (!window.confirm("Delete this requested encashment?")) return;
        await employeeService.deleteEncashment(row.id);
      }
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  if (loading) return <LoadingBlock label="Loading compensation details…" />;

  return (
    <div className="space-y-5">
      <ErrorAlert message={error} />

      <div className="grid gap-5 2xl:grid-cols-2">
        <section className="card min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-black text-slate-900 dark:text-white">
                Salary & CTC
              </h3>
              <p className="text-sm text-slate-500">
                Effective-dated monthly salary. Payroll prorates it by payable
                days, never hourly rate.
              </p>
            </div>
            {canManage && (
              <Link
                to={`/employees/${employeeId}/edit`}
                className="btn-secondary"
              >
                <Pencil size={15} />
                Salary revision
              </Link>
            )}
          </div>
          <SalaryTab
            currentSalary={currentSalary}
            employeeId={employeeId}
            canManage={canManage}
            compact
          />
        </section>

        <section className="card min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-black text-slate-900 dark:text-white">
                Contract
              </h3>
              <p className="text-sm text-slate-500">
                Contract details use the same Salary & Contract setup as Edit
                Employee.
              </p>
            </div>
            {canManage && (
              <Link
                to={`/employees/${employeeId}/edit?tab=salary`}
                className="btn-primary"
              >
                <Plus size={15} />
                New contract
              </Link>
            )}
          </div>

          {currentContract ? (
            <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-900/40 dark:bg-violet-950/20">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-violet-600">
                    Current / latest
                  </p>
                  <h4 className="mt-1 font-black">
                    {employeeName} · {employeeCode}
                  </h4>
                  <p className="mt-1 text-sm text-slate-500">
                    {currentContract.contractCode} ·{" "}
                    {typeLabel(currentContract.contractType)} ·{" "}
                    {typeLabel(currentContract.wageType)}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {shortDate(currentContract.startDate)}
                    {currentContract.endDate
                      ? ` → ${shortDate(currentContract.endDate)}`
                      : " → Open"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {typeLabel(currentContract.dailyCalculationMethod)}
                    {currentContract.dailyCalculationMethod ===
                      "WORKING_DAYS" &&
                    currentContract.workingDaysPerMonth != null
                      ? ` · ${currentContract.workingDaysPerMonth} days/month`
                      : ""}
                    {currentContract.hoursPerDay != null
                      ? ` · ${currentContract.hoursPerDay} hours/day`
                      : ""}
                  </p>
                </div>
                <StatusBadge status={currentContract.status} />
              </div>
            </div>
          ) : (
            <EmptyLine text="No contract is configured for this employee." />
          )}

          {contracts.length > 0 && (
            <div className="mt-4 space-y-2">
              {contracts.slice(0, 5).map((contract) => (
                <div
                  key={contract.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-bold">
                      {typeLabel(contract.contractType)} contract
                    </p>
                    <p className="text-xs text-slate-500">
                      {shortDate(contract.startDate)}
                      {contract.endDate
                        ? ` – ${shortDate(contract.endDate)}`
                        : " – Open"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={contract.status} />
                    {canManage && (
                      <Link
                        to={`/employees/${employeeId}/edit?tab=salary`}
                        className="icon-button"
                        title="Edit in employee Salary & Contract"
                      >
                        <Pencil size={15} />
                      </Link>
                    )}
                    {canManage && contract.status !== "ACTIVE" && (
                      <button
                        type="button"
                        className="icon-button text-emerald-600"
                        title="Activate"
                        onClick={() =>
                          void changeContractStatus(contract, "ACTIVE")
                        }
                      >
                        <Power size={15} />
                      </button>
                    )}
                    {canManage && contract.status === "ACTIVE" && (
                      <button
                        type="button"
                        className="icon-button text-amber-600"
                        title="Deactivate"
                        onClick={() =>
                          void changeContractStatus(contract, "INACTIVE")
                        }
                      >
                        <PowerOff size={15} />
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        className="icon-button text-rose-600"
                        title="Delete wrong contract"
                        onClick={() => void removeContract(contract)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap gap-2">
          <Tab
            active={adjustmentTab === "REIMBURSEMENTS"}
            onClick={() => setAdjustmentTab("REIMBURSEMENTS")}
          >
            Reimbursements ({reimbursements.length})
          </Tab>
          <Tab
            active={adjustmentTab === "ENCASHMENTS"}
            onClick={() => setAdjustmentTab("ENCASHMENTS")}
          >
            Encashments ({encashments.length})
          </Tab>
        </div>

        {adjustmentTab === "REIMBURSEMENTS" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-black">Reimbursements</h3>
                <p className="text-sm text-slate-500">
                  Expense requests are kept with the employee compensation
                  profile. Approved items can be paid or linked into payroll.
                </p>
              </div>
              {(self || canManage) && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setReimbursementOpen((value) => !value)}
                >
                  <Plus size={15} />
                  New reimbursement
                </button>
              )}
            </div>

            {reimbursementOpen && (self || canManage) && (
              <div className="rounded-3xl border border-slate-200 p-5 dark:border-slate-800">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Select
                    label="Expense type"
                    value={reimbursementForm.expenseType}
                    onChange={(value) =>
                      setReimbursementForm({
                        ...reimbursementForm,
                        expenseType: value,
                      })
                    }
                    options={[
                      ["Travel", "Travel"],
                      ["Food", "Food"],
                      ["Internet", "Internet"],
                      ["Office", "Office"],
                      ["Medical", "Medical"],
                      ["Other", "Other"],
                    ]}
                  />
                  <Field
                    label="Amount"
                    type="number"
                    value={reimbursementForm.amount}
                    onChange={(value) =>
                      setReimbursementForm({
                        ...reimbursementForm,
                        amount: value,
                      })
                    }
                  />
                  <Field
                    label="Expense date"
                    type="date"
                    value={reimbursementForm.expenseDate}
                    onChange={(value) =>
                      setReimbursementForm({
                        ...reimbursementForm,
                        expenseDate: value,
                      })
                    }
                  />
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
                    className="input min-h-20"
                    value={reimbursementForm.description}
                    onChange={(event) =>
                      setReimbursementForm({
                        ...reimbursementForm,
                        description: event.target.value,
                      })
                    }
                  />
                </label>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void submitReimbursement()}
                  >
                    <Upload size={15} />
                    Submit reimbursement
                  </button>
                </div>
              </div>
            )}

            {reimbursements.length === 0 ? (
              <EmptyLine text="No reimbursement history." />
            ) : (
              <div className="space-y-3">
                {reimbursements.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <strong>{row.expenseType}</strong>
                          <StatusBadge status={row.status} />
                        </div>
                        <p className="mt-1 text-sm text-slate-500">
                          {shortDate(row.expenseDate)} ·{" "}
                          {row.description || "No description"}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {row.paymentReference
                            ? `Payment ref: ${row.paymentReference}`
                            : "Not paid yet"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <strong className="text-lg">{money(row.amount)}</strong>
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
                            <Download size={15} />
                          </button>
                        )}
                        {canApproveReimbursement &&
                          row.status === "PENDING_MANAGER" && (
                            <>
                              <button
                                type="button"
                                className="icon-button text-emerald-600"
                                title="Approve"
                                onClick={() =>
                                  void reimbursementAction(row, "approve")
                                }
                              >
                                <Check size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-button text-rose-600"
                                title="Reject"
                                onClick={() =>
                                  void reimbursementAction(row, "reject")
                                }
                              >
                                <X size={15} />
                              </button>
                            </>
                          )}
                        {canManage && row.status === "APPROVED" && (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() =>
                              void reimbursementAction(row, "paid")
                            }
                          >
                            Mark paid
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {adjustmentTab === "ENCASHMENTS" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-black">Encashments</h3>
                <p className="text-sm text-slate-500">
                  Leave and bonus encashment requests become payroll earnings
                  after approval.
                </p>
              </div>
              {(self || canManage) && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setEncashmentOpen((value) => !value)}
                >
                  <Plus size={15} />
                  New encashment
                </button>
              )}
            </div>

            {encashmentOpen && (self || canManage) && (
              <div className="rounded-3xl border border-slate-200 p-5 dark:border-slate-800">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Select
                    label="Type"
                    value={encashmentForm.adjustmentType}
                    onChange={(value) =>
                      setEncashmentForm({
                        ...encashmentForm,
                        adjustmentType: value as
                          "LEAVE_ENCASHMENT" | "BONUS_ENCASHMENT",
                      })
                    }
                    options={[
                      ["LEAVE_ENCASHMENT", "Leave encashment"],
                      ["BONUS_ENCASHMENT", "Bonus encashment"],
                    ]}
                  />
                  <Field
                    label="Allowance on"
                    type="date"
                    value={encashmentForm.allowanceOn}
                    onChange={(value) =>
                      setEncashmentForm({
                        ...encashmentForm,
                        allowanceOn: value,
                      })
                    }
                  />
                  <Field
                    label="Title"
                    value={encashmentForm.title}
                    onChange={(value) =>
                      setEncashmentForm({ ...encashmentForm, title: value })
                    }
                  />
                  <Field
                    label="Amount"
                    type="number"
                    value={encashmentForm.amount}
                    onChange={(value) =>
                      setEncashmentForm({ ...encashmentForm, amount: value })
                    }
                  />
                </div>
                <label className="mt-4 block">
                  <span className="label">Description</span>
                  <textarea
                    className="input min-h-20"
                    value={encashmentForm.description}
                    onChange={(event) =>
                      setEncashmentForm({
                        ...encashmentForm,
                        description: event.target.value,
                      })
                    }
                  />
                </label>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void submitEncashment()}
                  >
                    <ReceiptIndianRupee size={15} />
                    Submit encashment
                  </button>
                </div>
              </div>
            )}

            {encashments.length === 0 ? (
              <EmptyLine text="No encashment history." />
            ) : (
              <div className="space-y-3">
                {encashments.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <strong>{row.title}</strong>
                          <StatusBadge status={row.status} />
                        </div>
                        <p className="mt-1 text-sm text-slate-500">
                          {row.adjustmentType === "LEAVE_ENCASHMENT"
                            ? "Leave encashment"
                            : "Bonus encashment"}{" "}
                          · {shortDate(row.allowanceOn)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {row.description || "No description"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <strong className="text-lg">{money(row.amount)}</strong>
                        {canManage && row.status === "REQUESTED" && (
                          <>
                            <button
                              type="button"
                              className="icon-button text-emerald-600"
                              title="Approve"
                              onClick={() =>
                                void encashmentAction(row, "approve")
                              }
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-button text-rose-600"
                              title="Reject"
                              onClick={() =>
                                void encashmentAction(row, "reject")
                              }
                            >
                              <X size={15} />
                            </button>
                          </>
                        )}
                        {(self || canManage) && row.status === "REQUESTED" && (
                          <button
                            type="button"
                            className="icon-button text-rose-600"
                            title="Delete request"
                            onClick={() => void encashmentAction(row, "delete")}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Employee: {employeeName} ({employeeCode}). Reimbursements and
        encashments are intentionally managed here instead of separate sidebar
        pages.
      </p>
    </div>
  );
}

function SalaryTab({
  currentSalary,
  employeeId,
  canManage,
  compact = false,
}: {
  currentSalary: SalaryStructure | null;
  employeeId: number;
  canManage: boolean;
  compact?: boolean;
}) {
  if (!currentSalary) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
        No salary structure is configured.
        {canManage && (
          <Link
            to={`/employees/${employeeId}/edit`}
            className="ml-2 font-bold underline"
          >
            Configure salary
          </Link>
        )}
      </div>
    );
  }

  const earnings = currentSalary.items.filter(
    (item) => item.componentType === "EARNING",
  );
  const deductions = currentSalary.items.filter(
    (item) => item.componentType === "DEDUCTION",
  );
  const employer = currentSalary.items.filter(
    (item) => item.componentType === "EMPLOYER_CONTRIBUTION",
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Basic"
          value={money(currentSalary.basicSalary, currentSalary.currency)}
        />
        <Stat
          label="Gross"
          value={money(currentSalary.grossSalary, currentSalary.currency)}
        />
        <Stat
          label="Monthly CTC"
          value={money(currentSalary.monthlyCtc, currentSalary.currency)}
        />
        <Stat
          label="Annual CTC"
          value={money(currentSalary.annualCtc, currentSalary.currency)}
        />
        <Stat
          label="Fixed + statutory deductions"
          value={money(currentSalary.totalDeductions, currentSalary.currency)}
        />
        <Stat
          label="Employer contribution"
          value={money(
            currentSalary.employerContributionTotal,
            currentSalary.currency,
          )}
        />
        <Stat
          label="Estimated net"
          value={money(currentSalary.netSalary, currentSalary.currency)}
        />
        <Stat
          label="Effective from"
          value={shortDate(currentSalary.effectiveFrom)}
        />
      </div>

      <div
        className={`grid gap-4 ${compact ? "lg:grid-cols-1" : "lg:grid-cols-3"}`}
      >
        <Items
          title="Allowances / earnings"
          items={earnings}
          currency={currentSalary.currency}
        />
        <Items
          title="Employee deductions"
          items={deductions}
          currency={currentSalary.currency}
        />
        <Items
          title="Employer contributions"
          items={employer}
          currency={currentSalary.currency}
        />
      </div>

      {canManage && !compact && (
        <div className="flex flex-wrap gap-2">
          <Link to={`/employees/${employeeId}/edit`} className="btn-secondary">
            <Pencil size={15} />
            Create salary revision
          </Link>
          <Link to="/allowances" className="btn-secondary">
            Configure allowance rules
          </Link>
        </div>
      )}
    </div>
  );
}

function Items({
  title,
  items,
  currency,
}: {
  title: string;
  items: SalaryItem[];
  currency: string;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 p-4 dark:border-slate-800">
      <h4 className="font-black text-slate-900 dark:text-white">{title}</h4>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No items.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {items.map((item) => (
            <div
              key={`${item.componentId}-${item.id ?? item.name}`}
              className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-900"
            >
              <div>
                <p className="text-sm font-semibold">
                  {item.name ?? item.code}
                </p>
                {item.taxTreatment && (
                  <p className="text-xs text-slate-500">{item.taxTreatment}</p>
                )}
              </div>
              <strong className="text-sm">
                {item.percentage != null
                  ? `${conditionalLabel(item)} · ${money(item.amount, currency)}`
                  : money(item.amount, currency)}
              </strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-900">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-black text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}
function Tab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-xl bg-white px-4 py-2 text-sm font-black text-violet-700 shadow-sm dark:bg-slate-800 dark:text-violet-300"
          : "rounded-xl px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white"
      }
    >
      {children}
    </button>
  );
}
function EmptyLine({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
      {text}
    </div>
  );
}
function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <select
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map(([optionValue, labelText]) => (
          <option key={optionValue} value={optionValue}>
            {labelText}
          </option>
        ))}
      </select>
    </label>
  );
}
function typeLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
