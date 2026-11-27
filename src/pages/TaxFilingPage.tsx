import { Calculator, Save, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmployeePicker } from "../components/EmployeePicker";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { taxService } from "../services/taxService";
import type {
  EmployeeTaxProfile,
  IndianTaxRegime,
  IndianTaxSlab,
  TaxConfiguration,
  TdsCalculation,
} from "../types";
import { money } from "../utils/format";

interface EditableProfile {
  regimeId: number;
  pan: string;
  residentialStatus: string;
  previousEmployerIncome: string;
  previousEmployerTds: string;
  otherIncome: string;
  declarationStatus: string;
  proofStatus: string;
  declarations: Record<
    number,
    {
      declaredAmount: string;
      approvedAmount: string;
      proofReference: string;
      status: string;
    }
  >;
}

interface EditableRegime {
  standardDeduction: string;
  rebateIncomeLimit: string;
  maxRebate: string;
  cessRate: string;
  defaultRegime: boolean;
  status: string;
  slabs: Array<{
    ageCategory: string;
    minIncome: string;
    maxIncome: string;
    taxRate: string;
  }>;
}

export default function TaxFilingPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const isHr = user?.role === "HR";
  const canManageEmployees = isAdmin || isHr;

  const [configuration, setConfiguration] = useState<TaxConfiguration | null>(
    null,
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(
    null,
  );
  const [profile, setProfile] = useState<EmployeeTaxProfile | null>(null);
  const [profileForm, setProfileForm] = useState<EditableProfile | null>(null);
  const [tdsHistory, setTdsHistory] = useState<TdsCalculation[]>([]);
  const [regimeForms, setRegimeForms] = useState<
    Record<number, EditableRegime>
  >({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadConfiguration = async () => {
    const data = await taxService.configuration();
    setConfiguration(data);
    setRegimeForms(
      Object.fromEntries(
        data.regimes.map((regime) => [
          regime.id,
          {
            standardDeduction: String(regime.standardDeduction),
            rebateIncomeLimit: String(regime.rebateIncomeLimit),
            maxRebate: String(regime.maxRebate),
            cessRate: String(regime.cessRate),
            defaultRegime: regime.defaultRegime,
            status: regime.status,
            slabs: regime.slabs.map((slab) => ({
              ageCategory: slab.ageCategory,
              minIncome: String(slab.minIncome),
              maxIncome: slab.maxIncome == null ? "" : String(slab.maxIncome),
              taxRate: String(slab.taxRate),
            })),
          },
        ]),
      ),
    );
    return data;
  };

  const makeProfileForm = (
    value: EmployeeTaxProfile,
    config: TaxConfiguration,
  ): EditableProfile => {
    const declarations: EditableProfile["declarations"] = {};
    for (const rule of config.deductionRules) {
      const existing = value.declarations.find(
        (item) => item.deductionRuleId === rule.id,
      );
      declarations[rule.id] = {
        declaredAmount: String(existing?.declaredAmount ?? 0),
        approvedAmount: String(existing?.approvedAmount ?? 0),
        proofReference: existing?.proofReference ?? "",
        status: existing?.status ?? "DECLARED",
      };
    }
    return {
      regimeId: value.regimeId,
      pan: value.pan ?? "",
      residentialStatus: value.residentialStatus,
      previousEmployerIncome: String(value.previousEmployerIncome ?? 0),
      previousEmployerTds: String(value.previousEmployerTds ?? 0),
      otherIncome: String(value.otherIncome ?? 0),
      declarationStatus: value.declarationStatus,
      proofStatus: value.proofStatus,
      declarations,
    };
  };

  const loadProfile = async (
    config: TaxConfiguration,
    employeeId?: number | null,
  ) => {
    const value = employeeId
      ? await taxService.employeeProfile(employeeId, config.taxYear)
      : isAdmin
        ? null
        : await taxService.myProfile(config.taxYear);

    if (!value) {
      setProfile(null);
      setProfileForm(null);
      setTdsHistory([]);
      return;
    }

    setProfile(value);
    setProfileForm(makeProfileForm(value, config));
    const history = employeeId
      ? await taxService.employeeTds(value.employeeId, config.taxYear)
      : await taxService.myTds(config.taxYear);
    setTdsHistory(history);
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError("");
      try {
        const config = await loadConfiguration();
        await loadProfile(config, null);
      } catch (e) {
        setError(apiErrorMessage(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selectedRegime = useMemo(
    () =>
      configuration?.regimes.find(
        (item) => item.id === profileForm?.regimeId,
      ) ?? null,
    [configuration, profileForm?.regimeId],
  );

  const visibleRules = useMemo(() => {
    if (!configuration || !selectedRegime) return [];
    return configuration.deductionRules.filter(
      (rule) =>
        rule.regimeCode === "BOTH" || rule.regimeCode === selectedRegime.code,
    );
  }, [configuration, selectedRegime]);

  const selectEmployee = async (employeeId: number | null) => {
    setSelectedEmployeeId(employeeId);
    if (!configuration) return;
    setLoading(true);
    setError("");
    try {
      await loadProfile(configuration, employeeId);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    if (!configuration || !profileForm || !profile) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        regimeId: profileForm.regimeId,
        pan: null, // PAN is sourced from Employee Documents by the backend.
        residentialStatus: profileForm.residentialStatus,
        previousEmployerIncome: Number(profileForm.previousEmployerIncome || 0),
        previousEmployerTds: Number(profileForm.previousEmployerTds || 0),
        otherIncome: Number(profileForm.otherIncome || 0),
        declarationStatus: profileForm.declarationStatus,
        proofStatus: profileForm.proofStatus,
        declarations: visibleRules.map((rule) => ({
          deductionRuleId: rule.id,
          declaredAmount: Number(
            profileForm.declarations[rule.id]?.declaredAmount || 0,
          ),
          approvedAmount: canManageEmployees
            ? Number(profileForm.declarations[rule.id]?.approvedAmount || 0)
            : undefined,
          proofReference:
            profileForm.declarations[rule.id]?.proofReference || null,
          status: profileForm.declarations[rule.id]?.status || "DECLARED",
        })),
      };

      const saved = selectedEmployeeId
        ? await taxService.saveEmployeeProfile(
            profile.employeeId,
            payload,
            configuration.taxYear,
          )
        : await taxService.saveMyProfile(payload, configuration.taxYear);
      setProfile(saved);
      setProfileForm(makeProfileForm(saved, configuration));
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const updateRegimeForm = (id: number, patch: Partial<EditableRegime>) => {
    setRegimeForms((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  };

  const updateSlab = (
    regimeId: number,
    index: number,
    key: keyof EditableRegime["slabs"][number],
    value: string,
  ) => {
    const form = regimeForms[regimeId];
    if (!form) return;
    updateRegimeForm(regimeId, {
      slabs: form.slabs.map((slab, i) =>
        i === index ? { ...slab, [key]: value } : slab,
      ),
    });
  };

  const saveRegime = async (regime: IndianTaxRegime) => {
    const form = regimeForms[regime.id];
    if (!form || !configuration) return;
    setSaving(true);
    setError("");
    try {
      await taxService.updateRegime(regime.id, {
        standardDeduction: Number(form.standardDeduction || 0),
        rebateIncomeLimit: Number(form.rebateIncomeLimit || 0),
        maxRebate: Number(form.maxRebate || 0),
        cessRate: Number(form.cessRate || 0),
        defaultRegime: form.defaultRegime,
        status: form.status,
      });
      await taxService.replaceSlabs(
        regime.id,
        form.slabs.map((slab) => ({
          ageCategory: slab.ageCategory,
          minIncome: Number(slab.minIncome || 0),
          maxIncome: slab.maxIncome.trim() ? Number(slab.maxIncome) : null,
          taxRate: Number(slab.taxRate || 0),
        })),
      );
      const config = await loadConfiguration();
      if (profile) await loadProfile(config, selectedEmployeeId);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !configuration)
    return <LoadingBlock label="Loading Tax & TDS…" />;

  return (
    <div>
      <PageHeader
        title="Tax & TDS"
        description="Indian salary tax configuration, employee regime declarations and payroll TDS for the active Tax Year."
      />
      <ErrorAlert message={error} />

      {configuration && (
        <section className="card mb-6 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-violet-600">
                Active Tax Year
              </p>
              <h2 className="mt-1 text-2xl font-black">
                {configuration.taxYear}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {configuration.startDate} to {configuration.endDate}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
              New Tax Regime is the default unless the employee selects Old Tax
              Regime.
            </div>
          </div>
        </section>
      )}

      {canManageEmployees && (
        <section className="mb-6">
          <EmployeePicker
            label="Employee Tax Profile"
            value={selectedEmployeeId}
            onChange={(employee) => void selectEmployee(employee?.id ?? null)}
          />
        </section>
      )}

      {profileForm && profile && configuration && (
        <section className="card mb-6 p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="section-title">
                {canManageEmployees
                  ? `${profile.employeeName} · Tax Profile`
                  : "My Tax Profile"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {profile.employeeCode} · Age category: {profile.ageCategory}
              </p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-700">
              {profile.regimeName}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label>
              <span className="label">Tax Regime</span>
              <select
                className="select"
                value={profileForm.regimeId}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    regimeId: Number(e.target.value),
                  })
                }
              >
                {configuration.regimes
                  .filter((r) => r.status === "ACTIVE")
                  .map((regime) => (
                    <option key={regime.id} value={regime.id}>
                      {regime.name}
                      {regime.defaultRegime ? " · Default" : ""}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              <span className="label">PAN</span>
              <input
                className="input uppercase bg-slate-50 dark:bg-slate-900/30"
                maxLength={10}
                placeholder=""
                value={profileForm.pan}
                readOnly
                title="PAN is fetched from the employee's active PAN Card document."
              />
              <span className="mt-1 block text-xs text-slate-500">
                Fetched from Employee Documents → PAN Card. If no PAN document
                number is available, this stays blank.
              </span>
            </label>
            <label>
              <span className="label">Residential Status</span>
              <select
                className="select"
                value={profileForm.residentialStatus}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    residentialStatus: e.target.value,
                  })
                }
              >
                <option>RESIDENT</option>
                <option>NON_RESIDENT</option>
              </select>
            </label>
            <label>
              <span className="label">Declaration Status</span>
              <select
                className="select"
                value={profileForm.declarationStatus}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    declarationStatus: e.target.value,
                  })
                }
              >
                <option>DRAFT</option>
                <option>SUBMITTED</option>
                {canManageEmployees && <option>VERIFIED</option>}
              </select>
            </label>
            <label>
              <span className="label">Previous Employer Income</span>
              <input
                className="input"
                type="number"
                min="0"
                value={profileForm.previousEmployerIncome}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    previousEmployerIncome: e.target.value,
                  })
                }
              />
            </label>
            <label>
              <span className="label">Previous Employer TDS</span>
              <input
                className="input"
                type="number"
                min="0"
                value={profileForm.previousEmployerTds}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    previousEmployerTds: e.target.value,
                  })
                }
              />
            </label>
            <label>
              <span className="label">Other Taxable Income</span>
              <input
                className="input"
                type="number"
                min="0"
                value={profileForm.otherIncome}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    otherIncome: e.target.value,
                  })
                }
              />
            </label>
            <label>
              <span className="label">Proof Status</span>
              <select
                className="select"
                value={profileForm.proofStatus}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    proofStatus: e.target.value,
                  })
                }
              >
                <option>NOT_SUBMITTED</option>
                <option>SUBMITTED</option>
                {canManageEmployees && (
                  <>
                    <option>VERIFIED</option>
                    <option>REJECTED</option>
                  </>
                )}
              </select>
            </label>
          </div>

          <div className="mt-6">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={18} className="text-violet-600" />
              <h3 className="font-black">Eligible Declarations</h3>
            </div>
            {visibleRules.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                No employee deduction declarations are configured for this
                regime. The standard deduction is applied automatically.
              </div>
            ) : (
              <div className="table-shell overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Declaration</th>
                      <th className="px-4 py-3">Limit</th>
                      <th className="px-4 py-3">Declared</th>
                      {canManageEmployees && (
                        <th className="px-4 py-3">Approved</th>
                      )}
                      <th className="px-4 py-3">Proof reference</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRules.map((rule) => {
                      const row = profileForm.declarations[rule.id] ?? {
                        declaredAmount: "0",
                        approvedAmount: "0",
                        proofReference: "",
                        status: "DECLARED",
                      };
                      return (
                        <tr key={rule.id} className="table-row">
                          <td className="px-4 py-3">
                            <p className="font-bold">{rule.displayName}</p>
                            <p className="text-xs text-slate-500">
                              {rule.description}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            {rule.maxAmount == null
                              ? "As applicable"
                              : money(rule.maxAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <input
                              className="input"
                              type="number"
                              min="0"
                              value={row.declaredAmount}
                              onChange={(e) =>
                                setProfileForm({
                                  ...profileForm,
                                  declarations: {
                                    ...profileForm.declarations,
                                    [rule.id]: {
                                      ...row,
                                      declaredAmount: e.target.value,
                                    },
                                  },
                                })
                              }
                            />
                          </td>
                          {canManageEmployees && (
                            <td className="px-4 py-3">
                              <input
                                className="input"
                                type="number"
                                min="0"
                                value={row.approvedAmount}
                                onChange={(e) =>
                                  setProfileForm({
                                    ...profileForm,
                                    declarations: {
                                      ...profileForm.declarations,
                                      [rule.id]: {
                                        ...row,
                                        approvedAmount: e.target.value,
                                      },
                                    },
                                  })
                                }
                              />
                            </td>
                          )}
                          <td className="px-4 py-3">
                            <input
                              className="input"
                              value={row.proofReference}
                              onChange={(e) =>
                                setProfileForm({
                                  ...profileForm,
                                  declarations: {
                                    ...profileForm.declarations,
                                    [rule.id]: {
                                      ...row,
                                      proofReference: e.target.value,
                                    },
                                  },
                                })
                              }
                            />
                          </td>
                          <td className="px-4 py-3">
                            <select
                              className="select"
                              value={row.status}
                              onChange={(e) =>
                                setProfileForm({
                                  ...profileForm,
                                  declarations: {
                                    ...profileForm.declarations,
                                    [rule.id]: {
                                      ...row,
                                      status: e.target.value,
                                    },
                                  },
                                })
                              }
                            >
                              <option>DECLARED</option>
                              <option>SUBMITTED</option>
                              {canManageEmployees && (
                                <>
                                  <option>APPROVED</option>
                                  <option>REJECTED</option>
                                </>
                              )}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn-primary mt-5"
            disabled={saving}
            onClick={() => void saveProfile()}
          >
            <Save size={16} />
            {saving ? "Saving…" : "Save Tax Profile"}
          </button>
        </section>
      )}

      {configuration && (
        <section className="mb-6 space-y-4">
          <div>
            <h2 className="section-title">Tax Regimes & Slabs</h2>
            <p className="text-sm text-slate-500">
              Progressive annual slabs used by payroll TDS for Tax Year{" "}
              {configuration.taxYear}.
            </p>
          </div>
          {configuration.regimes.map((regime) => {
            const form = regimeForms[regime.id];
            return (
              <div key={regime.id} className="card p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black">{regime.name}</h3>
                    <p className="text-xs font-bold uppercase tracking-wider text-violet-600">
                      {regime.code}
                      {regime.defaultRegime ? " · DEFAULT" : ""}
                    </p>
                  </div>
                  <div className="text-right text-sm text-slate-500">
                    Standard deduction{" "}
                    <strong className="text-slate-900">
                      {money(regime.standardDeduction)}
                    </strong>
                  </div>
                </div>

                {isAdmin && form && (
                  <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                    <label>
                      <span className="label">Standard deduction</span>
                      <input
                        className="input"
                        type="number"
                        value={form.standardDeduction}
                        onChange={(e) =>
                          updateRegimeForm(regime.id, {
                            standardDeduction: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      <span className="label">Rebate income limit</span>
                      <input
                        className="input"
                        type="number"
                        value={form.rebateIncomeLimit}
                        onChange={(e) =>
                          updateRegimeForm(regime.id, {
                            rebateIncomeLimit: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      <span className="label">Maximum rebate</span>
                      <input
                        className="input"
                        type="number"
                        value={form.maxRebate}
                        onChange={(e) =>
                          updateRegimeForm(regime.id, {
                            maxRebate: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      <span className="label">Cess %</span>
                      <input
                        className="input"
                        type="number"
                        step="0.01"
                        value={form.cessRate}
                        onChange={(e) =>
                          updateRegimeForm(regime.id, {
                            cessRate: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label className="flex items-end gap-2 pb-3">
                      <input
                        type="checkbox"
                        checked={form.defaultRegime}
                        onChange={(e) =>
                          updateRegimeForm(regime.id, {
                            defaultRegime: e.target.checked,
                          })
                        }
                      />
                      <span className="font-bold">Default regime</span>
                    </label>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="table-head">
                      <tr>
                        <th className="px-4 py-3">Age Category</th>
                        <th className="px-4 py-3">Income From</th>
                        <th className="px-4 py-3">Income To</th>
                        <th className="px-4 py-3">Tax Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(isAdmin && form ? form.slabs : regime.slabs).map(
                        (slab, index) => {
                          const editable =
                            slab as EditableRegime["slabs"][number];
                          const readonly = slab as IndianTaxSlab;
                          return (
                            <tr
                              key={`${regime.id}-${index}`}
                              className="table-row"
                            >
                              <td className="px-4 py-3">
                                {isAdmin && form ? (
                                  <input
                                    className="input"
                                    value={editable.ageCategory}
                                    onChange={(e) =>
                                      updateSlab(
                                        regime.id,
                                        index,
                                        "ageCategory",
                                        e.target.value,
                                      )
                                    }
                                  />
                                ) : (
                                  readonly.ageCategory
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {isAdmin && form ? (
                                  <input
                                    className="input"
                                    type="number"
                                    value={editable.minIncome}
                                    onChange={(e) =>
                                      updateSlab(
                                        regime.id,
                                        index,
                                        "minIncome",
                                        e.target.value,
                                      )
                                    }
                                  />
                                ) : (
                                  money(readonly.minIncome)
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {isAdmin && form ? (
                                  <input
                                    className="input"
                                    type="number"
                                    placeholder="No maximum"
                                    value={editable.maxIncome}
                                    onChange={(e) =>
                                      updateSlab(
                                        regime.id,
                                        index,
                                        "maxIncome",
                                        e.target.value,
                                      )
                                    }
                                  />
                                ) : readonly.maxIncome == null ? (
                                  "No limit"
                                ) : (
                                  money(readonly.maxIncome)
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {isAdmin && form ? (
                                  <input
                                    className="input"
                                    type="number"
                                    step="0.01"
                                    value={editable.taxRate}
                                    onChange={(e) =>
                                      updateSlab(
                                        regime.id,
                                        index,
                                        "taxRate",
                                        e.target.value,
                                      )
                                    }
                                  />
                                ) : (
                                  `${readonly.taxRate}%`
                                )}
                              </td>
                            </tr>
                          );
                        },
                      )}
                    </tbody>
                  </table>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    className="btn-primary mt-4"
                    disabled={saving}
                    onClick={() => void saveRegime(regime)}
                  >
                    <Save size={16} />
                    Save {regime.name}
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      {(profile || !canManageEmployees) && (
        <section className="card p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Calculator size={18} className="text-violet-600" />
            <h2 className="section-title">TDS History</h2>
          </div>
          {tdsHistory.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
              No payroll TDS calculation has been generated for this tax year
              yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1650px] text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3">Regime</th>
                    <th className="px-4 py-3">Actual taxable YTD</th>
                    <th className="px-4 py-3">Future projected salary</th>
                    <th className="px-4 py-3">HRA exemption</th>
                    <th className="px-4 py-3">Taxable income</th>
                    <th className="px-4 py-3">87A relief</th>
                    <th className="px-4 py-3">Surcharge relief</th>
                    <th className="px-4 py-3">Annual tax</th>
                    <th className="px-4 py-3">TDS already</th>
                    <th className="px-4 py-3">Monthly TDS</th>
                  </tr>
                </thead>
                <tbody>
                  {tdsHistory.map((row) => (
                    <tr key={row.id} className="table-row">
                      <td className="px-4 py-3 font-bold">{row.payMonth}</td>
                      <td className="px-4 py-3">{row.regimeName}</td>
                      <td className="px-4 py-3">
                        {money(row.actualTaxableIncomeYtd)}
                      </td>
                      <td className="px-4 py-3">
                        {money(row.projectedRemainingSalary)}
                      </td>
                      <td className="px-4 py-3">{money(row.hraExemption)}</td>
                      <td className="px-4 py-3">{money(row.taxableIncome)}</td>
                      <td className="px-4 py-3">
                        {money(row.rebateMarginalRelief)}
                      </td>
                      <td className="px-4 py-3">
                        {money(row.surchargeMarginalRelief)}
                      </td>
                      <td className="px-4 py-3">
                        {money(row.annualTaxLiability)}
                      </td>
                      <td className="px-4 py-3">
                        {money(row.tdsAlreadyDeducted)}
                      </td>
                      <td className="px-4 py-3 font-black text-violet-700">
                        {money(row.monthlyTds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
