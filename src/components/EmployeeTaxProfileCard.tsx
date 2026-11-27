import { Check, Pencil, ReceiptIndianRupee, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { taxService, type TaxProfilePayload } from "../services/taxService";
import type { EmployeeTaxProfile, TaxConfiguration } from "../types";
import { ErrorAlert, LoadingBlock } from "./Feedback";
import { StatusBadge } from "./StatusBadge";

interface Props {
  employeeId: number;
  employeeName: string;
  self: boolean;
}

const money = (value?: number | null) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));

const maskPan = (pan?: string | null) => {
  if (!pan) return "Not available";
  const value = pan.trim().toUpperCase();
  if (value.length !== 10) return value;
  return `${value.slice(0, 5)}****${value.slice(-1)}`;
};

export function EmployeeTaxProfileCard({
  employeeId,
  employeeName,
  self,
}: Props) {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const canAccess = self || canManage;

  const [profile, setProfile] = useState<EmployeeTaxProfile | null>(null);
  const [configuration, setConfiguration] = useState<TaxConfiguration | null>(
    null,
  );
  const [loading, setLoading] = useState(canAccess);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({
    regimeId: 0,
    residentialStatus: "RESIDENT",
    previousEmployerIncome: "0",
    previousEmployerTds: "0",
    otherIncome: "0",
    taxCalculationMode: "AUTO",
    fixedMonthlyTax: "0",
    declarationStatus: "DRAFT",
    proofStatus: "NOT_SUBMITTED",
  });

  const load = async () => {
    if (!canAccess) return;
    setLoading(true);
    setError("");
    try {
      const config = await taxService.configuration();
      const taxProfile = self
        ? await taxService.myProfile(config.taxYear)
        : await taxService.employeeProfile(employeeId, config.taxYear);
      setConfiguration(config);
      setProfile(taxProfile);
      setForm({
        regimeId: taxProfile.regimeId,
        residentialStatus: taxProfile.residentialStatus || "RESIDENT",
        previousEmployerIncome: String(taxProfile.previousEmployerIncome ?? 0),
        previousEmployerTds: String(taxProfile.previousEmployerTds ?? 0),
        otherIncome: String(taxProfile.otherIncome ?? 0),
        taxCalculationMode: taxProfile.taxCalculationMode || "AUTO",
        fixedMonthlyTax: String(taxProfile.fixedMonthlyTax ?? 0),
        declarationStatus: taxProfile.declarationStatus || "DRAFT",
        proofStatus: taxProfile.proofStatus || "NOT_SUBMITTED",
      });
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [employeeId, self, canAccess]);

  const selectedRegime = useMemo(
    () =>
      configuration?.regimes.find((regime) => regime.id === form.regimeId) ??
      null,
    [configuration, form.regimeId],
  );

  const save = async () => {
    if (!profile || !configuration || !form.regimeId) return;
    setSaving(true);
    setError("");
    try {
      const payload: TaxProfilePayload = {
        regimeId: form.regimeId,
        // PAN is deliberately not editable here. Employee Documents -> PAN Card
        // remains the single source of truth and the backend syncs it automatically.
        pan: null,
        residentialStatus: form.residentialStatus,
        previousEmployerIncome: Number(form.previousEmployerIncome || 0),
        previousEmployerTds: Number(form.previousEmployerTds || 0),
        otherIncome: Number(form.otherIncome || 0),
        taxCalculationMode: form.taxCalculationMode,
        fixedMonthlyTax:
          form.taxCalculationMode === "FIXED"
            ? Number(form.fixedMonthlyTax || 0)
            : null,
        declarationStatus: form.declarationStatus,
        proofStatus: form.proofStatus,
        declarations: profile.declarations.map((item) => ({
          deductionRuleId: item.deductionRuleId,
          declaredAmount: Number(item.declaredAmount ?? 0),
          approvedAmount: Number(item.approvedAmount ?? 0),
          proofReference: item.proofReference ?? null,
          status: item.status,
        })),
      };

      const updated = self
        ? await taxService.saveMyProfile(payload, configuration.taxYear)
        : await taxService.saveEmployeeProfile(
            employeeId,
            payload,
            configuration.taxYear,
          );
      setProfile(updated);
      setEditOpen(false);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  if (!canAccess) {
    return (
      <section className="card p-6">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/40">
            <ReceiptIndianRupee size={17} />
          </div>
          <div>
            <h2 className="font-bold">Tax profile</h2>
            <p className="mt-1 text-xs text-slate-500">
              Restricted to the employee, HR and Admin.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="card p-6">
        <LoadingBlock label="Loading tax profile…" />
      </section>
    );
  }

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/40">
            <ReceiptIndianRupee size={17} />
          </div>
          <div>
            <h2 className="font-bold">Tax profile</h2>
            <p className="mt-1 text-xs text-slate-500">
              PAN comes from Documents. Tax regime and fixed monthly tax are
              maintained here.
            </p>
          </div>
        </div>
        {profile && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setEditOpen(true)}
          >
            <Pencil size={15} /> Edit tax regime
          </button>
        )}
      </div>

      <div className="mt-5">
        <ErrorAlert message={error} />
      </div>

      {profile ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TaxInfo label="Financial year" value={profile.taxYear} />
          <TaxInfo label="PAN" value={maskPan(profile.pan)} />
          <TaxInfo label="Tax regime" value={profile.regimeName} />
          <TaxInfo
            label="Residential status"
            value={profile.residentialStatus}
          />
          <TaxInfo
            label="Previous employer income"
            value={money(profile.previousEmployerIncome)}
          />
          <TaxInfo
            label="Previous employer TDS"
            value={money(profile.previousEmployerTds)}
          />
          <TaxInfo
            label="Other taxable income"
            value={money(profile.otherIncome)}
          />
          <TaxInfo
            label="Tax method"
            value={
              profile.taxCalculationMode === "FIXED"
                ? "Fixed monthly tax"
                : "Automatic tax calculation"
            }
          />
          <TaxInfo
            label="Monthly tax"
            value={
              profile.taxCalculationMode === "FIXED"
                ? money(profile.fixedMonthlyTax)
                : "Calculated by payroll"
            }
          />
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
              Declaration
            </div>
            <div className="mt-1.5">
              <StatusBadge status={profile.declarationStatus} />
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">
          Tax profile is not available. It will be created automatically for the
          active financial year when tax masters are configured.
        </p>
      )}

      {editOpen && profile && configuration && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-black">Edit tax profile</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {employeeName} · FY {profile.taxYear}
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setEditOpen(false)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto p-6">
              <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 text-sm dark:border-violet-900/50 dark:bg-violet-950/20">
                <strong>PAN: {maskPan(profile.pan)}</strong>
                <p className="mt-1 text-xs text-slate-500">
                  Update PAN from Employee Profile → Documents → PAN Card. It is
                  not maintained twice.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label>
                  <span className="label">Tax regime</span>
                  <select
                    className="select"
                    value={form.regimeId}
                    onChange={(event) =>
                      setForm({ ...form, regimeId: Number(event.target.value) })
                    }
                  >
                    {configuration.regimes
                      .filter((regime) => regime.status === "ACTIVE")
                      .map((regime) => (
                        <option key={regime.id} value={regime.id}>
                          {regime.name}
                          {regime.defaultRegime ? " · Default" : ""}
                        </option>
                      ))}
                  </select>
                  {selectedRegime && (
                    <span className="mt-1 block text-xs text-slate-500">
                      Selected: {selectedRegime.code}
                    </span>
                  )}
                </label>

                <label>
                  <span className="label">Residential status</span>
                  <select
                    className="select"
                    value={form.residentialStatus}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        residentialStatus: event.target.value,
                      })
                    }
                  >
                    <option value="RESIDENT">Resident</option>
                    <option value="NON_RESIDENT">Non-resident</option>
                    <option value="RNOR">
                      Resident but not ordinarily resident
                    </option>
                  </select>
                </label>

                <MoneyField
                  label="Previous employer income"
                  value={form.previousEmployerIncome}
                  onChange={(value) =>
                    setForm({ ...form, previousEmployerIncome: value })
                  }
                />
                <MoneyField
                  label="Previous employer TDS"
                  value={form.previousEmployerTds}
                  onChange={(value) =>
                    setForm({ ...form, previousEmployerTds: value })
                  }
                />
                <MoneyField
                  label="Other taxable income"
                  value={form.otherIncome}
                  onChange={(value) => setForm({ ...form, otherIncome: value })}
                />

                {canManage && (
                  <>
                    <label>
                      <span className="label">Tax calculation</span>
                      <select
                        className="select"
                        value={form.taxCalculationMode}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            taxCalculationMode: event.target.value,
                          })
                        }
                      >
                        <option value="AUTO">Automatic from tax engine</option>
                        <option value="FIXED">Fixed monthly tax</option>
                      </select>
                    </label>
                    {form.taxCalculationMode === "FIXED" && (
                      <MoneyField
                        label="Fixed monthly tax / TDS"
                        value={form.fixedMonthlyTax}
                        onChange={(value) =>
                          setForm({ ...form, fixedMonthlyTax: value })
                        }
                      />
                    )}
                  </>
                )}

                <label>
                  <span className="label">Declaration status</span>
                  <select
                    className="select"
                    value={form.declarationStatus}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        declarationStatus: event.target.value,
                      })
                    }
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="SUBMITTED">Submitted</option>
                    <option value="APPROVED">Approved</option>
                  </select>
                </label>

                <label>
                  <span className="label">Proof status</span>
                  <select
                    className="select"
                    value={form.proofStatus}
                    onChange={(event) =>
                      setForm({ ...form, proofStatus: event.target.value })
                    }
                  >
                    <option value="NOT_SUBMITTED">Not submitted</option>
                    <option value="SUBMITTED">Submitted</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={saving}
                onClick={() => void save()}
              >
                <Check size={16} /> {saving ? "Saving…" : "Save tax profile"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function TaxInfo({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
        {label}
      </div>
      <div className="mt-1.5 font-semibold text-slate-800 dark:text-slate-100">
        {value || "—"}
      </div>
    </div>
  );
}

function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type="number"
        min="0"
        step="0.01"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
