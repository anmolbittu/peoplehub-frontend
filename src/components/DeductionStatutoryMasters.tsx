import {
  BadgeIndianRupee,
  Landmark,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Save,
  ShieldCheck,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { salaryService } from "../services/salaryService";
import {
  statutoryService,
  type StatutoryRulePayload,
} from "../services/statutoryService";
import { taxService } from "../services/taxService";

import type {
  IndianTaxRegime,
  SalaryComponent,
  StatutoryRule,
  TaxConfiguration,
} from "../types";

import { ErrorAlert, LoadingBlock } from "./Feedback";

type MainRuleType = "PF" | "EPS" | "ESI";

type MainRuleForm = {
  name: string;
  employeeRate: string;
  employerRate: string;
  wageCeiling: string;
  calculationBasis: "BASIC" | "BASIC_PLUS_SELECTED" | "GROSS";
  calculationComponentIds: number[];
  effectiveFrom: string;
  effectiveTo: string;
  status: "ACTIVE" | "INACTIVE";
  notes: string;
};

type PtForm = {
  name: string;
  stateCode: string;
  thresholdMin: string;
  thresholdMax: string;
  fixedAmount: string;
  ptIncomePeriod: "MONTHLY" | "HALF_YEARLY" | "ANNUAL";
  ptDeductionCycle: "MONTHLY" | "HALF_YEARLY" | "YEARLY";
  ptDeductionMonths: string;
  ptSpecialMonth: string;
  ptSpecialAmount: string;
  ptGender: "ALL" | "MALE" | "FEMALE";
  effectiveFrom: string;
  effectiveTo: string;
  status: "ACTIVE" | "INACTIVE";
  notes: string;
};

const today = () => new Date().toISOString().slice(0, 10);

const MAIN_TYPES: MainRuleType[] = ["PF", "EPS", "ESI"];

const PT_STATES = [
  ["AP", "Andhra Pradesh"],
  ["AS", "Assam"],
  ["BR", "Bihar"],
  ["CG", "Chhattisgarh"],
  ["GJ", "Gujarat"],
  ["JH", "Jharkhand"],
  ["KA", "Karnataka"],
  ["KL", "Kerala"],
  ["MP", "Madhya Pradesh"],
  ["MH", "Maharashtra"],
  ["MN", "Manipur"],
  ["ML", "Meghalaya"],
  ["MZ", "Mizoram"],
  ["NL", "Nagaland"],
  ["OD", "Odisha"],
  ["PB", "Punjab"],
  ["PY", "Puducherry"],
  ["SK", "Sikkim"],
  ["TN", "Tamil Nadu"],
  ["TS", "Telangana"],
  ["TR", "Tripura"],
  ["WB", "West Bengal"],
] as const;

const PT_STATE_NAME: Record<string, string> = Object.fromEntries(PT_STATES);

const NO_PT_STATES =
  "Andaman & Nicobar, Arunachal Pradesh, Chandigarh, Dadra & Nagar Haveli and Daman & Diu, Delhi, Goa, Haryana, Himachal Pradesh, Jammu & Kashmir, Ladakh, Lakshadweep, Rajasthan, Uttar Pradesh, Uttarakhand";

const CONFIG: Record<
  MainRuleType,
  {
    title: string;
    subtitle: string;
    defaultName: string;
    employeeRate: boolean;
    employerRate: boolean;
    employeeRateLabel?: string;
    employerRateLabel?: string;
    paidBy: string;
    destination: string;
  }
> = {
  PF: {
    title: "PF",
    subtitle: "Provident Fund",
    defaultName: "Provident Fund",
    employeeRate: true,
    employerRate: true,
    employeeRateLabel: "Employee rate %",
    employerRateLabel: "Employer rate %",
    paidBy: "Employee + Company",
    destination: "PF Account",
  },
  EPS: {
    title: "EPS",
    subtitle: "Employees Pension Scheme",
    defaultName: "Employees Pension Scheme",
    employeeRate: false,
    employerRate: true,
    employerRateLabel: "EPS rate %",
    paidBy: "Company",
    destination: "EPS Pension",
  },
  ESI: {
    title: "ESI",
    subtitle: "Employee State Insurance",
    defaultName: "Employee State Insurance",
    employeeRate: true,
    employerRate: true,
    employeeRateLabel: "Employee rate %",
    employerRateLabel: "Employer rate %",
    paidBy: "Employee + Company",
    destination: "ESIC",
  },
};

function emptyMainForm(type: MainRuleType): MainRuleForm {
  return {
    name: CONFIG[type].defaultName,
    employeeRate: type === "PF" ? "12" : type === "ESI" ? "0.75" : "",
    employerRate:
      type === "PF"
        ? "12"
        : type === "EPS"
          ? "8.33"
          : type === "ESI"
            ? "3.25"
            : "",
    wageCeiling: type === "ESI" ? "21000" : "",
    calculationBasis: "BASIC",
    calculationComponentIds: [],
    effectiveFrom: today(),
    effectiveTo: "",
    status: "ACTIVE",
    notes: "",
  };
}

function emptyPtForm(): PtForm {
  return {
    name: "Professional Tax",
    stateCode: "KA",
    thresholdMin: "0",
    thresholdMax: "",
    fixedAmount: "",
    ptIncomePeriod: "MONTHLY",
    ptDeductionCycle: "MONTHLY",
    ptDeductionMonths: "",
    ptSpecialMonth: "",
    ptSpecialAmount: "",
    ptGender: "ALL",
    effectiveFrom: today(),
    effectiveTo: "",
    status: "ACTIVE",
    notes: "",
  };
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function currency(value?: number | null) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));
}

function percent(value?: number | null) {
  return `${Number(value ?? 0)
    .toFixed(2)
    .replace(/\.00$/, "")}%`;
}

function mainPayload(
  type: MainRuleType,
  form: MainRuleForm,
  existing?: StatutoryRule | null,
): StatutoryRulePayload {
  return {
    ruleType: type,
    stateCode: null,
    name: form.name.trim() || CONFIG[type].defaultName,
    employeeRate: CONFIG[type].employeeRate
      ? numberOrNull(form.employeeRate)
      : null,
    employerRate: CONFIG[type].employerRate
      ? numberOrNull(form.employerRate)
      : null,
    wageCeiling:
      type === "ESI"
        ? numberOrNull(form.wageCeiling)
        : (existing?.wageCeiling ?? null),
    calculationBasis:
      type === "PF"
        ? form.calculationBasis
        : (existing?.calculationBasis ?? null),
    calculationComponentIds:
      type === "PF" && form.calculationBasis === "BASIC_PLUS_SELECTED"
        ? form.calculationComponentIds
        : type === "PF"
          ? []
          : (existing?.calculationComponentIds ?? []),
    secondaryRate: existing?.secondaryRate ?? null,
    secondaryWageCeiling: existing?.secondaryWageCeiling ?? null,
    thresholdMin: existing?.thresholdMin ?? null,
    thresholdMax: existing?.thresholdMax ?? null,
    fixedAmount: existing?.fixedAmount ?? null,
    effectiveFrom: form.effectiveFrom,
    effectiveTo: form.effectiveTo || null,
    status: form.status,
    notes: form.notes.trim() || null,
  };
}

function ptPayload(form: PtForm): StatutoryRulePayload {
  return {
    ruleType: "PT",
    stateCode: form.stateCode.trim().toUpperCase(),
    name: form.name.trim() || "Professional Tax",
    employeeRate: null,
    employerRate: null,
    wageCeiling: null,
    calculationBasis: null,
    calculationComponentIds: [],
    secondaryRate: null,
    secondaryWageCeiling: null,
    thresholdMin: numberOrNull(form.thresholdMin),
    thresholdMax: numberOrNull(form.thresholdMax),
    fixedAmount: numberOrNull(form.fixedAmount),
    ptIncomePeriod: form.ptIncomePeriod,
    ptDeductionCycle: form.ptDeductionCycle,
    ptDeductionMonths: form.ptDeductionMonths.trim() || null,
    ptSpecialMonth: numberOrNull(form.ptSpecialMonth),
    ptSpecialAmount: numberOrNull(form.ptSpecialAmount),
    ptGender: form.ptGender,
    effectiveFrom: form.effectiveFrom,
    effectiveTo: form.effectiveTo || null,
    status: form.status,
    notes: form.notes.trim() || null,
  };
}

function clonePayload(
  rule: StatutoryRule,
  status: "ACTIVE" | "INACTIVE",
): StatutoryRulePayload {
  return {
    ruleType: rule.ruleType,
    stateCode: rule.stateCode ?? null,
    name: rule.name,
    employeeRate: rule.employeeRate ?? null,
    employerRate: rule.employerRate ?? null,
    wageCeiling: rule.wageCeiling ?? null,
    calculationBasis: rule.calculationBasis ?? null,
    calculationComponentIds: rule.calculationComponentIds ?? [],
    secondaryRate: rule.secondaryRate ?? null,
    secondaryWageCeiling: rule.secondaryWageCeiling ?? null,
    thresholdMin: rule.thresholdMin ?? null,
    thresholdMax: rule.thresholdMax ?? null,
    fixedAmount: rule.fixedAmount ?? null,
    ptIncomePeriod: rule.ptIncomePeriod ?? "MONTHLY",
    ptDeductionCycle: rule.ptDeductionCycle ?? "MONTHLY",
    ptDeductionMonths: rule.ptDeductionMonths ?? null,
    ptSpecialMonth: rule.ptSpecialMonth ?? null,
    ptSpecialAmount: rule.ptSpecialAmount ?? null,
    ptGender: rule.ptGender ?? "ALL",
    effectiveFrom: rule.effectiveFrom,
    effectiveTo: rule.effectiveTo ?? null,
    status,
    notes: rule.notes ?? null,
  };
}

export function DeductionStatutoryMasters() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";

  const [rules, setRules] = useState<StatutoryRule[]>([]);
  const [salaryComponents, setSalaryComponents] = useState<SalaryComponent[]>(
    [],
  );
  const [taxConfig, setTaxConfig] = useState<TaxConfiguration | null>(null);
  const [cessDrafts, setCessDrafts] = useState<Record<number, string>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editingType, setEditingType] = useState<MainRuleType | null>(null);
  const [editingRule, setEditingRule] = useState<StatutoryRule | null>(null);
  const [form, setForm] = useState<MainRuleForm>(emptyMainForm("PF"));

  const [ptOpen, setPtOpen] = useState(false);
  const [selectedPtState, setSelectedPtState] = useState("KA");
  const [editingPt, setEditingPt] = useState<StatutoryRule | null>(null);
  const [ptForm, setPtForm] = useState<PtForm>(emptyPtForm());

  const load = async () => {
    setLoading(true);
    setError("");

    try {
      const [ruleData, componentData, config] = await Promise.all([
        statutoryService.rules(),
        salaryService.components(),
        taxService.configuration(),
      ]);

      setRules(ruleData);
      setSalaryComponents(componentData);
      setTaxConfig(config);
      setCessDrafts(
        Object.fromEntries(
          config.regimes.map((regime) => [
            regime.id,
            String(regime.cessRate ?? 0),
          ]),
        ),
      );
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const allowanceOptions = useMemo(
    () =>
      salaryComponents
        .filter(
          (component) =>
            component.componentType === "EARNING" &&
            component.status.toUpperCase() === "ACTIVE",
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [salaryComponents],
  );

  const currentByType = useMemo(() => {
    const result = new Map<MainRuleType, StatutoryRule>();

    MAIN_TYPES.forEach((type) => {
      const matching = rules
        .filter((rule) => rule.ruleType.toUpperCase() === type)
        .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

      const active = matching.find(
        (rule) => rule.status.toUpperCase() === "ACTIVE",
      );

      if (active ?? matching[0]) {
        result.set(type, active ?? matching[0]);
      }
    });

    return result;
  }, [rules]);

  const professionalTaxRules = useMemo(
    () =>
      rules
        .filter((rule) => rule.ruleType.toUpperCase() === "PT")
        .sort((a, b) => {
          const state = String(a.stateCode ?? "").localeCompare(
            String(b.stateCode ?? ""),
          );
          if (state !== 0) return state;
          return Number(a.thresholdMin ?? 0) - Number(b.thresholdMin ?? 0);
        }),
    [rules],
  );

  const visiblePtRules = useMemo(
    () =>
      professionalTaxRules.filter((rule) => rule.stateCode === selectedPtState),
    [professionalTaxRules, selectedPtState],
  );

  const openMainEditor = (type: MainRuleType) => {
    const rule = currentByType.get(type) ?? null;

    setEditingType(type);
    setEditingRule(rule);

    if (!rule) {
      setForm(emptyMainForm(type));
      return;
    }

    setForm({
      name: rule.name,
      employeeRate: rule.employeeRate == null ? "" : String(rule.employeeRate),
      employerRate: rule.employerRate == null ? "" : String(rule.employerRate),
      wageCeiling:
        rule.wageCeiling == null
          ? type === "ESI"
            ? "21000"
            : ""
          : String(rule.wageCeiling),
      calculationBasis:
        type === "PF" &&
        ["BASIC", "BASIC_PLUS_SELECTED", "GROSS"].includes(
          String(rule.calculationBasis),
        )
          ? (rule.calculationBasis as MainRuleForm["calculationBasis"])
          : rule.calculationBasis === "BASIC_PLUS_ALL_ALLOWANCES"
            ? "BASIC_PLUS_SELECTED"
            : "BASIC",
      calculationComponentIds:
        type === "PF"
          ? rule.calculationBasis === "BASIC_PLUS_ALL_ALLOWANCES"
            ? allowanceOptions.map((component) => component.id)
            : (rule.calculationComponentIds ?? [])
          : [],
      effectiveFrom: rule.effectiveFrom,
      effectiveTo: rule.effectiveTo ?? "",
      status: rule.status.toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE",
      notes: rule.notes ?? "",
    });
  };

  const saveMainRule = async () => {
    if (!editingType) return;

    if (
      editingType === "PF" &&
      form.calculationBasis === "BASIC_PLUS_SELECTED" &&
      form.calculationComponentIds.length === 0
    ) {
      setError("Select at least one allowance for PF calculation.");
      return;
    }

    if (!form.effectiveFrom) {
      setError("Effective from date is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = mainPayload(editingType, form, editingRule);

      if (editingRule) {
        await statutoryService.updateRule(editingRule.id, payload);
      } else {
        await statutoryService.createRule(payload);
      }

      setEditingType(null);
      setEditingRule(null);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const openPtEditor = (rule?: StatutoryRule) => {
    setEditingPt(rule ?? null);

    setPtForm(
      rule
        ? {
            name: rule.name,
            stateCode: rule.stateCode ?? "",
            thresholdMin:
              rule.thresholdMin == null ? "" : String(rule.thresholdMin),
            thresholdMax:
              rule.thresholdMax == null ? "" : String(rule.thresholdMax),
            fixedAmount:
              rule.fixedAmount == null ? "" : String(rule.fixedAmount),
            ptIncomePeriod: (rule.ptIncomePeriod ??
              "MONTHLY") as PtForm["ptIncomePeriod"],
            ptDeductionCycle: (rule.ptDeductionCycle ??
              "MONTHLY") as PtForm["ptDeductionCycle"],
            ptDeductionMonths: rule.ptDeductionMonths ?? "",
            ptSpecialMonth:
              rule.ptSpecialMonth == null ? "" : String(rule.ptSpecialMonth),
            ptSpecialAmount:
              rule.ptSpecialAmount == null ? "" : String(rule.ptSpecialAmount),
            ptGender: (rule.ptGender ?? "ALL") as PtForm["ptGender"],
            effectiveFrom: rule.effectiveFrom,
            effectiveTo: rule.effectiveTo ?? "",
            status:
              rule.status.toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE",
            notes: rule.notes ?? "",
          }
        : { ...emptyPtForm(), stateCode: selectedPtState },
    );

    setPtOpen(true);
  };

  const savePtRule = async () => {
    const stateCode = ptForm.stateCode.trim().toUpperCase();
    const min = numberOrNull(ptForm.thresholdMin);
    const max = numberOrNull(ptForm.thresholdMax);
    const amount = numberOrNull(ptForm.fixedAmount);

    if (!stateCode) {
      setError("State code is required for Professional Tax.");
      return;
    }

    if (amount == null || amount < 0) {
      setError("Enter a valid Professional Tax amount.");
      return;
    }

    if (min != null && min < 0) {
      setError("Minimum monthly gross cannot be negative.");
      return;
    }

    if (max != null && max < 0) {
      setError("Maximum monthly gross cannot be negative.");
      return;
    }

    if (min != null && max != null && max < min) {
      setError("Maximum monthly gross cannot be less than minimum.");
      return;
    }

    if (!ptForm.effectiveFrom) {
      setError("Effective from date is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = ptPayload(ptForm);

      if (editingPt) {
        await statutoryService.updateRule(editingPt.id, payload);
      } else {
        await statutoryService.createRule(payload);
      }

      setPtOpen(false);
      setEditingPt(null);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const toggleRule = async (rule: StatutoryRule) => {
    setSaving(true);
    setError("");

    try {
      await statutoryService.updateRule(
        rule.id,
        clonePayload(
          rule,
          rule.status.toUpperCase() === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        ),
      );

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const deleteRule = async (rule: StatutoryRule) => {
    if (!window.confirm(`Delete ${rule.name}?`)) return;

    setSaving(true);
    setError("");

    try {
      await statutoryService.deleteRule(rule.id);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const saveCess = async (regime: IndianTaxRegime) => {
    setSaving(true);
    setError("");

    try {
      const cessRate = Number(cessDrafts[regime.id] ?? regime.cessRate ?? 0);

      if (!Number.isFinite(cessRate) || cessRate < 0 || cessRate > 100) {
        setError("Cess rate must be between 0 and 100.");
        return;
      }

      await taxService.updateRegime(regime.id, {
        standardDeduction: regime.standardDeduction,
        rebateIncomeLimit: regime.rebateIncomeLimit,
        maxRebate: regime.maxRebate,
        cessRate,
        defaultRegime: regime.defaultRegime,
        status: regime.status,
      });

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingBlock />;
  }

  return (
    <div className="space-y-3">
      <ErrorAlert message={error} />

      <div className="grid gap-3 lg:grid-cols-3">
        {MAIN_TYPES.map((type) => {
          const rule = currentByType.get(type);
          const config = CONFIG[type];
          const active = rule?.status.toUpperCase() === "ACTIVE";

          return (
            <section key={type} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-800">
                    {type === "PF" ? (
                      <ShieldCheck size={20} />
                    ) : type === "EPS" ? (
                      <Landmark size={20} />
                    ) : (
                      <WalletCards size={20} />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold">{config.title}</h3>
                      {rule && (
                        <span className="text-xs text-slate-500">
                          {active ? "Active" : "Inactive"}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500">{config.subtitle}</p>
                  </div>
                </div>
              </div>

              {rule ? (
                <div className="mt-3 space-y-1 text-sm">
                  {config.employeeRate && (
                    <Row label="Employee" value={percent(rule.employeeRate)} />
                  )}
                  {config.employerRate && (
                    <Row
                      label={type === "EPS" ? "Rate" : "Employer"}
                      value={percent(rule.employerRate)}
                    />
                  )}
                  {type === "PF" && (
                    <Row
                      label="Basis"
                      value={
                        rule.calculationBasis === "GROSS"
                          ? "Gross"
                          : rule.calculationBasis === "BASIC_PLUS_SELECTED"
                            ? "Basic + selected allowances"
                            : "Basic"
                      }
                    />
                  )}
                  {type === "ESI" && (
                    <Row
                      label="Eligibility limit"
                      value={currency(rule.wageCeiling ?? 21000)}
                    />
                  )}
                  <Row label="Effective" value={rule.effectiveFrom} />
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-500">No rule created.</p>
              )}

              <div className="mt-3 rounded-lg bg-slate-50 p-2 text-sm dark:bg-slate-800">
                <div>{config.paidBy}</div>
                <div className="text-slate-500">→ {config.destination}</div>
              </div>

              {canManage && (
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  {rule && (
                    <>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={saving}
                        onClick={() => void toggleRule(rule)}
                      >
                        {active ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary text-rose-600"
                        disabled={saving}
                        onClick={() => void deleteRule(rule)}
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => openMainEditor(type)}
                  >
                    {rule ? <Pencil size={15} /> : <Plus size={15} />}
                    {rule ? "Edit" : "Create"}
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <section className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-800">
              <BadgeIndianRupee size={20} />
            </div>
            <div>
              <h3 className="font-bold">Professional Tax</h3>
              <p className="text-sm text-slate-500">
                State-wise slabs and deduction cycles.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="select min-w-52"
              value={selectedPtState}
              onChange={(event) => setSelectedPtState(event.target.value)}
            >
              {PT_STATES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name} ({code})
                </option>
              ))}
            </select>
            {canManage && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => openPtEditor()}
              >
                <Plus size={16} />
                Add PT Rule
              </button>
            )}
          </div>
        </div>

        <p className="mt-3 text-sm text-slate-500">
          {PT_STATE_NAME[selectedPtState] ?? selectedPtState} · all slabs are
          editable.
        </p>

        {visiblePtRules.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No Professional Tax rule created.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visiblePtRules.map((rule) => {
              const active = rule.status.toUpperCase() === "ACTIVE";

              return (
                <div
                  key={rule.id}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold">
                        {rule.stateCode || "State"} ·{" "}
                        {currency(rule.fixedAmount)}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {active ? "Active" : "Inactive"}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1 text-sm">
                    <Row
                      label={
                        rule.ptIncomePeriod === "ANNUAL"
                          ? "Annual income"
                          : rule.ptIncomePeriod === "HALF_YEARLY"
                            ? "Half-year income"
                            : "Monthly gross"
                      }
                      value={`${currency(rule.thresholdMin ?? 0)} - ${
                        rule.thresholdMax == null
                          ? "No limit"
                          : currency(rule.thresholdMax)
                      }`}
                    />
                    <Row
                      label="Cycle"
                      value={
                        rule.ptDeductionCycle === "HALF_YEARLY"
                          ? `Half-yearly${rule.ptDeductionMonths ? ` · months ${rule.ptDeductionMonths}` : ""}`
                          : rule.ptDeductionCycle === "YEARLY"
                            ? `Yearly${rule.ptDeductionMonths ? ` · month ${rule.ptDeductionMonths}` : ""}`
                            : "Monthly"
                      }
                    />
                    {rule.ptSpecialMonth && rule.ptSpecialAmount != null && (
                      <Row
                        label="Special"
                        value={`Month ${rule.ptSpecialMonth}: ${currency(rule.ptSpecialAmount)}`}
                      />
                    )}
                    {rule.ptGender && rule.ptGender !== "ALL" && (
                      <Row label="Gender" value={rule.ptGender} />
                    )}
                    <Row label="Effective" value={rule.effectiveFrom} />
                  </div>

                  {canManage && (
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={saving}
                        onClick={() => void toggleRule(rule)}
                      >
                        {active ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary text-rose-600"
                        disabled={saving}
                        onClick={() => void deleteRule(rule)}
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => openPtEditor(rule)}
                      >
                        <Pencil size={15} />
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-4 text-xs text-slate-500">
          No default employee PT: {NO_PT_STATES}.
        </p>
      </section>

      <section className="card p-4">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-800">
            <ReceiptIndianRupee size={20} />
          </div>
          <div>
            <h3 className="font-bold">Cess</h3>
            <p className="text-sm text-slate-500">
              Editable separately for each tax regime.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(taxConfig?.regimes ?? []).map((regime) => (
            <div
              key={regime.id}
              className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="font-bold">{regime.name}</div>
              <div className="mt-3 flex items-end gap-2">
                <label className="flex-1">
                  <span className="label">Cess rate %</span>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    disabled={!canManage}
                    value={
                      cessDrafts[regime.id] ?? String(regime.cessRate ?? 0)
                    }
                    onChange={(event) =>
                      setCessDrafts((current) => ({
                        ...current,
                        [regime.id]: event.target.value,
                      }))
                    }
                  />
                </label>

                {canManage && (
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={saving}
                    onClick={() => void saveCess(regime)}
                  >
                    <Save size={15} />
                    Save
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Set 0% if Cess should not apply to this regime.
              </p>
            </div>
          ))}
        </div>
      </section>

      {editingType && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-950">
            <div className="flex items-center justify-between border-b p-4 dark:border-slate-800">
              <div>
                <h2 className="font-bold">
                  {editingRule
                    ? `Edit ${editingType}`
                    : `Create ${editingType}`}
                </h2>
                <p className="text-sm text-slate-500">
                  {CONFIG[editingType].subtitle}
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setEditingType(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="md:col-span-2">
                  <span className="label">Title</span>
                  <input
                    className="input"
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                  />
                </label>

                {CONFIG[editingType].employeeRate && (
                  <NumberField
                    label={
                      CONFIG[editingType].employeeRateLabel ?? "Employee rate %"
                    }
                    value={form.employeeRate}
                    onChange={(value) =>
                      setForm({ ...form, employeeRate: value })
                    }
                  />
                )}

                {CONFIG[editingType].employerRate && (
                  <NumberField
                    label={
                      CONFIG[editingType].employerRateLabel ?? "Employer rate %"
                    }
                    value={form.employerRate}
                    onChange={(value) =>
                      setForm({ ...form, employerRate: value })
                    }
                  />
                )}

                {editingType === "PF" && (
                  <label className="md:col-span-2">
                    <span className="label">Calculation basis</span>
                    <select
                      className="select"
                      value={form.calculationBasis}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          calculationBasis: event.target
                            .value as MainRuleForm["calculationBasis"],
                          calculationComponentIds:
                            event.target.value === "BASIC_PLUS_SELECTED"
                              ? form.calculationComponentIds
                              : [],
                        })
                      }
                    >
                      <option value="BASIC">Basic Salary</option>
                      <option value="BASIC_PLUS_SELECTED">
                        Basic + Selected Allowances
                      </option>
                      <option value="GROSS">Gross Salary</option>
                    </select>
                  </label>
                )}

                {editingType === "PF" &&
                  form.calculationBasis === "BASIC_PLUS_SELECTED" && (
                    <div className="md:col-span-2">
                      <div className="mb-2 text-sm font-semibold">
                        Allowances included in PF
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {allowanceOptions.map((component) => {
                          const checked = form.calculationComponentIds.includes(
                            component.id,
                          );

                          return (
                            <label
                              key={component.id}
                              className="flex items-center gap-2 rounded-lg border p-2 dark:border-slate-800"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(event) =>
                                  setForm((current) => ({
                                    ...current,
                                    calculationComponentIds: event.target
                                      .checked
                                      ? [
                                          ...current.calculationComponentIds,
                                          component.id,
                                        ]
                                      : current.calculationComponentIds.filter(
                                          (id) => id !== component.id,
                                        ),
                                  }))
                                }
                              />
                              <span className="text-sm">{component.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {editingType === "ESI" && (
                  <NumberField
                    label="Monthly eligibility limit ₹"
                    value={form.wageCeiling}
                    min={1}
                    max={10000000}
                    step="1"
                    onChange={(value) =>
                      setForm({ ...form, wageCeiling: value })
                    }
                  />
                )}

                <label>
                  <span className="label">Income basis</span>
                  <select
                    className="select"
                    value={ptForm.ptIncomePeriod}
                    onChange={(event) =>
                      setPtForm({
                        ...ptForm,
                        ptIncomePeriod: event.target
                          .value as PtForm["ptIncomePeriod"],
                      })
                    }
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="HALF_YEARLY">Half-yearly</option>
                    <option value="ANNUAL">Annual</option>
                  </select>
                </label>

                <label>
                  <span className="label">Deduction cycle</span>
                  <select
                    className="select"
                    value={ptForm.ptDeductionCycle}
                    onChange={(event) =>
                      setPtForm({
                        ...ptForm,
                        ptDeductionCycle: event.target
                          .value as PtForm["ptDeductionCycle"],
                      })
                    }
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="HALF_YEARLY">Half-yearly</option>
                    <option value="YEARLY">Yearly</option>
                  </select>
                </label>

                <label>
                  <span className="label">Deduction month(s)</span>
                  <input
                    className="input"
                    value={ptForm.ptDeductionMonths}
                    placeholder="2 or 4,10"
                    onChange={(event) =>
                      setPtForm({
                        ...ptForm,
                        ptDeductionMonths: event.target.value,
                      })
                    }
                  />
                </label>

                <NumberField
                  label="Special month"
                  value={ptForm.ptSpecialMonth}
                  min={1}
                  max={12}
                  step="1"
                  onChange={(value) =>
                    setPtForm({ ...ptForm, ptSpecialMonth: value })
                  }
                />

                <NumberField
                  label="Special amount ₹"
                  value={ptForm.ptSpecialAmount}
                  min={0}
                  max={1000000}
                  step="1"
                  onChange={(value) =>
                    setPtForm({ ...ptForm, ptSpecialAmount: value })
                  }
                />

                <label>
                  <span className="label">Gender</span>
                  <select
                    className="select"
                    value={ptForm.ptGender}
                    onChange={(event) =>
                      setPtForm({
                        ...ptForm,
                        ptGender: event.target.value as PtForm["ptGender"],
                      })
                    }
                  >
                    <option value="ALL">All</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                  </select>
                </label>

                <label>
                  <span className="label">Effective from</span>
                  <input
                    className="input"
                    type="date"
                    value={form.effectiveFrom}
                    onChange={(event) =>
                      setForm({ ...form, effectiveFrom: event.target.value })
                    }
                  />
                </label>

                <label>
                  <span className="label">Effective to</span>
                  <input
                    className="input"
                    type="date"
                    value={form.effectiveTo}
                    onChange={(event) =>
                      setForm({ ...form, effectiveTo: event.target.value })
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
                        status: event.target.value as MainRuleForm["status"],
                      })
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>

                <label className="md:col-span-2">
                  <span className="label">Notes</span>
                  <textarea
                    className="input"
                    rows={3}
                    value={form.notes}
                    onChange={(event) =>
                      setForm({ ...form, notes: event.target.value })
                    }
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t p-4 dark:border-slate-800">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditingType(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={saving}
                onClick={() => void saveMainRule()}
              >
                <Save size={15} />
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {ptOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-950">
            <div className="flex items-center justify-between border-b p-4 dark:border-slate-800">
              <div>
                <h2 className="font-bold">
                  {editingPt ? "Edit Professional Tax" : "Add Professional Tax"}
                </h2>
                <p className="text-sm text-slate-500">
                  Create or edit a state PT slab.
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setPtOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="md:col-span-2">
                  <span className="label">Title</span>
                  <input
                    className="input"
                    value={ptForm.name}
                    onChange={(event) =>
                      setPtForm({ ...ptForm, name: event.target.value })
                    }
                  />
                </label>

                <label>
                  <span className="label">State *</span>
                  <select
                    className="select"
                    value={ptForm.stateCode}
                    onChange={(event) =>
                      setPtForm({ ...ptForm, stateCode: event.target.value })
                    }
                  >
                    {PT_STATES.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name} ({code})
                      </option>
                    ))}
                  </select>
                </label>

                <NumberField
                  label="PT amount ₹"
                  value={ptForm.fixedAmount}
                  min={0}
                  max={1000000}
                  step="1"
                  onChange={(value) =>
                    setPtForm({ ...ptForm, fixedAmount: value })
                  }
                />

                <NumberField
                  label="Minimum income ₹"
                  value={ptForm.thresholdMin}
                  min={0}
                  max={100000000}
                  step="1"
                  onChange={(value) =>
                    setPtForm({ ...ptForm, thresholdMin: value })
                  }
                />

                <NumberField
                  label="Maximum income ₹"
                  value={ptForm.thresholdMax}
                  min={0}
                  max={100000000}
                  step="1"
                  onChange={(value) =>
                    setPtForm({ ...ptForm, thresholdMax: value })
                  }
                />

                <label>
                  <span className="label">Effective from</span>
                  <input
                    className="input"
                    type="date"
                    value={ptForm.effectiveFrom}
                    onChange={(event) =>
                      setPtForm({
                        ...ptForm,
                        effectiveFrom: event.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  <span className="label">Effective to</span>
                  <input
                    className="input"
                    type="date"
                    value={ptForm.effectiveTo}
                    onChange={(event) =>
                      setPtForm({
                        ...ptForm,
                        effectiveTo: event.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  <span className="label">Status</span>
                  <select
                    className="select"
                    value={ptForm.status}
                    onChange={(event) =>
                      setPtForm({
                        ...ptForm,
                        status: event.target.value as PtForm["status"],
                      })
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>

                <label className="md:col-span-2">
                  <span className="label">Notes</span>
                  <textarea
                    className="input"
                    rows={3}
                    value={ptForm.notes}
                    onChange={(event) =>
                      setPtForm({ ...ptForm, notes: event.target.value })
                    }
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t p-4 dark:border-slate-800">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setPtOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={saving}
                onClick={() => void savePtRule()}
              >
                <Save size={15} />
                {saving ? "Saving..." : "Save PT"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = "0.01",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: string;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
