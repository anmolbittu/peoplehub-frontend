import {
  Calculator,
  Check,
  Plus,
  ReceiptIndianRupee,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { apiErrorMessage } from "../services/api";
import {
  statutoryService,
  type StatutoryRulePayload,
} from "../services/statutoryService";
import {
  taxService,
  type TaxProfilePayload,
  type TaxRegimePayload,
} from "../services/taxService";

import type {
  Employee,
  EmployeeTaxProfile,
  IndianTaxRegime,
  StatutoryRule,
  TaxConfiguration,
} from "../types";

import { money } from "../utils/format";
import { ErrorAlert, LoadingBlock } from "./Feedback";

interface Props {
  employees: Employee[];
  showPf?: boolean;
  showCessEditor?: boolean;
}

type EditableSlab = {
  ageCategory: string;
  minIncome: string;
  maxIncome: string;
  fixedTaxAmount: string;
  taxRate: string;
};

type RegimeForm = {
  standardDeduction: string;
  rebateIncomeLimit: string;
  maxRebate: string;
  cessRate: string;
  defaultRegime: boolean;
  status: string;
  slabs: EditableSlab[];
};

type PfForm = {
  employeeRate: string;
  employerRate: string;
  wageCeiling: string;
  epsRate: string;
  epsWageCeiling: string;
  effectiveFrom: string;
  status: string;
};

const today = () => new Date().toISOString().slice(0, 10);

const numeric = (value: string) => {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const optionalNumeric = (value: string) => {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const percentage = (base: number, rate: number) =>
  Math.round(((base * rate) / 100 + Number.EPSILON) * 100) / 100;

function toRegimeForm(regime: IndianTaxRegime): RegimeForm {
  return {
    standardDeduction: String(regime.standardDeduction ?? 0),
    rebateIncomeLimit: String(regime.rebateIncomeLimit ?? 0),
    maxRebate: String(regime.maxRebate ?? 0),
    cessRate: String(regime.cessRate ?? 0),
    defaultRegime: regime.defaultRegime,
    status: regime.status,
    slabs: regime.slabs.map((slab) => ({
      ageCategory: slab.ageCategory,
      minIncome: String(slab.minIncome ?? 0),
      maxIncome: slab.maxIncome == null ? "" : String(slab.maxIncome),
      fixedTaxAmount:
        slab.fixedTaxAmount == null ? "" : String(slab.fixedTaxAmount),
      taxRate: String(slab.taxRate ?? 0),
    })),
  };
}

export function PayrollRuleMasters({
  employees,
  showPf = true,
  showCessEditor = true,
}: Props) {
  const { navigation } = useWorkspaceAccess();
  const isAdmin = navigation?.role === "ADMIN";
  const canManageTds = (isAdmin || navigation?.role === "HR") && navigation?.permissions["TAX.EDIT"] === true;
  const [canEditTax,setCanEditTax]=useState(false);
  const [taxNotice,setTaxNotice]=useState("");
  useEffect(()=>{let active=true; taxService.editAccess().then(v=>{if(active)setCanEditTax(v);}).catch(()=>{if(active)setCanEditTax(false);});return()=>{active=false;};},[]);

  const [configuration, setConfiguration] = useState<TaxConfiguration | null>(
    null,
  );
  const [regimeForms, setRegimeForms] = useState<Record<number, RegimeForm>>(
    {},
  );
  const [newSlabIndex,setNewSlabIndex]=useState<number|null>(null);
  const [activeRegimeId, setActiveRegimeId] = useState<number | null>(null);

  const [pfRule, setPfRule] = useState<StatutoryRule | null>(null);
  const [pfForm, setPfForm] = useState<PfForm>({
    employeeRate: "",
    employerRate: "",
    wageCeiling: "",
    epsRate: "",
    epsWageCeiling: "",
    effectiveFrom: today(),
    status: "ACTIVE",
  });
  const [pfExampleWage, setPfExampleWage] = useState("20000");

  const [profiles, setProfiles] = useState<EmployeeTaxProfile[]>([]);
  const [tdsEmployeeId, setTdsEmployeeId] = useState(0);
  const [tdsProfile, setTdsProfile] = useState<EmployeeTaxProfile | null>(null);
  const [tdsMode, setTdsMode] = useState<"AUTO" | "FIXED">("FIXED");
  const [fixedTax, setFixedTax] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");

    try {
      const [taxConfig, rules] = await Promise.all([
        taxService.configuration(),
        statutoryService.rules(),
      ]);

      setConfiguration(taxConfig);
      setRegimeForms(
        Object.fromEntries(
          taxConfig.regimes.map((regime) => [regime.id, toRegimeForm(regime)]),
        ),
      );

      const preferred =
        taxConfig.regimes.find((regime) => regime.code === "NEW") ??
        taxConfig.regimes.find((regime) => regime.defaultRegime) ??
        taxConfig.regimes[0] ??
        null;

      setActiveRegimeId((current) => current ?? preferred?.id ?? null);

      const currentPf =
        rules.find(
          (rule) =>
            rule.ruleType?.toUpperCase() === "PF" &&
            rule.status?.toUpperCase() === "ACTIVE",
        ) ??
        rules.find((rule) => rule.ruleType?.toUpperCase() === "PF") ??
        null;

      setPfRule(currentPf);

      setPfForm({
        employeeRate:
          currentPf?.employeeRate == null ? "" : String(currentPf.employeeRate),
        employerRate:
          currentPf?.employerRate == null ? "" : String(currentPf.employerRate),
        wageCeiling:
          currentPf?.wageCeiling == null ? "" : String(currentPf.wageCeiling),
        epsRate:
          currentPf?.secondaryRate == null
            ? ""
            : String(currentPf.secondaryRate),
        epsWageCeiling:
          currentPf?.secondaryWageCeiling == null
            ? ""
            : String(currentPf.secondaryWageCeiling),
        effectiveFrom: currentPf?.effectiveFrom ?? today(),
        status: currentPf?.status ?? "ACTIVE",
      });
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!canManageTds || !configuration || employees.length === 0) return;

    let active = true;

    const loadProfiles = async () => {
      const results = await Promise.allSettled(
        employees.map((employee) =>
          taxService.employeeProfile(employee.id, configuration.taxYear),
        ),
      );

      if (!active) return;

      setProfiles(
        results.flatMap((result) =>
          result.status === "fulfilled" ? [result.value] : [],
        ),
      );
    };

    void loadProfiles();

    return () => {
      active = false;
    };
  }, [canManageTds, configuration, employees]);

  const activeRegime =
    configuration?.regimes.find((regime) => regime.id === activeRegimeId) ??
    null;

  const activeRegimeForm =
    activeRegimeId == null ? null : (regimeForms[activeRegimeId] ?? null);

  const updateRegimeForm = (regimeId: number, patch: Partial<RegimeForm>) => {
    setRegimeForms((current) => ({
      ...current,
      [regimeId]: {
        ...current[regimeId],
        ...patch,
      },
    }));
  };

  const updateSlab = (
    regimeId: number,
    index: number,
    key: keyof EditableSlab,
    value: string,
  ) => {
    const current = regimeForms[regimeId];
    if (!current) return;

    updateRegimeForm(regimeId, {
      slabs: current.slabs.map((slab, currentIndex) =>
        currentIndex === index ? { ...slab, [key]: value } : slab,
      ),
    });
  };

  const addSlab = (regimeId: number) => {
    if (!canEditTax || saving) return;
    const current=regimeForms[regimeId]; if(!current)return;
    const last=current.slabs[current.slabs.length-1];
    updateRegimeForm(regimeId,{slabs:[...current.slabs,{ageCategory:last?.ageCategory??"ALL",minIncome:last?.maxIncome??"",maxIncome:"",fixedTaxAmount:"",taxRate:""}]});
    setNewSlabIndex(current.slabs.length);
    setTaxNotice("New slab added below. Enter its values and save tax slabs. Review the preceding slab's upper bound.");
  };

  const removeSlab = (regimeId: number, index: number) => {
    const current = regimeForms[regimeId];
    if (!current) return;

    updateRegimeForm(regimeId, {
      slabs: current.slabs.filter((_, currentIndex) => currentIndex !== index),
    });
  };

  const saveTax = async () => {
    if (!activeRegime || !activeRegimeForm || !canEditTax) return;

    setSaving(true);
    setError("");

    try {
      const payload: TaxRegimePayload = {
        standardDeduction: numeric(activeRegimeForm.standardDeduction),
        rebateIncomeLimit: numeric(activeRegimeForm.rebateIncomeLimit),
        maxRebate: numeric(activeRegimeForm.maxRebate),
        cessRate: numeric(activeRegimeForm.cessRate),
        defaultRegime: activeRegimeForm.defaultRegime,
        status: activeRegimeForm.status,
      };

      if (!activeRegimeForm.slabs.length || activeRegimeForm.slabs.some(s=>!s.minIncome.trim()||!s.taxRate.trim()||!Number.isFinite(Number(s.minIncome))||!Number.isFinite(Number(s.taxRate))||Number(s.minIncome)<0||Number(s.taxRate)<0||Number(s.taxRate)>100||(s.maxIncome.trim()&&Number(s.maxIncome)<Number(s.minIncome)))) throw new Error("Enter a valid minimum income and tax rate for each slab; maximum must not be below minimum.");
      await taxService.saveConfiguration(
        activeRegime.id, payload,
        activeRegimeForm.slabs.map((slab) => ({
          ageCategory: slab.ageCategory.trim() || "ALL",
          minIncome: numeric(slab.minIncome),
          maxIncome: slab.maxIncome.trim() ? numeric(slab.maxIncome) : null,
          fixedTaxAmount: slab.fixedTaxAmount.trim()
            ? numeric(slab.fixedTaxAmount)
            : null,
          taxRate: numeric(slab.taxRate),
        })),
      );

      await load();
      setTaxNotice("Tax configuration saved.");
      setNewSlabIndex(null);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const savePf = async () => {
    setSaving(true);
    setError("");

    try {
      const payload: StatutoryRulePayload = {
        ruleType: "PF",
        stateCode: null,
        name: pfRule?.name ?? "Provident Fund / EPS",
        employeeRate: optionalNumeric(pfForm.employeeRate),
        employerRate: optionalNumeric(pfForm.employerRate),
        wageCeiling: optionalNumeric(pfForm.wageCeiling),
        secondaryRate: optionalNumeric(pfForm.epsRate),
        secondaryWageCeiling: optionalNumeric(pfForm.epsWageCeiling),
        thresholdMin: null,
        thresholdMax: null,
        fixedAmount: null,
        effectiveFrom: pfForm.effectiveFrom,
        effectiveTo: null,
        status: pfForm.status,
        notes: "PF/EPS payroll master",
      };

      if (pfRule) {
        await statutoryService.updateRule(pfRule.id, payload);
      } else {
        await statutoryService.createRule(payload);
      }

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const deletePf = async () => {
    if (!pfRule) return;

    const confirmed = window.confirm(
      "Delete this PF/EPS rule? If payroll has already used it, deletion will be blocked and you should set it Inactive instead.",
    );
    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      await statutoryService.deleteRule(pfRule.id);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const pfMath = useMemo(() => {
    const example = Math.max(0, numeric(pfExampleWage));
    const ceiling = optionalNumeric(pfForm.wageCeiling);

    const pfWageBase =
      ceiling == null ? example : Math.min(example, Math.max(0, ceiling));

    const employeePf = percentage(pfWageBase, numeric(pfForm.employeeRate));
    const employerTotal = percentage(pfWageBase, numeric(pfForm.employerRate));

    const epsCeiling = optionalNumeric(pfForm.epsWageCeiling);
    const epsBase =
      epsCeiling == null
        ? pfWageBase
        : Math.min(pfWageBase, Math.max(0, epsCeiling));

    const rawEps = percentage(epsBase, numeric(pfForm.epsRate));
    const employerEps = Math.min(rawEps, employerTotal);
    const employerEpf =
      Math.round(
        (Math.max(0, employerTotal - employerEps) + Number.EPSILON) * 100,
      ) / 100;

    return {
      pfWageBase,
      employeePf,
      employerTotal,
      employerEps,
      employerEpf,
    };
  }, [pfExampleWage, pfForm]);

  const fixedProfiles = useMemo(
    () =>
      profiles.filter(
        (profile) => profile.taxCalculationMode?.toUpperCase() === "FIXED",
      ),
    [profiles],
  );

  const selectTdsEmployee = async (employeeId: number) => {
    setTdsEmployeeId(employeeId);

    if (!employeeId || !configuration) {
      setTdsProfile(null);
      setFixedTax("");
      return;
    }

    setError("");

    try {
      const profile = await taxService.employeeProfile(
        employeeId,
        configuration.taxYear,
      );

      setTdsProfile(profile);

      const mode =
        profile.taxCalculationMode?.toUpperCase() === "FIXED"
          ? "FIXED"
          : "AUTO";

      setTdsMode(mode);
      setFixedTax(
        profile.fixedMonthlyTax == null ? "" : String(profile.fixedMonthlyTax),
      );
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const saveTds = async () => {
    if (!tdsProfile || !configuration) return;

    setSaving(true);
    setError("");

    try {
      const payload: TaxProfilePayload = {
        regimeId: tdsProfile.regimeId,
        pan: tdsProfile.pan ?? null,
        residentialStatus: tdsProfile.residentialStatus,
        previousEmployerIncome: Number(tdsProfile.previousEmployerIncome ?? 0),
        previousEmployerTds: Number(tdsProfile.previousEmployerTds ?? 0),
        otherIncome: Number(tdsProfile.otherIncome ?? 0),
        taxCalculationMode: tdsMode,
        fixedMonthlyTax:
          tdsMode === "FIXED" ? Math.max(0, numeric(fixedTax)) : null,
        declarationStatus: tdsProfile.declarationStatus,
        proofStatus: tdsProfile.proofStatus,
        declarations: tdsProfile.declarations.map((item) => ({
          deductionRuleId: item.deductionRuleId,
          declaredAmount: Number(item.declaredAmount ?? 0),
          approvedAmount: Number(item.approvedAmount ?? 0),
          proofReference: item.proofReference ?? null,
          status: item.status,
        })),
      };

      const updated = await taxService.saveEmployeeProfile(
        tdsProfile.employeeId,
        payload,
        configuration.taxYear,
      );

      setTdsProfile(updated);
      setProfiles((current) =>
        current.some((profile) => profile.employeeId === updated.employeeId)
          ? current.map((profile) =>
              profile.employeeId === updated.employeeId ? updated : profile,
            )
          : [...current, updated],
      );
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className="card mb-6 p-5">
        <LoadingBlock label="Loading tax and PF settings..." />
      </section>
    );
  }

  return (
    <div className="mb-6 space-y-5">
      <ErrorAlert message={error} />

      <div
        className={
          showPf ? "grid gap-5 xl:grid-cols-2" : "grid w-full grid-cols-1 gap-5"
        }
      >
        {/* TAX + CESS */}
        <section className="card w-full min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee size={19} className="text-violet-600" />
                <h2 className="text-lg font-black">
                  {showCessEditor ? "Indian Tax & Cess" : "TDS / Income Tax"}
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {showCessEditor
                  ? "Old/New regime values and progressive slabs. Cess is applied after tax and surcharge."
                  : "Manage Old and New regime tax values, rebate, surcharge bands and progressive slabs in one full-width workspace."}
              </p>
            </div>

            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700 dark:bg-violet-950/40 dark:text-violet-200">
              {configuration?.taxYear ?? "Current FY"}
            </span>
          </div>

          {!canEditTax&&<p className="mb-3 rounded-lg border p-3 text-sm text-slate-500">Tax regimes are shared statutory masters. In a multi-company installation, sign in as Super Admin and select a company to edit them. Employee TDS profiles remain company-specific.</p>}
          {taxNotice&&<p role="status" className="mb-3 text-sm text-violet-600">{taxNotice}</p>}
          {configuration && configuration.regimes.length > 0 ? (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                {configuration.regimes.map((regime) => (
                  <button
                    key={regime.id}
                    type="button"
                    className={
                      regime.id === activeRegimeId
                        ? "rounded-xl bg-violet-600 px-4 py-2 text-sm font-black text-white"
                        : "rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-200"
                    }
                    onClick={() => {setActiveRegimeId(regime.id);setNewSlabIndex(null);setTaxNotice("");}}
                  >
                    {regime.name}
                    {regime.defaultRegime ? " · Default" : ""}
                  </button>
                ))}
              </div>

              {activeRegime && activeRegimeForm && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <MoneyField
                      label="Standard Deduction"
                      value={activeRegimeForm.standardDeduction}
                      disabled={!canEditTax}
                      onChange={(value) =>
                        updateRegimeForm(activeRegime.id, {
                          standardDeduction: value,
                        })
                      }
                    />

                    <MoneyField
                      label="Rebate Income Limit"
                      value={activeRegimeForm.rebateIncomeLimit}
                      disabled={!canEditTax}
                      onChange={(value) =>
                        updateRegimeForm(activeRegime.id, {
                          rebateIncomeLimit: value,
                        })
                      }
                    />

                    <MoneyField
                      label="Maximum Rebate"
                      value={activeRegimeForm.maxRebate}
                      disabled={!canEditTax}
                      onChange={(value) =>
                        updateRegimeForm(activeRegime.id, {
                          maxRebate: value,
                        })
                      }
                    />

                    {showCessEditor ? (
                      <div>
                        <label>
                          <span className="label">
                            Health & Education Cess %
                          </span>
                          <input
                            className="input"
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            disabled={!canEditTax}
                            value={activeRegimeForm.cessRate}
                            onChange={(event) =>
                              updateRegimeForm(activeRegime.id, {
                                cessRate: event.target.value,
                              })
                            }
                          />
                        </label>
                        {canEditTax && (
                          <button
                            type="button"
                            className="mt-2 text-xs font-bold text-rose-600"
                            onClick={() =>
                              updateRegimeForm(activeRegime.id, {
                                cessRate: "0",
                              })
                            }
                          >
                            Clear cess (set to 0%)
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                        Cess rate is managed from{" "}
                        <strong>Deductions → Cess</strong>. Current rate:{" "}
                        <strong>{activeRegimeForm.cessRate || 0}%</strong>.
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-amber-50 p-4 text-xs leading-5 text-amber-800 dark:bg-amber-950/20 dark:text-amber-200">
                    <strong>Tax math:</strong> matched slab fixed amount + rate
                    on income above the slab minimum → rebate → surcharge →
                    cess. Cess = (tax after rebate + surcharge) × cess rate ÷
                    100.
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <h3 className="font-black">Tax slabs</h3>

                      {canEditTax && (
                        <button
                          type="button"
                          className="btn-secondary"
                          disabled={saving}
                          onClick={() => addSlab(activeRegime.id)}
                        >
                          <Plus size={14} />
                          Add slab
                        </button>
                      )}
                    </div>

                    <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full min-w-[980px] text-sm">
                        <thead className="table-head">
                          <tr>
                            <th className="px-3 py-3">Category</th>
                            <th className="px-3 py-3">Fixed Tax Amount</th>
                            <th className="px-3 py-3">Tax Rate %</th>
                            <th className="px-3 py-3">Min. Income</th>
                            <th className="px-3 py-3">Max. Income</th>
                            {canEditTax && (
                              <th className="px-3 py-3 text-right">Action</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {activeRegimeForm.slabs.map((slab, index) => (
                            <tr
                              key={`${activeRegime.id}-${index}`}
                              className="table-row"
                            >
                              <td className="px-3 py-2">
                                <input
                                  className="input"
                                  disabled={!canEditTax}
                                  value={slab.ageCategory}
                                  onChange={(event) =>
                                    updateSlab(
                                      activeRegime.id,
                                      index,
                                      "ageCategory",
                                      event.target.value,
                                    )
                                  }
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  className="input"
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  disabled={!canEditTax}
                                  value={slab.fixedTaxAmount}
                                  onChange={(event) =>
                                    updateSlab(
                                      activeRegime.id,
                                      index,
                                      "fixedTaxAmount",
                                      event.target.value,
                                    )
                                  }
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  className="input"
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.01"
                                  disabled={!canEditTax}
                                  value={slab.taxRate}
                                  onChange={(event) =>
                                    updateSlab(
                                      activeRegime.id,
                                      index,
                                      "taxRate",
                                      event.target.value,
                                    )
                                  }
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  className="input"
                                  type="number"
                                  min="0"
                                  disabled={!canEditTax}
                                  autoFocus={index===newSlabIndex}
                                  value={slab.minIncome}
                                  onChange={(event) =>
                                    updateSlab(
                                      activeRegime.id,
                                      index,
                                      "minIncome",
                                      event.target.value,
                                    )
                                  }
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  className="input"
                                  type="number"
                                  min="0"
                                  placeholder="No limit"
                                  disabled={!canEditTax}
                                  value={slab.maxIncome}
                                  onChange={(event) =>
                                    updateSlab(
                                      activeRegime.id,
                                      index,
                                      "maxIncome",
                                      event.target.value,
                                    )
                                  }
                                />
                              </td>
                              {canEditTax && (
                                <td className="px-3 py-2 text-right">
                                  <button
                                    type="button"
                                    className="icon-button text-rose-600"
                                    title="Delete slab"
                                    onClick={() =>
                                      removeSlab(activeRegime.id, index)
                                    }
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {activeRegime.surchargeSlabs.length > 0 && (
                    <div>
                      <h3 className="mb-2 font-black">Surcharge bands</h3>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {activeRegime.surchargeSlabs.map((band) => (
                          <div
                            key={band.id}
                            className="rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900"
                          >
                            {money(band.minIncome)} –{" "}
                            {band.maxIncome == null
                              ? "No limit"
                              : money(band.maxIncome)}
                            <strong className="float-right">
                              {band.surchargeRate}%
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {canEditTax && (
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <label className="flex items-center gap-2 text-sm font-bold">
                        <input
                          type="checkbox"
                          checked={activeRegimeForm.defaultRegime}
                          onChange={(event) =>
                            updateRegimeForm(activeRegime.id, {
                              defaultRegime: event.target.checked,
                            })
                          }
                        />
                        Default regime
                      </label>

                      <button
                        type="button"
                        className="btn-primary"
                        disabled={saving}
                        onClick={() => void saveTax()}
                      >
                        <Save size={15} />
                        {showCessEditor ? "Save Tax & Cess" : "Save Tax Slabs"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">
              No tax regime configuration found.
            </p>
          )}
        </section>

        {/* PF */}
        {showPf && (
          <section className="card p-5 sm:p-6">
            <div className="mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck size={19} className="text-emerald-600" />
                <h2 className="text-lg font-black">PF / EPS</h2>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Keep the master simple. Employee UAN, PF Member ID and
                applicability are maintained on the employee profile.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <PercentField
                label="Employee PF %"
                value={pfForm.employeeRate}
                disabled={!isAdmin}
                onChange={(value) =>
                  setPfForm({ ...pfForm, employeeRate: value })
                }
              />

              <PercentField
                label="Employer Total PF %"
                value={pfForm.employerRate}
                disabled={!isAdmin}
                onChange={(value) =>
                  setPfForm({ ...pfForm, employerRate: value })
                }
              />

              <MoneyField
                label="PF Wage Ceiling"
                value={pfForm.wageCeiling}
                disabled={!isAdmin}
                onChange={(value) =>
                  setPfForm({ ...pfForm, wageCeiling: value })
                }
              />

              <PercentField
                label="EPS %"
                value={pfForm.epsRate}
                disabled={!isAdmin}
                onChange={(value) => setPfForm({ ...pfForm, epsRate: value })}
              />

              <MoneyField
                label="EPS Wage Ceiling"
                value={pfForm.epsWageCeiling}
                disabled={!isAdmin}
                onChange={(value) =>
                  setPfForm({ ...pfForm, epsWageCeiling: value })
                }
              />

              <label>
                <span className="label">Effective From</span>
                <input
                  className="input"
                  type="date"
                  disabled={!isAdmin}
                  value={pfForm.effectiveFrom}
                  onChange={(event) =>
                    setPfForm({ ...pfForm, effectiveFrom: event.target.value })
                  }
                />
              </label>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="mb-3 flex items-center gap-2">
                <Calculator size={16} className="text-violet-600" />
                <h3 className="font-black">PF calculation preview</h3>
              </div>

              <label className="block">
                <span className="label">Example PF Wage / Basic</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={pfExampleWage}
                  onChange={(event) => setPfExampleWage(event.target.value)}
                />
              </label>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <MathRow
                  label="PF wage base"
                  value={money(pfMath.pfWageBase)}
                />
                <MathRow label="Employee PF" value={money(pfMath.employeePf)} />
                <MathRow
                  label="Employer total"
                  value={money(pfMath.employerTotal)}
                />
                <MathRow
                  label="Employer EPS"
                  value={money(pfMath.employerEps)}
                />
                <MathRow
                  label="Employer EPF"
                  value={money(pfMath.employerEpf)}
                />
              </div>

              <p className="mt-3 text-xs leading-5 text-slate-500">
                Formula matches payroll: Employee PF = PF wage base × employee
                rate. Employer total = PF wage base × employer rate. EPS =
                min(PF wage base, EPS ceiling) × EPS rate, capped at employer
                total. Employer EPF = employer total − EPS. This preview assumes
                statutory-ceiling basis; an employee profile can use
                actual-basic / higher-wage PF.
              </p>
            </div>

            {isAdmin && (
              <div className="mt-4 flex items-end justify-between gap-3">
                <label>
                  <span className="label">Status</span>
                  <select
                    className="select"
                    value={pfForm.status}
                    onChange={(event) =>
                      setPfForm({ ...pfForm, status: event.target.value })
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>

                <div className="flex gap-2">
                  {pfRule && (
                    <button
                      type="button"
                      className="btn-secondary text-rose-600"
                      disabled={saving}
                      onClick={() => void deletePf()}
                    >
                      <Trash2 size={15} />
                      Delete PF
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-primary"
                    disabled={saving}
                    onClick={() => void savePf()}
                  >
                    <Check size={15} />
                    {pfRule ? "Save PF Changes" : "Create PF"}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {/* FIXED TDS */}
      {canManageTds && configuration && (
        <section className="card p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-black">Fixed Monthly TDS</h2>
            <p className="mt-1 text-sm text-slate-500">
              Keep normal employees on Automatic TDS. Use Fixed only when HR
              intentionally overrides the monthly deduction for this financial
              year.
            </p>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(240px,1fr)_190px_190px_auto]">
            <select
              className="select"
              value={tdsEmployeeId}
              onChange={(event) =>
                void selectTdsEmployee(Number(event.target.value))
              }
            >
              <option value={0}>Select employee</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.fullName} · {employee.employeeCode}
                </option>
              ))}
            </select>

            <select
              className="select"
              disabled={!tdsProfile}
              value={tdsMode}
              onChange={(event) =>
                setTdsMode(event.target.value as "AUTO" | "FIXED")
              }
            >
              <option value="AUTO">Automatic TDS</option>
              <option value="FIXED">Fixed Monthly TDS</option>
            </select>

            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              placeholder="Monthly TDS amount"
              disabled={!tdsProfile || tdsMode !== "FIXED"}
              value={fixedTax}
              onChange={(event) => setFixedTax(event.target.value)}
            />

            <button
              type="button"
              className="btn-primary"
              disabled={!tdsProfile || saving}
              onClick={() => void saveTds()}
            >
              <Check size={15} />
              Save
            </button>
          </div>

          {fixedProfiles.length > 0 && (
            <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[650px] text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Regime</th>
                    <th className="px-4 py-3">Fixed TDS</th>
                    <th className="px-4 py-3">FY</th>
                  </tr>
                </thead>
                <tbody>
                  {fixedProfiles.map((profile) => (
                    <tr key={profile.id} className="table-row">
                      <td className="px-4 py-3">
                        <strong>{profile.employeeName}</strong>
                        <p className="text-xs text-slate-500">
                          {profile.employeeCode}
                        </p>
                      </td>
                      <td className="px-4 py-3">{profile.regimeName}</td>
                      <td className="px-4 py-3 font-black">
                        {money(profile.fixedMonthlyTax ?? 0)}
                      </td>
                      <td className="px-4 py-3">{profile.taxYear}</td>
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

function MoneyField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type="number"
        min="0"
        step="0.01"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function PercentField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type="number"
        min="0"
        max="100"
        step="0.01"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function MathRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-900">
      <span className="text-slate-500">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
