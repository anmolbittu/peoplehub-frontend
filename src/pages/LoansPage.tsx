import {
  BadgeIndianRupee,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  HandCoins,
  History,
  Plus,
  RefreshCcw,
  Save,
  Settings2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";

import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import {
  loanService,
  type LoanApprovalPayload,
  type LoanCustomFeePayload,
  type LoanPolicyMasterPayload,
  type LoanPolicyVersionPayload,
} from "../services/loanService";
import type {
  EmployeeLoan,
  LoanInstallment,
  LoanPolicy,
  LoanPolicyVersion,
  LoanPreview,
} from "../types";
import { money, shortDate } from "../utils/format";

type MainTab = "APPLY" | "MY" | "QUEUE" | "POLICIES";

const today = () => new Date().toISOString().slice(0, 10);

const emptyVersion = (): LoanPolicyVersionPayload => ({
  effectiveFrom: today(),
  minAmount: 1000,
  maxAmount: 200000,
  minInstallments: 1,
  maxInstallments: 12,
  interestType: "NONE",
  annualInterestRate: 0,
  serviceFeeType: "NONE",
  serviceFeeRate: 0,
  serviceFeeAmount: 0,
  processingFeeType: "NONE",
  processingFeeRate: 0,
  processingFeeAmount: 0,
  otherFeeType: "NONE",
  otherFeeRate: 0,
  otherFeeAmount: 0,
  feesFinanced: true,
  customFees: [],
  interestBase: "PRINCIPAL",
  recoveryStartRule: "NEXT_MONTH",
  maxEmiSalaryPercent: 30,
  minimumServiceMonths: 0,
  probationEligible: true,
});

export default function LoansPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const [tab, setTab] = useState<MainTab>(user?.employeeId ? "APPLY" : "QUEUE");
  const [policies, setPolicies] = useState<LoanPolicy[]>([]);
  const [allPolicies, setAllPolicies] = useState<LoanPolicy[]>([]);
  const [mine, setMine] = useState<EmployeeLoan[]>([]);
  const [all, setAll] = useState<EmployeeLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const tasks: Promise<unknown>[] = [
        loanService.policies().then(setPolicies),
      ];
      if (user?.employeeId) tasks.push(loanService.mine().then(setMine));
      if (canManage) {
        tasks.push(loanService.all().then(setAll));
        tasks.push(loanService.allPolicies().then(setAllPolicies));
      }
      await Promise.all(tasks);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [canManage, user?.employeeId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="page-shell">
      <PageHeader
        title="Loans & Advances"
        description="Policy-based loans and salary advances with live EMI preview, frozen old rules and payroll recovery."
      />
      <ErrorAlert message={error} />
      {notice && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {notice}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {user?.employeeId && (
          <button
            type="button"
            className={tab === "APPLY" ? "btn-primary" : "btn-secondary"}
            onClick={() => setTab("APPLY")}
          >
            <Calculator size={16} /> Apply / EMI calculator
          </button>
        )}
        {user?.employeeId && (
          <button
            type="button"
            className={tab === "MY" ? "btn-primary" : "btn-secondary"}
            onClick={() => setTab("MY")}
          >
            <History size={16} /> My loans
          </button>
        )}
        {canManage && (
          <button
            type="button"
            className={tab === "QUEUE" ? "btn-primary" : "btn-secondary"}
            onClick={() => setTab("QUEUE")}
          >
            <HandCoins size={16} /> HR/Admin queue
          </button>
        )}
        {canManage && (
          <button
            type="button"
            className={tab === "POLICIES" ? "btn-primary" : "btn-secondary"}
            onClick={() => setTab("POLICIES")}
          >
            <Settings2 size={16} /> Loan policies
          </button>
        )}
      </div>

      {loading ? (
        <LoadingBlock label="Loading loan information…" />
      ) : (
        <>
          {tab === "APPLY" && user?.employeeId && (
            <LoanApplication
              policies={policies}
              onError={setError}
              onNotice={setNotice}
              onCreated={load}
            />
          )}
          {tab === "MY" && user?.employeeId && (
            <MyLoans loans={mine} onError={setError} />
          )}
          {tab === "QUEUE" && canManage && (
            <LoanQueue
              loans={all}
              onError={setError}
              onNotice={setNotice}
              onChanged={load}
            />
          )}
          {tab === "POLICIES" && canManage && (
            <PolicyManager
              policies={allPolicies}
              onError={setError}
              onNotice={setNotice}
              onChanged={load}
            />
          )}
        </>
      )}
    </div>
  );
}

function LoanApplication({
  policies,
  onError,
  onNotice,
  onCreated,
}: {
  policies: LoanPolicy[];
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onCreated: () => Promise<void>;
}) {
  const firstPolicyId = policies[0]?.id ?? 0;
  const [form, setForm] = useState({
    policyId: firstPolicyId,
    principalAmount: "",
    totalInstallments: "6",
    remarks: "",
  });
  const [preview, setPreview] = useState<LoanPreview | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!form.policyId && firstPolicyId) {
      setForm((current) => ({ ...current, policyId: firstPolicyId }));
    }
  }, [firstPolicyId, form.policyId]);

  const selectedPolicy = useMemo(
    () => policies.find((policy) => policy.id === form.policyId) ?? null,
    [form.policyId, policies],
  );

  const calculate = useCallback(async () => {
    const amount = Number(form.principalAmount);
    const installments = Number(form.totalInstallments);
    if (
      !form.policyId ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isFinite(installments) ||
      installments < 1
    ) {
      setPreview(null);
      return;
    }
    setCalculating(true);
    try {
      const result = await loanService.preview({
        policyId: form.policyId,
        principalAmount: amount,
        totalInstallments: installments,
      });
      setPreview(result);
    } catch (exception) {
      setPreview(null);
      onError(apiErrorMessage(exception));
    } finally {
      setCalculating(false);
    }
  }, [form.policyId, form.principalAmount, form.totalInstallments, onError]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void calculate();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [calculate]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!preview) return;
    setSaving(true);
    onError("");
    onNotice("");
    try {
      await loanService.request({
        policyId: form.policyId,
        principalAmount: Number(form.principalAmount),
        totalInstallments: Number(form.totalInstallments),
        remarks: form.remarks || undefined,
      });
      onNotice(
        "Loan request submitted with the displayed policy version and EMI terms frozen for this request.",
      );
      setForm((current) => ({ ...current, principalAmount: "", remarks: "" }));
      setPreview(null);
      await onCreated();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  if (policies.length === 0) {
    return (
      <EmptyState
        title="No active loan policies"
        description="HR/Admin must create or activate a loan policy first."
      />
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[430px_1fr]">
      <form className="card p-6" onSubmit={submit}>
        <div className="flex items-center gap-3">
          <div className="phase2-icon">
            <HandCoins size={19} />
          </div>
          <div>
            <h2 className="section-title">Request a loan / advance</h2>
            <p className="text-sm text-slate-500">
              Choose amount and tenure. Rates and fees come from the current
              HR/Admin policy.
            </p>
          </div>
        </div>

        <label className="mt-5 block">
          <span className="label">Loan / advance type</span>
          <select
            className="select"
            value={form.policyId}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                policyId: Number(event.target.value),
              }))
            }
          >
            {policies.map((policy) => (
              <option key={policy.id} value={policy.id}>
                {policy.name}
              </option>
            ))}
          </select>
        </label>

        {selectedPolicy?.currentVersion && (
          <PolicyQuickView version={selectedPolicy.currentVersion} />
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Requested amount</span>
            <input
              required
              className="input"
              type="number"
              min="1"
              step="0.01"
              value={form.principalAmount}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  principalAmount: event.target.value,
                }))
              }
            />
          </label>
          <label>
            <span className="label">Tenure / installments</span>
            <input
              required
              className="input"
              type="number"
              min="1"
              value={form.totalInstallments}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  totalInstallments: event.target.value,
                }))
              }
            />
          </label>
        </div>

        <label className="mt-4 block">
          <span className="label">Reason / remarks</span>
          <textarea
            className="input min-h-24"
            value={form.remarks}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                remarks: event.target.value,
              }))
            }
          />
        </label>

        <button
          disabled={!preview || saving}
          className="btn-primary mt-5 w-full"
        >
          <BadgeIndianRupee size={16} />{" "}
          {saving ? "Submitting…" : "Submit with these terms"}
        </button>
      </form>

      <section className="card p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="section-title">Live EMI preview</h2>
            <p className="text-sm text-slate-500">
              The employee sees the complete cost before requesting.
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => void calculate()}
            title="Recalculate"
          >
            <RefreshCcw
              size={16}
              className={calculating ? "animate-spin" : ""}
            />
          </button>
        </div>
        {preview ? (
          <PreviewCard preview={preview} />
        ) : (
          <div className="mt-6 rounded-2xl bg-slate-50 p-6 text-sm text-slate-500">
            Enter a valid amount and tenure to calculate interest, fees, total
            repayable and monthly EMI.
          </div>
        )}
      </section>
    </div>
  );
}

function PreviewCard({ preview }: { preview: LoanPreview }) {
  const standardRecovery = preview.feesFinanced
    ? "Included in EMI"
    : "Upfront / outside EMI";
  const standardFees = [
    {
      name: "Service Fee",
      type: preview.serviceFeeType,
      rate: preview.serviceFeeRate,
      amount: preview.serviceFeeAmount,
      recovery: standardRecovery,
    },
    {
      name: "Processing Fee",
      type: preview.processingFeeType,
      rate: preview.processingFeeRate,
      amount: preview.processingFeeAmount,
      recovery: standardRecovery,
    },
  ].filter((fee) => fee.type !== "NONE" || fee.amount > 0);

  const legacyOther =
    preview.otherFeeType !== "NONE" || preview.otherFeeAmount > 0
      ? [
          {
            name: "Legacy Other Fee",
            type: preview.otherFeeType,
            rate: preview.otherFeeRate,
            amount: preview.otherFeeAmount,
            recovery: standardRecovery,
          },
        ]
      : [];

  return (
    <div className="mt-5 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Principal" value={money(preview.principalAmount)} />
        <Metric label="Total fees" value={money(preview.totalFeeAmount)} />
        <Metric
          label="Total interest"
          value={money(preview.totalInterestAmount)}
        />
        <Metric
          label="Monthly EMI"
          value={money(preview.monthlyEmi)}
          emphasis
        />
      </div>

      <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Info label="Policy version" value={`V${preview.policyVersionNo}`} />
        <Info
          label="Interest"
          value={`${preview.interestType} · ${preview.interestRate}% p.a.`}
        />
        <Info
          label="Interest base"
          value={preview.interestBase.replaceAll("_", " ")}
        />
        <Info
          label="Recovery starts"
          value={preview.recoveryStartRule.replaceAll("_", " ")}
        />
        <Info label="Financed amount" value={money(preview.financedAmount)} />
        <Info label="Upfront fees" value={money(preview.upfrontFeeAmount)} />
      </div>

      <div className="rounded-2xl border border-slate-200 p-4">
        <div className="mb-3">
          <h3 className="font-black text-slate-900">Fee breakdown</h3>
          <p className="text-xs text-slate-500">
            These are company-configured charges. You can review every fee
            before submitting the request.
          </p>
        </div>

        <div className="space-y-2">
          {[...standardFees, ...legacyOther].map((fee) => (
            <div
              key={fee.name}
              className="grid gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm sm:grid-cols-[1.2fr_.8fr_.8fr]"
            >
              <div>
                <b>{fee.name}</b>
                <p className="text-xs text-slate-500">
                  {feeRuleLabel(fee.type, fee.rate, fee.amount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Calculated amount</p>
                <b>{money(fee.amount)}</b>
              </div>
              <div>
                <p className="text-xs text-slate-400">Recovery</p>
                <b>{fee.recovery}</b>
              </div>
            </div>
          ))}

          {(preview.customFees ?? []).map((fee) => (
            <div
              key={fee.name}
              className="grid gap-2 rounded-xl bg-violet-50 px-3 py-3 text-sm sm:grid-cols-[1.2fr_.8fr_.8fr]"
            >
              <div>
                <b>{fee.name}</b>
                <p className="text-xs text-slate-500">
                  {feeRuleLabel(fee.feeType, fee.rate, fee.configuredAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Calculated amount</p>
                <b>{money(fee.calculatedAmount ?? 0)}</b>
              </div>
              <div>
                <p className="text-xs text-slate-400">Recovery</p>
                <b>
                  {fee.recoveryType === "UPFRONT"
                    ? "Upfront / outside EMI"
                    : "Included in EMI"}
                </b>
              </div>
            </div>
          ))}

          {standardFees.length === 0 &&
            legacyOther.length === 0 &&
            (preview.customFees ?? []).length === 0 && (
              <p className="text-sm text-slate-500">
                No fees are configured for this loan.
              </p>
            )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap justify-between gap-3">
          <span className="font-bold text-slate-700">
            Total repayable through EMI
          </span>
          <strong className="text-xl text-slate-900">
            {money(preview.totalRepayable)}
          </strong>
        </div>
        {preview.upfrontFeeAmount > 0 && (
          <div className="mt-2 flex flex-wrap justify-between gap-3 text-sm text-slate-500">
            <span>Fees payable separately/upfront</span>
            <b>{money(preview.upfrontFeeAmount)}</b>
          </div>
        )}
        <div className="mt-2 flex flex-wrap justify-between gap-3 text-sm text-slate-500">
          <span>Total employee cost</span>
          <b>{money(preview.totalCost)}</b>
        </div>
      </div>

      <SchedulePreview rows={preview.schedule} />
    </div>
  );
}

function MyLoans({
  loans,
  onError,
}: {
  loans: EmployeeLoan[];
  onError: (message: string) => void;
}) {
  if (loans.length === 0) return <EmptyState title="No loans or advances" />;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {loans.map((loan) => (
        <LoanCard key={loan.id} loan={loan} onError={onError} />
      ))}
    </div>
  );
}

function LoanCard({
  loan,
  onError,
}: {
  loan: EmployeeLoan;
  onError: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<LoanInstallment[]>([]);
  const [loading, setLoading] = useState(false);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (
      !next ||
      rows.length > 0 ||
      loan.status === "REQUESTED" ||
      loan.status === "REJECTED"
    )
      return;
    setLoading(true);
    try {
      setRows(await loanService.installments(loan.id));
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  return (
    <article className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-violet-600">
            {loan.loanName || loan.loanType}
          </p>
          <h3 className="mt-1 text-xl font-black text-slate-900">
            {money(loan.principalAmount)}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Requested{" "}
            {shortDate(loan.requestDate ?? loan.requestedAt.slice(0, 10))}
          </p>
        </div>
        <StatusBadge status={loan.status} />
      </div>
      <div className="phase2-summary-grid mt-5">
        <div>
          <span>EMI</span>
          <strong>{money(loan.monthlyDeduction ?? 0)}</strong>
        </div>
        <div>
          <span>Remaining</span>
          <strong>{money(loan.remainingAmount ?? 0)}</strong>
        </div>
        <div>
          <span>Policy</span>
          <strong>V{loan.policyVersionNo ?? "Legacy"}</strong>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-sm">
        <Info
          label="Interest"
          value={`${loan.interestType ?? "NONE"} · ${loan.interestRate}%`}
        />
        <Info label="Total fees" value={money(loan.totalFeeAmount ?? 0)} />
        <Info
          label="Total interest"
          value={money(loan.totalInterestAmount ?? 0)}
        />
        <Info
          label="Total repayable"
          value={money(loan.totalRepayable ?? loan.principalAmount)}
        />
        <Info
          label="First EMI"
          value={
            loan.firstRecoveryMonth ? shortDate(loan.firstRecoveryMonth) : "—"
          }
        />
        <Info
          label="Last EMI"
          value={
            loan.lastRecoveryMonth ? shortDate(loan.lastRecoveryMonth) : "—"
          }
        />
      </div>
      {(() => {
        const standardRecovery = loan.feesFinanced
          ? "Included in EMI"
          : "Upfront / outside EMI";
        const standardFees = [
          {
            name: "Service Fee",
            type: loan.serviceFeeType ?? "NONE",
            rate: loan.serviceFeeRate ?? 0,
            configuredAmount:
              loan.serviceFeeType === "FIXED"
                ? (loan.serviceFeeAmount ?? 0)
                : 0,
            calculatedAmount: loan.serviceFeeAmount ?? 0,
            recovery: standardRecovery,
          },
          {
            name: "Processing Fee",
            type: loan.processingFeeType ?? "NONE",
            rate: loan.processingFeeRate ?? 0,
            configuredAmount:
              loan.processingFeeType === "FIXED"
                ? (loan.processingFeeAmount ?? 0)
                : 0,
            calculatedAmount: loan.processingFeeAmount ?? 0,
            recovery: standardRecovery,
          },
        ].filter((fee) => fee.type !== "NONE" || fee.calculatedAmount > 0);

        const legacyOther =
          loan.otherFeeType !== "NONE" || (loan.otherFeeAmount ?? 0) > 0
            ? [
                {
                  name: "Other Fee (legacy)",
                  type: loan.otherFeeType ?? "NONE",
                  rate: loan.otherFeeRate ?? 0,
                  configuredAmount:
                    loan.otherFeeType === "FIXED"
                      ? (loan.otherFeeAmount ?? 0)
                      : 0,
                  calculatedAmount: loan.otherFeeAmount ?? 0,
                  recovery: standardRecovery,
                },
              ]
            : [];

        const customFees = loan.customFees ?? [];
        if (
          standardFees.length === 0 &&
          legacyOther.length === 0 &&
          customFees.length === 0
        )
          return null;

        return (
          <div className="mt-4 rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-wide text-slate-500">
                Frozen fee details
              </p>
              <span className="text-xs font-bold text-slate-500">
                Total {money(loan.totalFeeAmount ?? 0)}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {[...standardFees, ...legacyOther].map((fee) => (
                <div
                  key={fee.name}
                  className="grid gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm sm:grid-cols-[1.2fr_.7fr_.8fr]"
                >
                  <div>
                    <b>{fee.name}</b>
                    <p className="text-xs text-slate-500">
                      {feeRuleLabel(fee.type, fee.rate, fee.configuredAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Charged</p>
                    <b>{money(fee.calculatedAmount)}</b>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Recovery</p>
                    <b>{fee.recovery}</b>
                  </div>
                </div>
              ))}

              {customFees.map((fee) => (
                <div
                  key={fee.name}
                  className="grid gap-2 rounded-xl bg-violet-50 px-3 py-3 text-sm sm:grid-cols-[1.2fr_.7fr_.8fr]"
                >
                  <div>
                    <b>{fee.name}</b>
                    <p className="text-xs text-slate-500">
                      {feeRuleLabel(
                        fee.feeType,
                        fee.rate,
                        fee.configuredAmount,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Charged</p>
                    <b>{money(fee.calculatedAmount ?? 0)}</b>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Recovery</p>
                    <b>
                      {fee.recoveryType === "UPFRONT"
                        ? "Upfront / outside EMI"
                        : "Included in EMI"}
                    </b>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3">
                <span>Upfront / outside EMI</span>
                <b>{money(loan.upfrontFeeAmount ?? 0)}</b>
              </div>
              <div className="flex justify-between gap-3">
                <span>Total fees</span>
                <b>{money(loan.totalFeeAmount ?? 0)}</b>
              </div>
            </div>
          </div>
        );
      })()}
      {loan.status !== "REQUESTED" && loan.status !== "REJECTED" && (
        <button
          type="button"
          className="btn-secondary mt-4 w-full"
          onClick={() => void toggle()}
        >
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {open ? "Hide repayment schedule" : "View repayment schedule"}
        </button>
      )}
      {open &&
        (loading ? (
          <LoadingBlock label="Loading schedule…" />
        ) : (
          <InstallmentTable rows={rows} />
        ))}
    </article>
  );
}

function LoanQueue({
  loans,
  onError,
  onNotice,
  onChanged,
}: {
  loans: EmployeeLoan[];
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [selected, setSelected] = useState<EmployeeLoan | null>(null);
  const requested = loans.filter((loan) => loan.status === "REQUESTED");

  const reject = async (loan: EmployeeLoan) => {
    const reason = window.prompt("Rejection reason") ?? "";
    try {
      await loanService.reject(loan.id, reason || undefined);
      onNotice("Loan request rejected.");
      await onChanged();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    }
  };

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="section-title">Pending loan requests</h2>
            <p className="text-sm text-slate-500">
              HR/Admin may edit the request terms before final approval.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black">
            {requested.length} pending
          </span>
        </div>
        {requested.length === 0 ? (
          <EmptyState title="No pending loan requests" />
        ) : (
          <div className="table-shell overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-4">Employee</th>
                  <th className="px-5 py-4">Loan</th>
                  <th className="px-5 py-4">Principal</th>
                  <th className="px-5 py-4">Version</th>
                  <th className="px-5 py-4">EMI preview</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {requested.map((loan) => (
                  <tr key={loan.id} className="table-row">
                    <td className="px-5 py-4">
                      <p className="font-bold">{loan.employeeName}</p>
                      <p className="text-xs text-slate-500">
                        {loan.employeeCode}
                      </p>
                    </td>
                    <td className="px-5 py-4">{loan.loanName}</td>
                    <td className="px-5 py-4 font-bold">
                      {money(loan.principalAmount)}
                    </td>
                    <td className="px-5 py-4">
                      V{loan.policyVersionNo ?? "Legacy"}
                    </td>
                    <td className="px-5 py-4">
                      {money(loan.monthlyDeduction ?? 0)} ×{" "}
                      {loan.totalInstallments}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => setSelected(loan)}
                        >
                          <Check size={16} />
                          Review & approve
                        </button>
                        <button
                          type="button"
                          className="icon-button text-rose-600"
                          onClick={() => void reject(loan)}
                        >
                          <X size={16} />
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

      {selected && (
        <ApprovalEditor
          loan={selected}
          onCancel={() => setSelected(null)}
          onError={onError}
          onApproved={async () => {
            setSelected(null);
            onNotice(
              "Loan approved. The approved terms are frozen and the monthly EMI schedule is ready for payroll.",
            );
            await onChanged();
          }}
        />
      )}

      <section>
        <h2 className="mb-3 section-title">All loans / advances</h2>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {loans.map((loan) => (
            <div key={loan.id} className="card p-4">
              <div className="flex justify-between gap-3">
                <div>
                  <b>{loan.employeeName}</b>
                  <p className="text-xs text-slate-500">{loan.loanName}</p>
                </div>
                <StatusBadge status={loan.status} />
              </div>
              <div className="mt-3 flex justify-between text-sm">
                <span>Principal</span>
                <b>{money(loan.principalAmount)}</b>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span>Remaining</span>
                <b>{money(loan.remainingAmount ?? 0)}</b>
              </div>
              {loan.status === "ACTIVE" && (
                <button
                  type="button"
                  className="btn-secondary mt-4 w-full"
                  onClick={() =>
                    void loanService.close(loan.id).then(onChanged)
                  }
                >
                  Force close
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ApprovalEditor({
  loan,
  onCancel,
  onError,
  onApproved,
}: {
  loan: EmployeeLoan;
  onCancel: () => void;
  onError: (message: string) => void;
  onApproved: () => Promise<void>;
}) {
  const [form, setForm] = useState<
    Required<Omit<LoanApprovalPayload, "remarks">> & { remarks: string }
  >({
    interestType: loan.interestType ?? "NONE",
    interestRate: loan.interestRate ?? 0,
    interestBase: loan.interestBase ?? "PRINCIPAL",
    serviceFeeType: loan.serviceFeeType ?? "NONE",
    serviceFeeRate: loan.serviceFeeRate ?? 0,
    serviceFeeAmount: loan.serviceFeeAmount ?? 0,
    processingFeeType: loan.processingFeeType ?? "NONE",
    processingFeeRate: loan.processingFeeRate ?? 0,
    processingFeeAmount: loan.processingFeeAmount ?? 0,
    otherFeeType: loan.otherFeeType ?? "NONE",
    otherFeeRate: loan.otherFeeRate ?? 0,
    otherFeeAmount: loan.otherFeeAmount ?? 0,
    feesFinanced: loan.feesFinanced ?? true,
    customFees: (loan.customFees ?? []).map((fee) => ({
      name: fee.name,
      feeType: fee.feeType,
      rate: fee.rate,
      amount: fee.configuredAmount,
      recoveryType: fee.recoveryType,
    })),
    totalInstallments: loan.totalInstallments,
    issuedDate: today(),
    firstRecoveryMonth: nextMonthStart(today()),
    remarks: loan.remarks ?? "",
  });
  const [preview, setPreview] = useState<LoanPreview | null>(null);
  const [saving, setSaving] = useState(false);

  const recalculate = useCallback(async () => {
    try {
      setPreview(await loanService.approvalPreview(loan.id, form));
    } catch (exception) {
      onError(apiErrorMessage(exception));
    }
  }, [form, loan.id, onError]);

  useEffect(() => {
    const timer = window.setTimeout(() => void recalculate(), 300);
    return () => window.clearTimeout(timer);
  }, [recalculate]);

  const approve = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await loanService.approve(loan.id, form);
      await onApproved();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card border-2 border-violet-200 p-6" onSubmit={approve}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">
            Approve {loan.employeeName} · {loan.loanName}
          </h2>
          <p className="text-sm text-slate-500">
            Edit any term here. After approval these values are frozen for this
            employee loan.
          </p>
        </div>
        <button type="button" className="icon-button" onClick={onCancel}>
          <X size={16} />
        </button>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        <SelectField
          label="Interest type"
          value={form.interestType}
          options={["NONE", "FLAT", "REDUCING"]}
          onChange={(value) => setForm({ ...form, interestType: value })}
        />
        <NumberField
          label="Interest % p.a."
          value={form.interestRate}
          onChange={(value) => setForm({ ...form, interestRate: value })}
        />
        <SelectField
          label="Interest base"
          value={form.interestBase}
          options={["PRINCIPAL", "PRINCIPAL_PLUS_FINANCED_FEES"]}
          onChange={(value) => setForm({ ...form, interestBase: value })}
        />
        <NumberField
          label="Installments"
          value={form.totalInstallments}
          integer
          onChange={(value) => setForm({ ...form, totalInstallments: value })}
        />
        <FeeEditor
          title="Service fee"
          type={form.serviceFeeType}
          rate={form.serviceFeeRate}
          amount={form.serviceFeeAmount}
          onChange={(type, rate, amount) =>
            setForm({
              ...form,
              serviceFeeType: type,
              serviceFeeRate: rate,
              serviceFeeAmount: amount,
            })
          }
        />
        <FeeEditor
          title="Processing fee"
          type={form.processingFeeType}
          rate={form.processingFeeRate}
          amount={form.processingFeeAmount}
          onChange={(type, rate, amount) =>
            setForm({
              ...form,
              processingFeeType: type,
              processingFeeRate: rate,
              processingFeeAmount: amount,
            })
          }
        />
        <label className="rounded-2xl bg-slate-50 p-3">
          <span className="label">Service + processing recovery</span>
          <select
            className="select"
            value={String(form.feesFinanced)}
            onChange={(e) =>
              setForm({ ...form, feesFinanced: e.target.value === "true" })
            }
          >
            <option value="true">Include in EMI</option>
            <option value="false">Upfront / outside EMI</option>
          </select>
        </label>
        <label>
          <span className="label">Issued / disbursed date</span>
          <input
            className="input"
            type="date"
            value={form.issuedDate}
            onChange={(e) => setForm({ ...form, issuedDate: e.target.value })}
          />
        </label>
        <label>
          <span className="label">First recovery month</span>
          <input
            className="input"
            type="month"
            value={form.firstRecoveryMonth.slice(0, 7)}
            onChange={(e) =>
              setForm({ ...form, firstRecoveryMonth: `${e.target.value}-01` })
            }
          />
        </label>
      </div>
      <div className="mt-5">
        <CustomFeesEditor
          fees={form.customFees}
          onChange={(customFees) => setForm({ ...form, customFees })}
        />
      </div>
      <label className="mt-4 block">
        <span className="label">Approval remarks</span>
        <textarea
          className="input min-h-20"
          value={form.remarks}
          onChange={(e) => setForm({ ...form, remarks: e.target.value })}
        />
      </label>
      {preview && (
        <div className="mt-5">
          <PreviewCard preview={preview} />
        </div>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button disabled={saving || !preview} className="btn-primary">
          <Check size={16} />
          {saving ? "Approving…" : "Approve & freeze schedule"}
        </button>
      </div>
    </form>
  );
}

function PolicyManager({
  policies,
  onError,
  onNotice,
  onChanged,
}: {
  policies: LoanPolicy[];
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<number>(policies[0]?.id ?? 0);
  const selected = policies.find((policy) => policy.id === selectedId) ?? null;
  const [master, setMaster] = useState<LoanPolicyMasterPayload>({
    code: "",
    name: "",
    category: "LOAN",
    description: "",
    active: true,
  });
  const [version, setVersion] =
    useState<LoanPolicyVersionPayload>(emptyVersion());
  const [newPolicy, setNewPolicy] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selected && policies[0]) setSelectedId(policies[0].id);
  }, [policies, selected]);

  useEffect(() => {
    if (!selected || newPolicy) return;
    setMaster({
      code: selected.code,
      name: selected.name,
      category: selected.category,
      description: selected.description ?? "",
      active: selected.active,
    });
    if (selected.currentVersion)
      setVersion(versionPayload(selected.currentVersion));
  }, [newPolicy, selected]);

  const startNew = () => {
    setNewPolicy(true);
    setMaster({
      code: "",
      name: "",
      category: "LOAN",
      description: "",
      active: true,
    });
    setVersion(emptyVersion());
  };

  const saveMaster = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await loanService.updatePolicy(selected.id, master);
      onNotice(
        "Loan name/master updated. Existing employee loans still show their old snapshotted name and rules.",
      );
      await onChanged();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const saveNewVersion = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await loanService.createPolicyVersion(selected.id, version);
      onNotice(
        "New policy version created. Running loans keep their old rule; only new requests use the new version.",
      );
      await onChanged();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await loanService.createPolicy({
        policy: master,
        version,
      });
      setNewPolicy(false);
      setSelectedId(created.id);
      onNotice("New loan/advance policy created.");
      await onChanged();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[300px_1fr]">
      <aside className="card p-4">
        <button
          type="button"
          className="btn-primary mb-4 w-full"
          onClick={startNew}
        >
          <Plus size={16} />
          New loan policy
        </button>
        <div className="space-y-2">
          {policies.map((policy) => (
            <button
              key={policy.id}
              type="button"
              className={`w-full rounded-2xl border p-3 text-left ${selectedId === policy.id && !newPolicy ? "border-violet-300 bg-violet-50" : "border-slate-200"}`}
              onClick={() => {
                setNewPolicy(false);
                setSelectedId(policy.id);
              }}
            >
              <div className="flex justify-between gap-2">
                <b>{policy.name}</b>
                <span className="text-xs">
                  V{policy.currentVersion?.versionNo ?? "—"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {policy.code} · {policy.active ? "ACTIVE" : "INACTIVE"}
              </p>
            </button>
          ))}
        </div>
      </aside>

      <form
        className="card p-6"
        onSubmit={newPolicy ? create : (event) => event.preventDefault()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="section-title">
              {newPolicy
                ? "Create loan / advance policy"
                : "Edit policy + create next rule version"}
            </h2>
            <p className="text-sm text-slate-500">
              Changing the master/version never recalculates an already-running
              EMI schedule.
            </p>
          </div>
          {!newPolicy && selected && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black">
              Current V{selected.currentVersion?.versionNo ?? "—"}
            </span>
          )}
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <label>
            <span className="label">Code</span>
            <input
              required
              className="input"
              value={master.code}
              onChange={(e) => setMaster({ ...master, code: e.target.value })}
            />
          </label>
          <label>
            <span className="label">Loan name</span>
            <input
              required
              className="input"
              value={master.name}
              onChange={(e) => setMaster({ ...master, name: e.target.value })}
            />
          </label>
          <SelectField
            label="Category"
            value={master.category}
            options={["LOAN", "SALARY_ADVANCE", "ADVANCE"]}
            onChange={(value) => setMaster({ ...master, category: value })}
          />
          <label>
            <span className="label">Status</span>
            <select
              className="select"
              value={String(master.active ?? true)}
              onChange={(e) =>
                setMaster({ ...master, active: e.target.value === "true" })
              }
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </label>
        </div>
        <label className="mt-4 block">
          <span className="label">Description</span>
          <textarea
            className="input min-h-20"
            value={master.description ?? ""}
            onChange={(e) =>
              setMaster({ ...master, description: e.target.value })
            }
          />
        </label>

        {!newPolicy && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              className="btn-secondary"
              disabled={saving}
              onClick={() => void saveMaster()}
            >
              <Save size={16} />
              Save name/master only
            </button>
          </div>
        )}

        <div className="my-6 border-t border-slate-200" />
        <h3 className="font-black">
          {newPolicy
            ? "Version 1 financial rules"
            : "New financial-rule version"}
        </h3>
        <div className="mt-4 grid gap-4 md:grid-cols-3 lg:grid-cols-4">
          <label>
            <span className="label">Effective from</span>
            <input
              className="input"
              type="date"
              value={version.effectiveFrom ?? today()}
              onChange={(e) =>
                setVersion({ ...version, effectiveFrom: e.target.value })
              }
            />
          </label>
          <NumberField
            label="Minimum amount"
            value={version.minAmount}
            onChange={(value) => setVersion({ ...version, minAmount: value })}
          />
          <NumberField
            label="Maximum amount"
            value={version.maxAmount}
            onChange={(value) => setVersion({ ...version, maxAmount: value })}
          />
          <NumberField
            label="Min installments"
            value={version.minInstallments}
            integer
            onChange={(value) =>
              setVersion({ ...version, minInstallments: value })
            }
          />
          <NumberField
            label="Max installments"
            value={version.maxInstallments}
            integer
            onChange={(value) =>
              setVersion({ ...version, maxInstallments: value })
            }
          />
          <SelectField
            label="Interest type"
            value={version.interestType}
            options={["NONE", "FLAT", "REDUCING"]}
            onChange={(value) =>
              setVersion({ ...version, interestType: value })
            }
          />
          <NumberField
            label="Annual interest %"
            value={version.annualInterestRate}
            onChange={(value) =>
              setVersion({ ...version, annualInterestRate: value })
            }
          />
          <SelectField
            label="Interest base"
            value={version.interestBase}
            options={["PRINCIPAL", "PRINCIPAL_PLUS_FINANCED_FEES"]}
            onChange={(value) =>
              setVersion({ ...version, interestBase: value })
            }
          />
          <FeeEditor
            title="Service fee"
            type={version.serviceFeeType}
            rate={version.serviceFeeRate}
            amount={version.serviceFeeAmount}
            onChange={(type, rate, amount) =>
              setVersion({
                ...version,
                serviceFeeType: type,
                serviceFeeRate: rate,
                serviceFeeAmount: amount,
              })
            }
          />
          <FeeEditor
            title="Processing fee"
            type={version.processingFeeType}
            rate={version.processingFeeRate}
            amount={version.processingFeeAmount}
            onChange={(type, rate, amount) =>
              setVersion({
                ...version,
                processingFeeType: type,
                processingFeeRate: rate,
                processingFeeAmount: amount,
              })
            }
          />
          <label>
            <span className="label">Service + processing recovery</span>
            <select
              className="select"
              value={String(version.feesFinanced)}
              onChange={(e) =>
                setVersion({
                  ...version,
                  feesFinanced: e.target.value === "true",
                })
              }
            >
              <option value="true">Include in EMI</option>
              <option value="false">Upfront / outside EMI</option>
            </select>
          </label>
          <SelectField
            label="Recovery starts"
            value={version.recoveryStartRule}
            options={["SAME_MONTH", "NEXT_MONTH", "SPECIFIC_MONTH"]}
            onChange={(value) =>
              setVersion({ ...version, recoveryStartRule: value })
            }
          />
          <NumberField
            label="Max EMI % of salary"
            value={version.maxEmiSalaryPercent ?? 0}
            onChange={(value) =>
              setVersion({ ...version, maxEmiSalaryPercent: value })
            }
          />
          <NumberField
            label="Minimum service months"
            value={version.minimumServiceMonths ?? 0}
            integer
            onChange={(value) =>
              setVersion({ ...version, minimumServiceMonths: value })
            }
          />
          <label>
            <span className="label">Probation eligible?</span>
            <select
              className="select"
              value={String(version.probationEligible ?? true)}
              onChange={(e) =>
                setVersion({
                  ...version,
                  probationEligible: e.target.value === "true",
                })
              }
            >
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </label>
        </div>

        <div className="mt-5">
          <CustomFeesEditor
            fees={version.customFees}
            onChange={(customFees) => setVersion({ ...version, customFees })}
          />
        </div>

        <div className="mt-6 flex justify-end">
          {newPolicy ? (
            <button disabled={saving} className="btn-primary">
              <Plus size={16} />
              Create policy
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              className="btn-primary"
              onClick={() => void saveNewVersion()}
            >
              <Save size={16} />
              Create new version
            </button>
          )}
        </div>
        {!newPolicy && selected && selected.versions.length > 0 && (
          <PolicyVersionHistory versions={selected.versions} />
        )}
      </form>
    </div>
  );
}

function PolicyQuickView({ version }: { version: LoanPolicyVersion }) {
  const standardRecovery = version.feesFinanced
    ? "Included in EMI"
    : "Upfront / outside EMI";
  const configuredFees = [
    {
      name: "Service Fee",
      type: version.serviceFeeType,
      rate: version.serviceFeeRate,
      amount: version.serviceFeeAmount,
      recovery: standardRecovery,
    },
    {
      name: "Processing Fee",
      type: version.processingFeeType,
      rate: version.processingFeeRate,
      amount: version.processingFeeAmount,
      recovery: standardRecovery,
    },
  ].filter((fee) => fee.type !== "NONE");

  const legacyOther =
    version.otherFeeType !== "NONE"
      ? [
          {
            name: "Other Fee (legacy)",
            type: version.otherFeeType,
            rate: version.otherFeeRate,
            amount: version.otherFeeAmount,
            recovery: standardRecovery,
          },
        ]
      : [];

  return (
    <div className="mt-3 space-y-3 rounded-2xl bg-slate-50 p-4 text-xs text-slate-600">
      <div className="grid grid-cols-2 gap-2">
        <span>Current version</span>
        <b className="text-right">V{version.versionNo}</b>
        <span>Interest</span>
        <b className="text-right">
          {version.interestType} · {version.annualInterestRate}% p.a.
        </b>
        <span>Amount range</span>
        <b className="text-right">
          {money(version.minAmount)} – {money(version.maxAmount)}
        </b>
        <span>Tenure</span>
        <b className="text-right">
          {version.minInstallments}–{version.maxInstallments} months
        </b>
        <span>Recovery starts</span>
        <b className="text-right">
          {version.recoveryStartRule.replaceAll("_", " ")}
        </b>
      </div>

      <div className="border-t border-slate-200 pt-3">
        <p className="font-black uppercase tracking-wide text-slate-500">
          Company fee rules
        </p>
        <div className="mt-2 space-y-2">
          {[...configuredFees, ...legacyOther].map((fee) => (
            <div
              key={fee.name}
              className="flex items-start justify-between gap-3 rounded-xl bg-white px-3 py-2"
            >
              <div>
                <b className="text-slate-800">{fee.name}</b>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {feeRuleLabel(fee.type, fee.rate, fee.amount)}
                </p>
              </div>
              <span className="text-right text-[11px] font-bold text-slate-600">
                {fee.recovery}
              </span>
            </div>
          ))}

          {(version.customFees ?? []).map((fee) => (
            <div
              key={fee.name}
              className="flex items-start justify-between gap-3 rounded-xl bg-violet-50 px-3 py-2"
            >
              <div>
                <b className="text-violet-900">{fee.name}</b>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {feeRuleLabel(fee.feeType, fee.rate, fee.configuredAmount)}
                </p>
              </div>
              <span className="text-right text-[11px] font-bold text-violet-700">
                {fee.recoveryType === "UPFRONT"
                  ? "Upfront / outside EMI"
                  : "Included in EMI"}
              </span>
            </div>
          ))}

          {configuredFees.length === 0 &&
            legacyOther.length === 0 &&
            (version.customFees ?? []).length === 0 && (
              <p className="text-slate-500">No company fees configured.</p>
            )}
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          Enter your amount and tenure below to see the exact rupee amount for
          percentage-based fees.
        </p>
      </div>
    </div>
  );
}

function PolicyVersionHistory({ versions }: { versions: LoanPolicyVersion[] }) {
  return (
    <div className="mt-7">
      <h3 className="font-black">Version history</h3>
      <div className="mt-3 space-y-2">
        {versions.map((version) => (
          <div
            key={version.id}
            className="rounded-2xl border border-slate-200 p-3 text-sm"
          >
            <div className="flex flex-wrap justify-between gap-3">
              <b>Version {version.versionNo}</b>
              <span>
                {shortDate(version.effectiveFrom)}
                {version.effectiveTo
                  ? ` → ${shortDate(version.effectiveTo)}`
                  : " → current"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {version.interestType} {version.annualInterestRate}% · Service{" "}
              {feeRuleLabel(
                version.serviceFeeType,
                version.serviceFeeRate,
                version.serviceFeeAmount,
              )}{" "}
              · Processing{" "}
              {feeRuleLabel(
                version.processingFeeType,
                version.processingFeeRate,
                version.processingFeeAmount,
              )}
            </p>
            {(version.customFees ?? []).length > 0 && (
              <p className="mt-1 text-xs text-violet-600">
                Custom fees:{" "}
                {(version.customFees ?? [])
                  .map(
                    (fee) =>
                      `${fee.name} (${feeRuleLabel(fee.feeType, fee.rate, fee.configuredAmount)})`,
                  )
                  .join(" · ")}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SchedulePreview({ rows }: { rows: LoanPreview["schedule"] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200">
      <table className="w-full min-w-[680px] text-sm">
        <thead className="table-head">
          <tr>
            <th className="px-4 py-3">#</th>
            <th className="px-4 py-3">Principal</th>
            <th className="px-4 py-3">Interest</th>
            <th className="px-4 py-3">Fee</th>
            <th className="px-4 py-3">EMI</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.installmentNo} className="table-row">
              <td className="px-4 py-3">{row.installmentNo}</td>
              <td className="px-4 py-3">{money(row.principalComponent)}</td>
              <td className="px-4 py-3">{money(row.interestComponent)}</td>
              <td className="px-4 py-3">{money(row.feeComponent)}</td>
              <td className="px-4 py-3 font-bold">
                {money(row.installmentAmount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InstallmentTable({ rows }: { rows: LoanInstallment[] }) {
  if (rows.length === 0)
    return (
      <div className="mt-4 text-sm text-slate-500">
        No frozen installment schedule exists for this legacy/requested loan.
      </div>
    );
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="table-head">
          <tr>
            <th className="px-3 py-3">#</th>
            <th className="px-3 py-3">Payroll month</th>
            <th className="px-3 py-3">EMI</th>
            <th className="px-3 py-3">Principal</th>
            <th className="px-3 py-3">Interest</th>
            <th className="px-3 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="table-row">
              <td className="px-3 py-3">{row.installmentNo}</td>
              <td className="px-3 py-3">{shortDate(row.dueMonth)}</td>
              <td className="px-3 py-3 font-bold">
                {money(row.installmentAmount)}
              </td>
              <td className="px-3 py-3">{money(row.principalComponent)}</td>
              <td className="px-3 py-3">{money(row.interestComponent)}</td>
              <td className="px-3 py-3">
                <StatusBadge status={row.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FeeEditor({
  title,
  type,
  rate,
  amount,
  onChange,
}: {
  title: string;
  type: string;
  rate: number;
  amount: number;
  onChange: (type: string, rate: number, amount: number) => void;
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3">
      <span className="label">{title}</span>
      <select
        className="select"
        value={type}
        onChange={(event) => onChange(event.target.value, rate, amount)}
      >
        <option>NONE</option>
        <option>FIXED</option>
        <option>PERCENTAGE</option>
      </select>
      {type === "PERCENTAGE" && (
        <input
          className="input mt-2"
          type="number"
          min="0"
          step="0.01"
          value={rate}
          onChange={(event) =>
            onChange(type, Number(event.target.value), amount)
          }
          placeholder="%"
        />
      )}
      {type === "FIXED" && (
        <input
          className="input mt-2"
          type="number"
          min="0"
          step="0.01"
          value={amount}
          onChange={(event) => onChange(type, rate, Number(event.target.value))}
          placeholder="Amount"
        />
      )}
    </div>
  );
}

function CustomFeesEditor({
  fees,
  onChange,
}: {
  fees: LoanCustomFeePayload[];
  onChange: (fees: LoanCustomFeePayload[]) => void;
}) {
  const update = (index: number, patch: Partial<LoanCustomFeePayload>) => {
    onChange(
      fees.map((fee, feeIndex) =>
        feeIndex === index ? { ...fee, ...patch } : fee,
      ),
    );
  };

  const remove = (index: number) => {
    onChange(fees.filter((_, feeIndex) => feeIndex !== index));
  };

  const add = () => {
    onChange([
      ...fees,
      {
        name: "",
        feeType: "FIXED",
        rate: 0,
        amount: 0,
        recoveryType: "FINANCED",
      },
    ]);
  };

  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-black text-slate-900">Custom fees</h4>
          <p className="text-xs text-slate-500">
            Add any company-specific charge. Each fee can be included in EMI or
            recovered upfront/outside EMI.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={add}>
          <Plus size={15} /> Add custom fee
        </button>
      </div>

      {fees.length === 0 ? (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
          No custom fees. Service fee and Processing fee above still apply when
          configured.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {fees.map((fee, index) => (
            <div key={index} className="rounded-2xl bg-slate-50 p-4">
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1.3fr_.8fr_.8fr_.9fr_auto]">
                <label>
                  <span className="label">Fee name</span>
                  <input
                    required
                    className="input"
                    value={fee.name}
                    placeholder="e.g. Documentation Fee"
                    onChange={(event) =>
                      update(index, { name: event.target.value })
                    }
                  />
                </label>

                <label>
                  <span className="label">Type</span>
                  <select
                    className="select"
                    value={fee.feeType}
                    onChange={(event) =>
                      update(index, { feeType: event.target.value })
                    }
                  >
                    <option value="NONE">NONE</option>
                    <option value="FIXED">FIXED</option>
                    <option value="PERCENTAGE">PERCENTAGE</option>
                  </select>
                </label>

                {fee.feeType === "PERCENTAGE" ? (
                  <label>
                    <span className="label">Rate %</span>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={fee.rate}
                      onChange={(event) =>
                        update(index, { rate: Number(event.target.value) })
                      }
                    />
                  </label>
                ) : (
                  <label>
                    <span className="label">Amount</span>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={fee.feeType === "NONE"}
                      value={fee.amount}
                      onChange={(event) =>
                        update(index, { amount: Number(event.target.value) })
                      }
                    />
                  </label>
                )}

                <label>
                  <span className="label">Recovery</span>
                  <select
                    className="select"
                    value={fee.recoveryType}
                    onChange={(event) =>
                      update(index, { recoveryType: event.target.value })
                    }
                  >
                    <option value="FINANCED">Include in EMI</option>
                    <option value="UPFRONT">Upfront / outside EMI</option>
                  </select>
                </label>

                <button
                  type="button"
                  className="icon-button self-end text-rose-600"
                  title="Remove custom fee"
                  onClick={() => remove(index)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <select
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option.replaceAll("_", " ")}
          </option>
        ))}
      </select>
    </label>
  );
}

function NumberField({
  label,
  value,
  integer = false,
  onChange,
}: {
  label: string;
  value: number;
  integer?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type="number"
        min="0"
        step={integer ? "1" : "0.01"}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Metric({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-4 ${emphasis ? "bg-violet-50 text-violet-800" : "bg-slate-50 text-slate-800"}`}
    >
      <p className="text-xs font-bold uppercase tracking-wide opacity-70">
        {label}
      </p>
      <p className="mt-1 text-lg font-black">{value}</p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="font-bold text-slate-700">{value}</p>
    </div>
  );
}

function feeRuleLabel(type: string, rate: number, amount: number) {
  if (type === "PERCENTAGE") return `${rate}% of principal`;
  if (type === "FIXED") return money(amount);
  return "None";
}

function versionPayload(version: LoanPolicyVersion): LoanPolicyVersionPayload {
  return {
    effectiveFrom: today(),
    minAmount: version.minAmount,
    maxAmount: version.maxAmount,
    minInstallments: version.minInstallments,
    maxInstallments: version.maxInstallments,
    interestType: version.interestType,
    annualInterestRate: version.annualInterestRate,
    serviceFeeType: version.serviceFeeType,
    serviceFeeRate: version.serviceFeeRate,
    serviceFeeAmount: version.serviceFeeAmount,
    processingFeeType: version.processingFeeType,
    processingFeeRate: version.processingFeeRate,
    processingFeeAmount: version.processingFeeAmount,
    otherFeeType: version.otherFeeType,
    otherFeeRate: version.otherFeeRate,
    otherFeeAmount: version.otherFeeAmount,
    feesFinanced: version.feesFinanced,
    customFees: (version.customFees ?? []).map((fee) => ({
      name: fee.name,
      feeType: fee.feeType,
      rate: fee.rate,
      amount: fee.configuredAmount,
      recoveryType: fee.recoveryType,
    })),
    interestBase: version.interestBase,
    recoveryStartRule: version.recoveryStartRule,
    maxEmiSalaryPercent: version.maxEmiSalaryPercent ?? 0,
    minimumServiceMonths: version.minimumServiceMonths,
    probationEligible: version.probationEligible,
  };
}

function nextMonthStart(date: string) {
  const [year, month] = date.slice(0, 7).split("-").map(Number);
  const next = new Date(Date.UTC(year, month, 1));
  return next.toISOString().slice(0, 10);
}
