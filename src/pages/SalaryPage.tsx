import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmployeePicker } from "../components/EmployeePicker";
import { AllowancesManager } from "./AllowancesPage";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { salaryService } from "../services/salaryService";
import { statutoryService } from "../services/statutoryService";
import type {
  Employee,
  SalaryComponent,
  SalaryStructure,
  StatutoryPreview,
} from "../types";
import { money, shortDate } from "../utils/format";

const emptyComponentForm = () => ({
  code: "",
  name: "",
  componentType: "DEDUCTION" as
    "EARNING" | "DEDUCTION" | "EMPLOYER_CONTRIBUTION",
  taxable: false,
  percentageBased: false,
  defaultPercentage: "",
});

export default function SalaryPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const isAdmin = user?.role === "ADMIN";
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab")?.toUpperCase();
  const activeTab =
    canManage && requestedTab === "COMPONENTS" ? "COMPONENTS" : "STRUCTURES";

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [components, setComponents] = useState<SalaryComponent[]>([]);
  const [history, setHistory] = useState<SalaryStructure[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statutoryPreview, setStatutoryPreview] =
    useState<StatutoryPreview | null>(null);

  const [effectiveFrom, setEffectiveFrom] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [basicSalary, setBasicSalary] = useState("");
  const [componentValues, setComponentValues] = useState<
    Record<number, string>
  >({});
  const [revisionSourceId, setRevisionSourceId] = useState<number | null>(null);

  const [editingComponentId, setEditingComponentId] = useState<number | null>(
    null,
  );
  const [componentForm, setComponentForm] = useState(emptyComponentForm);

  const targetEmployeeId = canManage ? employee?.id : user?.employeeId;

  const loadComponents = async () => {
    if (!canManage) return;
    setComponents(await salaryService.components());
  };

  const loadSalary = async () => {
    if (!targetEmployeeId) {
      setHistory([]);
      if (canManage) {
        setRevisionSourceId(null);
        setBasicSalary("");
        setComponentValues({});
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = canManage
        ? await salaryService.forEmployee(targetEmployeeId)
        : await salaryService.mine();
      setHistory(data);

      // If this employee already has a salary structure, automatically load the
      // latest/current structure into the editable revision form. This means HR
      // immediately sees the previously saved Basic salary and component values.
      if (canManage) {
        if (data.length === 0) {
          setRevisionSourceId(null);
          setBasicSalary("");
          setComponentValues({});
          setEffectiveFrom(new Date().toISOString().slice(0, 10));
        } else {
          const today = new Date().toISOString().slice(0, 10);
          const source =
            data.find(
              (salary) =>
                salary.effectiveFrom <= today &&
                (!salary.effectiveTo || salary.effectiveTo >= today),
            ) ?? data[0];

          const values: Record<number, string> = {};
          source.items.forEach((item) => {
            values[item.componentId] =
              item.percentage != null
                ? String(item.percentage)
                : String(item.amount ?? 0);
          });

          setRevisionSourceId(source.id);
          setBasicSalary(String(source.basicSalary));
          setComponentValues(values);
          setEffectiveFrom(nextRevisionDate(source));
        }
      }
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSalary();
  }, [targetEmployeeId]);

  useEffect(() => {
    if (!canManage) return;
    void loadComponents().catch((requestError) =>
      setError(apiErrorMessage(requestError)),
    );
  }, [canManage]);

  const selectableComponents = useMemo(
    () =>
      components.filter(
        (component) =>
          component.status === "ACTIVE" && !component.systemManaged,
      ),
    [components],
  );

  const editingComponent = useMemo(
    () =>
      editingComponentId == null
        ? null
        : (components.find(
            (component) => component.id === editingComponentId,
          ) ?? null),
    [components, editingComponentId],
  );

  const componentAmount = (component: SalaryComponent) => {
    const basic = Number(basicSalary || 0);
    const rawValue = componentValues[component.id];
    const entered =
      rawValue == null || rawValue === ""
        ? Number(component.defaultPercentage ?? 0)
        : Number(rawValue);

    if (component.percentageBased) {
      return (basic * entered) / 100;
    }
    return entered;
  };

  const preview = useMemo(() => {
    const basic = Number(basicSalary || 0);
    let earnings = 0;
    let employeeDeductions = 0;
    let employerContributions = 0;

    selectableComponents.forEach((component) => {
      const amount = componentAmount(component);
      if (!Number.isFinite(amount) || amount <= 0) return;

      if (component.componentType === "EARNING") {
        earnings += amount;
      } else if (component.componentType === "DEDUCTION") {
        employeeDeductions += amount;
      } else if (component.componentType === "EMPLOYER_CONTRIBUTION") {
        employerContributions += amount;
      }
    });

    const gross = basic + earnings;
    const statutoryEmployee =
      statutoryPreview?.totalEmployeeStatutoryDeductions ?? 0;
    const statutoryEmployer = statutoryPreview?.totalEmployerContributions ?? 0;

    const totalEmployeeDeductions = employeeDeductions + statutoryEmployee;
    const totalEmployerContributions =
      employerContributions + statutoryEmployer;
    const monthlyCtc = gross + totalEmployerContributions;

    return {
      basic,
      earnings,
      gross,
      employeeDeductions,
      statutoryEmployee,
      totalEmployeeDeductions,
      configuredEmployerContributions: employerContributions,
      statutoryEmployer,
      totalEmployerContributions,
      monthlyCtc,
      annualCtc: monthlyCtc * 12,
      netBeforeTdsAndLop: Math.max(0, gross - totalEmployeeDeductions),
    };
  }, [basicSalary, componentValues, selectableComponents, statutoryPreview]);

  useEffect(() => {
    if (!canManage || !targetEmployeeId) {
      setStatutoryPreview(null);
      return;
    }

    const basic = Number(basicSalary || 0);
    if (!Number.isFinite(basic) || basic <= 0 || preview.gross <= 0) {
      setStatutoryPreview(null);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      void statutoryService
        .preview(targetEmployeeId, effectiveFrom, basic, preview.gross)
        .then((value) => {
          if (active) setStatutoryPreview(value);
        })
        .catch(() => {
          if (active) setStatutoryPreview(null);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [canManage, targetEmployeeId, effectiveFrom, basicSalary, preview.gross]);

  const resetComponentForm = () => {
    setEditingComponentId(null);
    setComponentForm(emptyComponentForm());
  };

  const startEditComponent = (component: SalaryComponent) => {
    if (component.systemManaged) return;
    setEditingComponentId(component.id);
    setComponentForm({
      code: component.code,
      name: component.name,
      componentType: component.componentType,
      taxable: component.taxable,
      percentageBased: component.percentageBased,
      defaultPercentage:
        component.defaultPercentage == null
          ? ""
          : String(component.defaultPercentage),
    });
  };

  const saveComponent = async () => {
    if (!componentForm.code.trim() || !componentForm.name.trim()) return;

    setSaving(true);
    setError("");
    try {
      const payload = {
        code: componentForm.code,
        name: componentForm.name,
        componentType: componentForm.componentType,
        taxable:
          componentForm.componentType === "EARNING" && componentForm.taxable,
        percentageBased: componentForm.percentageBased,
        defaultPercentage:
          componentForm.percentageBased && componentForm.defaultPercentage
            ? Number(componentForm.defaultPercentage)
            : null,
      };

      if (editingComponentId) {
        await salaryService.updateComponent(editingComponentId, payload);
      } else {
        await salaryService.createComponent(payload);
      }

      resetComponentForm();
      await loadComponents();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const toggleComponentStatus = async (component: SalaryComponent) => {
    setError("");
    try {
      await salaryService.changeComponentStatus(
        component.id,
        component.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      );
      await loadComponents();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    }
  };

  const deleteComponent = async (component: SalaryComponent) => {
    setError("");
    try {
      await salaryService.removeComponent(component.id);
      await loadComponents();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    }
  };

  const resetRevisionForm = () => {
    if (history.length > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const source =
        history.find(
          (salary) =>
            salary.effectiveFrom <= today &&
            (!salary.effectiveTo || salary.effectiveTo >= today),
        ) ?? history[0];

      const values: Record<number, string> = {};
      source.items.forEach((item) => {
        values[item.componentId] =
          item.percentage != null
            ? String(item.percentage)
            : String(item.amount ?? 0);
      });

      setRevisionSourceId(source.id);
      setEffectiveFrom(nextRevisionDate(source));
      setBasicSalary(String(source.basicSalary));
      setComponentValues(values);
      return;
    }

    setRevisionSourceId(null);
    setEffectiveFrom(new Date().toISOString().slice(0, 10));
    setBasicSalary("");
    setComponentValues({});
  };

  const nextRevisionDate = (salary: SalaryStructure) => {
    const today = new Date().toISOString().slice(0, 10);
    if (salary.effectiveFrom < today) return today;

    const next = new Date(`${salary.effectiveFrom}T00:00:00`);
    next.setDate(next.getDate() + 1);
    return next.toISOString().slice(0, 10);
  };

  const editAsNewRevision = (salary: SalaryStructure) => {
    const values: Record<number, string> = {};

    salary.items.forEach((item) => {
      const component = selectableComponents.find(
        (candidate) => candidate.id === item.componentId,
      );
      if (!component) return;

      values[item.componentId] =
        component.percentageBased && item.percentage != null
          ? String(item.percentage)
          : String(item.amount ?? 0);
    });

    setRevisionSourceId(salary.id);
    setEffectiveFrom(nextRevisionDate(salary));
    setBasicSalary(String(salary.basicSalary));
    setComponentValues(values);

    window.setTimeout(() => {
      document
        .getElementById("salary-revision-form")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };

  const createStructure = async () => {
    if (!employee || !basicSalary) return;

    setSaving(true);
    setError("");
    try {
      const items = selectableComponents
        .map((component) => {
          const rawValue = componentValues[component.id];
          const entered =
            rawValue == null || rawValue === ""
              ? Number(component.defaultPercentage ?? 0)
              : Number(rawValue);
          const amount = componentAmount(component);

          return {
            componentId: component.id,
            amount: Number.isFinite(amount) ? amount : 0,
            percentage:
              component.percentageBased && entered > 0 ? entered : null,
          };
        })
        .filter((item) => item.amount > 0);

      await salaryService.createStructure(employee.id, {
        effectiveFrom,
        currency: "INR",
        payFrequency: "MONTHLY",
        basicSalary: Number(basicSalary),
        items,
      });

      await loadSalary();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Salary & CTC"
        description={
          canManage
            ? "Employee Salary Structures and reusable Salary Components are managed together here."
            : "View your salary structure and compensation history."
        }
        actions={
          <button
            className="btn-secondary"
            type="button"
            onClick={() => void loadSalary()}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        }
      />

      <ErrorAlert message={error} />

      {canManage && (
        <div className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            className={
              activeTab === "STRUCTURES" ? "btn-primary" : "btn-secondary"
            }
            onClick={() => setSearchParams({ tab: "structures" })}
          >
            Employee Salary Structures
          </button>
          <button
            type="button"
            className={
              activeTab === "COMPONENTS" ? "btn-primary" : "btn-secondary"
            }
            onClick={() => setSearchParams({ tab: "components" })}
          >
            Salary Components
          </button>
        </div>
      )}

      {canManage && (
        <div className="space-y-5">
          {isAdmin && activeTab === "COMPONENTS" && (
            <section className="card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="section-title">
                    Deductions & employer contributions
                  </h2>
                  <p className="text-sm text-slate-500">
                    Non-allowance components live here. Allowances use the
                    advanced rules editor below, including
                    Greater/Less/Equal/Between conditions.
                  </p>
                </div>
                {editingComponentId && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={resetComponentForm}
                  >
                    <X size={16} /> Cancel edit
                  </button>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <label>
                  <span className="label">Code</span>
                  <input
                    className="input"
                    value={componentForm.code}
                    disabled={(editingComponent?.usageCount ?? 0) > 0}
                    onChange={(event) =>
                      setComponentForm({
                        ...componentForm,
                        code: event.target.value,
                      })
                    }
                    placeholder="OTHER_DEDUCTION"
                  />
                </label>

                <label>
                  <span className="label">Name</span>
                  <input
                    className="input"
                    value={componentForm.name}
                    onChange={(event) =>
                      setComponentForm({
                        ...componentForm,
                        name: event.target.value,
                      })
                    }
                    placeholder="Other Deduction"
                  />
                </label>

                <label>
                  <span className="label">Type</span>
                  <select
                    className="select"
                    value={componentForm.componentType}
                    disabled={(editingComponent?.usageCount ?? 0) > 0}
                    onChange={(event) => {
                      const componentType = event.target.value as
                        "EARNING" | "DEDUCTION" | "EMPLOYER_CONTRIBUTION";
                      setComponentForm({
                        ...componentForm,
                        componentType,
                        taxable:
                          componentType === "EARNING"
                            ? componentForm.taxable
                            : false,
                      });
                    }}
                  >
                    <option value="DEDUCTION">Deduction</option>
                    <option value="EMPLOYER_CONTRIBUTION">
                      Employer contribution
                    </option>
                  </select>
                </label>

                <label>
                  <span className="label">Default %</span>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    disabled={!componentForm.percentageBased}
                    value={componentForm.defaultPercentage}
                    onChange={(event) =>
                      setComponentForm({
                        ...componentForm,
                        defaultPercentage: event.target.value,
                      })
                    }
                    placeholder={
                      componentForm.percentageBased
                        ? "12"
                        : "Enable percentage based"
                    }
                  />
                </label>
              </div>

              {editingComponent && editingComponent.usageCount > 0 && (
                <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                  This component is already used in{" "}
                  {editingComponent.usageCount} salary structure(s). You can
                  edit its name, taxable flag, percentage/fixed setup and
                  default value. Code and Earning/Deduction type stay locked to
                  protect historical payroll classification.
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-5">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    disabled={componentForm.componentType !== "EARNING"}
                    checked={componentForm.taxable}
                    onChange={(event) =>
                      setComponentForm({
                        ...componentForm,
                        taxable: event.target.checked,
                      })
                    }
                  />
                  Taxable earning
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={componentForm.percentageBased}
                    onChange={(event) =>
                      setComponentForm({
                        ...componentForm,
                        percentageBased: event.target.checked,
                        defaultPercentage: event.target.checked
                          ? componentForm.defaultPercentage
                          : "",
                      })
                    }
                  />
                  Percentage of Basic
                </label>
              </div>

              <button
                type="button"
                className="btn-primary mt-4"
                onClick={() => void saveComponent()}
                disabled={saving}
              >
                {editingComponentId ? <Pencil size={16} /> : <Plus size={16} />}
                {editingComponentId ? "Update component" : "Create component"}
              </button>

              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                <div className="flex gap-2">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  <p>
                    TDS, LOP, loan EMI, salary-advance recovery, reimbursements
                    and leave encashment are generated dynamically by Payroll.
                    Do not configure them as fixed salary components.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {components
                  .filter((component) => component.componentType !== "EARNING")
                  .map((component) => (
                    <div
                      key={component.id}
                      className={`rounded-2xl border p-4 ${
                        component.status === "ACTIVE"
                          ? "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/30"
                          : "border-slate-200 bg-slate-100/70 opacity-75 dark:border-slate-700 dark:bg-slate-900/20"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-slate-800 dark:text-white">
                              {component.name}
                            </p>
                            <StatusBadge status={component.status} />
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {component.code} · {component.componentType}
                            {component.percentageBased
                              ? ` · ${component.defaultPercentage ?? 0}% of Basic`
                              : " · Fixed amount"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Used in {component.usageCount} salary structure(s)
                          </p>
                          {component.systemManaged && (
                            <p className="mt-2 text-xs font-semibold text-amber-700">
                              System-calculated by Payroll / Tax & TDS
                            </p>
                          )}
                        </div>

                        <div className="flex gap-1">
                          {!component.systemManaged && (
                            <button
                              type="button"
                              className="icon-button text-violet-600"
                              title={
                                component.usageCount > 0
                                  ? "Edit future/default settings (code/type are protected)"
                                  : "Edit component"
                              }
                              onClick={() => startEditComponent(component)}
                            >
                              <Pencil size={15} />
                            </button>
                          )}

                          <button
                            type="button"
                            className={
                              component.status === "ACTIVE"
                                ? "icon-button text-amber-600"
                                : "icon-button text-emerald-600"
                            }
                            title={
                              component.status === "ACTIVE"
                                ? "Deactivate"
                                : "Activate"
                            }
                            onClick={() =>
                              void toggleComponentStatus(component)
                            }
                          >
                            {component.status === "ACTIVE" ? (
                              <PowerOff size={15} />
                            ) : (
                              <Power size={15} />
                            )}
                          </button>

                          <button
                            type="button"
                            className="icon-button text-rose-600"
                            title={
                              component.usageCount > 0
                                ? "Delete from future use (history is preserved)"
                                : "Delete component"
                            }
                            onClick={() => void deleteComponent(component)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {activeTab === "COMPONENTS" && <AllowancesManager embedded />}

          {activeTab === "STRUCTURES" && (
            <>
              <EmployeePicker
                value={employee?.id}
                onChange={(nextEmployee) => {
                  setEmployee(nextEmployee);
                  resetRevisionForm();
                }}
                label="Salary employee"
              />

              {employee && (
                <section
                  id="salary-revision-form"
                  className="card phase2-form-card p-5 sm:p-6"
                >
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="phase2-icon">
                        <WalletCards size={20} />
                      </div>
                      <div>
                        <h2 className="section-title">
                          {revisionSourceId
                            ? "Edit salary as new revision"
                            : "New salary revision"}
                        </h2>
                        <p className="text-sm text-slate-500">
                          {employee.employeeCode} · {employee.fullName}
                        </p>
                      </div>
                    </div>

                    {revisionSourceId && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={resetRevisionForm}
                      >
                        <X size={16} /> Cancel revision edit
                      </button>
                    )}
                  </div>

                  {revisionSourceId && (
                    <div className="mb-5 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-800 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-violet-200">
                      Previous salary values are loaded automatically. Change
                      only what is required and save as a new effective salary
                      revision; old salary and payroll history remain unchanged.
                    </div>
                  )}

                  <div className="grid gap-4 md:grid-cols-3">
                    <label>
                      <span className="label">Effective from</span>
                      <input
                        className="input"
                        type="date"
                        value={effectiveFrom}
                        onChange={(event) =>
                          setEffectiveFrom(event.target.value)
                        }
                      />
                    </label>
                    <label>
                      <span className="label">Basic salary</span>
                      <input
                        className="input"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={basicSalary}
                        onChange={(event) => setBasicSalary(event.target.value)}
                        placeholder="50000"
                      />
                    </label>
                    <label>
                      <span className="label">Pay frequency</span>
                      <input className="input" value="MONTHLY" readOnly />
                      <span className="mt-1 block text-xs text-slate-500">
                        Current payroll runs are monthly.
                      </span>
                    </label>
                  </div>

                  {selectableComponents.length === 0 ? (
                    <div className="mt-5 rounded-2xl border border-slate-200 p-4 text-sm text-slate-500">
                      No active fixed salary components are available. Basic
                      salary can still be saved by itself.
                    </div>
                  ) : (
                    <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {selectableComponents.map((component) => {
                        const fallbackValue =
                          component.percentageBased &&
                          component.defaultPercentage != null
                            ? String(component.defaultPercentage)
                            : "";
                        const value =
                          componentValues[component.id] ?? fallbackValue;
                        const calculated = componentAmount(component);

                        return (
                          <label key={component.id}>
                            <span className="label">
                              {component.name}{" "}
                              <small className="text-slate-400">
                                ({component.componentType})
                              </small>
                            </span>
                            <div className="relative">
                              <input
                                className="input"
                                type="number"
                                min="0"
                                max={
                                  component.percentageBased ? "100" : undefined
                                }
                                step="0.01"
                                value={value}
                                onChange={(event) =>
                                  setComponentValues((current) => ({
                                    ...current,
                                    [component.id]: event.target.value,
                                  }))
                                }
                                placeholder={
                                  component.percentageBased
                                    ? "Percentage of Basic"
                                    : "0.00"
                                }
                              />
                            </div>
                            {component.percentageBased && (
                              <span className="mt-1 block text-xs text-slate-500">
                                {value || 0}% of Basic = {money(calculated)}
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <div className="phase2-summary-grid mt-6">
                    <div>
                      <span>Basic salary</span>
                      <strong>{money(preview.basic)}</strong>
                    </div>
                    <div>
                      <span>Gross salary</span>
                      <strong>{money(preview.gross)}</strong>
                    </div>
                    <div>
                      <span>Employee deductions</span>
                      <strong>{money(preview.totalEmployeeDeductions)}</strong>
                    </div>
                    <div>
                      <span>Employer contributions</span>
                      <strong>
                        {money(preview.totalEmployerContributions)}
                      </strong>
                    </div>
                    <div>
                      <span>Monthly CTC</span>
                      <strong>{money(preview.monthlyCtc)}</strong>
                    </div>
                    <div>
                      <span>Annual CTC</span>
                      <strong>{money(preview.annualCtc)}</strong>
                    </div>
                    <div>
                      <span>Estimated take-home</span>
                      <strong>{money(preview.netBeforeTdsAndLop)}</strong>
                    </div>
                  </div>

                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300">
                    <p>
                      <strong>
                        CTC = Gross salary + employer contributions.
                      </strong>{" "}
                      Employer PF/EPS/ESI are included in employer cost when the
                      employee statutory profile and effective rules are
                      available. Employee PF/ESI/PT are deductions and do not
                      reduce CTC.
                    </p>
                    <p className="mt-2">
                      TDS, LOP, reimbursements, encashment, loans and salary
                      advances are monthly payroll values. Estimated take-home
                      here is before TDS and LOP.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn-primary mt-6"
                    disabled={saving || !basicSalary}
                    onClick={() => void createStructure()}
                  >
                    {revisionSourceId ? (
                      <Pencil size={16} />
                    ) : (
                      <Plus size={16} />
                    )}{" "}
                    {saving
                      ? "Saving…"
                      : revisionSourceId
                        ? "Save as new salary revision"
                        : "Create salary revision"}
                  </button>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === "STRUCTURES" && (
        <section className="mt-6">
          {loading ? (
            <LoadingBlock label="Loading salary history…" />
          ) : !targetEmployeeId ? (
            <EmptyState
              title="Select an employee"
              description="Choose an employee to view or configure salary."
            />
          ) : history.length === 0 ? (
            <EmptyState
              title="No salary structure"
              description="No salary has been configured for this employee yet."
            />
          ) : (
            <div className="grid gap-5 xl:grid-cols-2">
              {history.map((salary) => (
                <article key={salary.id} className="card p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.15em] text-violet-600">
                        {salary.employeeCode}
                      </p>
                      <h3 className="mt-1 text-lg font-black text-slate-900 dark:text-white">
                        {salary.employeeName}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Effective {shortDate(salary.effectiveFrom)}{" "}
                        {salary.effectiveTo
                          ? `→ ${shortDate(salary.effectiveTo)}`
                          : "→ Current"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {canManage && (
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => editAsNewRevision(salary)}
                          title="Load this salary into the editable revision form"
                        >
                          <Pencil size={15} /> Edit as new revision
                        </button>
                      )}
                      <StatusBadge status={salary.status} />
                    </div>
                  </div>

                  <div className="phase2-money-panel mt-5">
                    <div>
                      <span>Basic</span>
                      <strong>
                        {money(salary.basicSalary, salary.currency)}
                      </strong>
                    </div>
                    <div>
                      <span>Gross</span>
                      <strong>
                        {money(salary.grossSalary, salary.currency)}
                      </strong>
                    </div>
                    <div>
                      <span>Employee deductions</span>
                      <strong>
                        {money(salary.totalDeductions, salary.currency)}
                      </strong>
                    </div>
                    <div>
                      <span>Employer contributions</span>
                      <strong>
                        {money(
                          salary.employerContributionTotal,
                          salary.currency,
                        )}
                      </strong>
                    </div>
                    <div>
                      <span>Monthly CTC</span>
                      <strong>
                        {money(salary.monthlyCtc, salary.currency)}
                      </strong>
                    </div>
                    <div>
                      <span>Annual CTC</span>
                      <strong>
                        {money(salary.annualCtc, salary.currency)}
                      </strong>
                    </div>
                    <div className="phase2-money-primary">
                      <span>Estimated take-home</span>
                      <strong>
                        {money(salary.netSalary, salary.currency)}
                      </strong>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    Statutory PF/EPS, ESI, Professional Tax and TDS are
                    calculated by payroll using the employee statutory profile
                    and effective rules. Employer contributions are part of
                    employer cost and do not reduce employee net pay.
                  </p>

                  {salary.effectiveFrom <=
                    new Date().toISOString().slice(0, 10) &&
                    (!salary.effectiveTo ||
                      salary.effectiveTo >=
                        new Date().toISOString().slice(0, 10)) && (
                      <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                        <CheckCircle2 size={16} /> Current salary structure
                      </div>
                    )}

                  {salary.items.length > 0 && (
                    <div className="mt-5 space-y-2">
                      {salary.items.map((item) => (
                        <div
                          key={`${salary.id}-${item.componentId}`}
                          className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-900/30"
                        >
                          <div>
                            <span className="font-semibold text-slate-600 dark:text-slate-300">
                              {item.name ?? item.code}
                            </span>
                            {item.percentage != null && (
                              <span className="ml-2 text-xs text-slate-400">
                                {item.percentage}% of Basic
                              </span>
                            )}
                          </div>
                          <span
                            className={
                              item.componentType === "DEDUCTION"
                                ? "font-bold text-rose-600"
                                : "font-bold text-emerald-600"
                            }
                          >
                            {item.componentType === "DEDUCTION" ? "−" : "+"}
                            {money(item.amount, salary.currency)}
                          </span>
                        </div>
                      ))}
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
