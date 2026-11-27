import {
  Building2,
  Check,
  Eye,
  Play,
  RefreshCcw,
  Search,
  TriangleAlert,
  UserRoundCheck,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { employeeService } from "../services/employeeService";
import { payrollService } from "../services/payrollService";
import type {
  Department,
  Employee,
  PayrollCalculationMode,
  PayrollCalculationResult,
  PayrollCalculationScope,
  PayrollScopePreview,
  PayrollScopeRequest,
} from "../types";

interface Props {
  payMonth: string;
  notes: string;
  disabled?: boolean;
  onPayMonthChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  onCalculated: (result: PayrollCalculationResult) => void | Promise<void>;
}

const scopeOptions: Array<{
  value: PayrollCalculationScope;
  title: string;
  description: string;
}> = [
  {
    value: "ALL",
    title: "All eligible employees",
    description: "Company-wide payroll.",
  },
  {
    value: "DEPARTMENTS",
    title: "Selected departments",
    description: "One or multiple departments.",
  },
  {
    value: "EMPLOYEES",
    title: "Selected employees",
    description: "Search and pick employees.",
  },
  {
    value: "DEPARTMENTS_AND_EMPLOYEES",
    title: "Departments + employees",
    description: "Departments plus additional individual employees.",
  },
];

const modeOptions: Array<{
  value: PayrollCalculationMode;
  title: string;
  description: string;
}> = [
  {
    value: "REMAINING",
    title: "Calculate remaining",
    description: "Only employees that do not yet have payroll for this month.",
  },
  {
    value: "CHANGED",
    title: "Recalculate changed",
    description: "Only calculated employees marked as needing recalculation.",
  },
  {
    value: "FORCE_SELECTED",
    title: "Recalculate selected scope",
    description: "Replace eligible unapproved payroll rows in this scope.",
  },
];

export function PayrollCalculationScope({
  payMonth,
  notes,
  disabled,
  onPayMonthChange,
  onNotesChange,
  onCalculated,
}: Props) {
  const [scope, setScope] = useState<PayrollCalculationScope>("ALL");
  const [mode, setMode] = useState<PayrollCalculationMode>("REMAINING");
  const [departmentIds, setDepartmentIds] = useState<number[]>([]);
  const [employeeIds, setEmployeeIds] = useState<number[]>([]);
  const [excludedEmployeeIds, setExcludedEmployeeIds] = useState<number[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [preview, setPreview] = useState<PayrollScopePreview | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loadingPeople, setLoadingPeople] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    departmentService
      .list()
      .then((rows) =>
        setDepartments(rows.filter((row) => row.status !== "INACTIVE")),
      )
      .catch((e) => setError(apiErrorMessage(e)));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoadingPeople(true);
      employeeService
        .list({
          search: employeeSearch.trim() || undefined,
          status: "ACTIVE",
          page: 0,
          size: 100,
        })
        .then((page) => setEmployees(page.content))
        .catch((e) => setError(apiErrorMessage(e)))
        .finally(() => setLoadingPeople(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [employeeSearch]);

  useEffect(() => {
    setPreview(null);
  }, [payMonth, scope, departmentIds, employeeIds, excludedEmployeeIds, mode]);

  const scopeRequest = (): PayrollScopeRequest => ({
    payMonth,
    scope,
    departmentIds,
    employeeIds,
    excludedEmployeeIds,
    search: employeeSearch.trim() || undefined,
  });

  const validationMessage = () => {
    if (scope === "DEPARTMENTS" && departmentIds.length === 0) {
      return "Select at least one department.";
    }
    if (scope === "EMPLOYEES" && employeeIds.length === 0) {
      return "Select at least one employee.";
    }
    if (
      scope === "DEPARTMENTS_AND_EMPLOYEES" &&
      departmentIds.length === 0 &&
      employeeIds.length === 0
    ) {
      return "Select at least one department or employee.";
    }
    return "";
  };

  const openPreview = async () => {
    const validation = validationMessage();
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await payrollService.previewScope(scopeRequest());
      setPreview(result);
      setConfirmOpen(true);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const calculate = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await payrollService.calculate({
        payMonth,
        notes: notes.trim() || undefined,
        scope,
        departmentIds,
        employeeIds,
        excludedEmployeeIds,
        calculationMode: mode,
      });
      setConfirmOpen(false);
      setPreview(null);
      await onCalculated(result);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (
    values: number[],
    setValues: (value: number[]) => void,
    id: number,
  ) => {
    setValues(
      values.includes(id)
        ? values.filter((value) => value !== id)
        : [...values, id],
    );
  };

  const modeCount = useMemo(() => {
    if (!preview) return 0;
    if (mode === "CHANGED") {
      return preview.employees.filter((e) => e.ready && e.needsRecalculation)
        .length;
    }
    if (mode === "FORCE_SELECTED") {
      return preview.employees.filter((e) => e.ready).length;
    }
    return preview.employees.filter((e) => e.ready && !e.alreadyCalculated)
      .length;
  }, [preview, mode]);

  const showDepartments =
    scope === "DEPARTMENTS" || scope === "DEPARTMENTS_AND_EMPLOYEES";
  const showEmployeeIncludes =
    scope === "EMPLOYEES" || scope === "DEPARTMENTS_AND_EMPLOYEES";

  return (
    <section className="card mb-6 p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">Payroll calculation scope</h2>
          <p className="mt-1 text-sm text-slate-500">
            Calculate the whole company, selected departments, or searched
            employees. Existing unaffected payroll is left untouched.
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
          <TriangleAlert className="mr-1 inline" size={14} />A confirmation
          warning appears before calculation.
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <label>
          <span className="label">Payroll month</span>
          <input
            className="input"
            required
            type="month"
            value={payMonth}
            onChange={(e) => onPayMonthChange(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Notes</span>
          <input
            className="input"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Optional payroll note"
          />
        </label>
      </div>

      <div className="mt-5">
        <p className="label">Calculate for</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {scopeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`rounded-2xl border p-4 text-left transition ${
                scope === option.value
                  ? "border-violet-500 bg-violet-50 ring-1 ring-violet-500 dark:bg-violet-950/20"
                  : "border-slate-200 hover:border-violet-300 dark:border-slate-800"
              }`}
              onClick={() => setScope(option.value)}
            >
              <div className="flex items-center gap-2 font-black">
                {option.value.includes("DEPARTMENT") ? (
                  <Building2 size={17} />
                ) : (
                  <Users size={17} />
                )}
                {option.title}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {option.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {showDepartments && (
        <div className="mt-5 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="font-black">Departments</p>
              <p className="text-xs text-slate-500">
                Choose one or multiple departments.
              </p>
            </div>
            <button
              type="button"
              className="text-xs font-bold text-violet-600"
              onClick={() =>
                setDepartmentIds(
                  departmentIds.length === departments.length
                    ? []
                    : departments.map((d) => d.id),
                )
              }
            >
              {departmentIds.length === departments.length
                ? "Clear all"
                : "Select all"}
            </button>
          </div>
          <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((department) => (
              <label
                key={department.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800"
              >
                <input
                  type="checkbox"
                  checked={departmentIds.includes(department.id)}
                  onChange={() =>
                    toggle(departmentIds, setDepartmentIds, department.id)
                  }
                />
                <span>
                  <b>{department.departmentName}</b>
                  <span className="ml-1 text-xs text-slate-500">
                    ({department.employeeCount})
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {(showEmployeeIncludes || scope === "ALL" || scope === "DEPARTMENTS") && (
        <div className="mt-5 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3">
            <p className="font-black">
              {showEmployeeIncludes
                ? "Employees / exceptions"
                : "Employee exclusions"}
            </p>
            <p className="text-xs text-slate-500">
              Search by employee name, code or email.{" "}
              {showEmployeeIncludes
                ? "Include employees individually or exclude exceptions."
                : "Exclude specific employees from this payroll scope."}
            </p>
          </div>

          <label className="relative block">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="input input-with-icon"
              value={employeeSearch}
              onChange={(e) => setEmployeeSearch(e.target.value)}
              placeholder="Search employee name / code / email…"
            />
          </label>

          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
            {loadingPeople && (
              <p className="py-4 text-center text-sm text-slate-500">
                Searching employees…
              </p>
            )}
            {!loadingPeople &&
              employees.map((employee) => {
                const included = employeeIds.includes(employee.id);
                const excluded = excludedEmployeeIds.includes(employee.id);
                return (
                  <div
                    key={employee.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="font-bold">{employee.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {employee.employeeCode} ·{" "}
                        {employee.employment?.departmentName ?? "Unassigned"} ·{" "}
                        {employee.employment?.designationName ??
                          "No designation"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {showEmployeeIncludes && (
                        <button
                          type="button"
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${included ? "border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-950/20" : "border-slate-200 dark:border-slate-700"}`}
                          onClick={() => {
                            toggle(employeeIds, setEmployeeIds, employee.id);
                            if (!included && excluded) {
                              setExcludedEmployeeIds((ids) =>
                                ids.filter((id) => id !== employee.id),
                              );
                            }
                          }}
                        >
                          {included ? (
                            <Check className="mr-1 inline" size={13} />
                          ) : (
                            <UserRoundCheck className="mr-1 inline" size={13} />
                          )}
                          {included ? "Included" : "Include"}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${excluded ? "border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-950/20" : "border-slate-200 dark:border-slate-700"}`}
                        onClick={() => {
                          toggle(
                            excludedEmployeeIds,
                            setExcludedEmployeeIds,
                            employee.id,
                          );
                          if (!excluded && included) {
                            setEmployeeIds((ids) =>
                              ids.filter((id) => id !== employee.id),
                            );
                          }
                        }}
                      >
                        <X className="mr-1 inline" size={13} />
                        {excluded ? "Excluded" : "Exclude"}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>

          {(employeeIds.length > 0 || excludedEmployeeIds.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
              {employeeIds.length > 0 && (
                <span className="rounded-full bg-violet-100 px-3 py-1 text-violet-700 dark:bg-violet-950/30 dark:text-violet-200">
                  {employeeIds.length} individually included
                </span>
              )}
              {excludedEmployeeIds.length > 0 && (
                <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-700 dark:bg-rose-950/30 dark:text-rose-200">
                  {excludedEmployeeIds.length} excluded
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-5">
        <p className="label">Calculation action</p>
        <div className="grid gap-3 md:grid-cols-3">
          {modeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setMode(option.value)}
              className={`rounded-2xl border p-3 text-left ${
                mode === option.value
                  ? "border-violet-500 bg-violet-50 dark:bg-violet-950/20"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <p className="font-black">{option.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {option.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {preview && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setConfirmOpen(true)}
          >
            <Eye size={16} /> Last preview
          </button>
        )}
        <button
          type="button"
          className="btn-primary"
          disabled={disabled || busy}
          onClick={() => void openPreview()}
        >
          {busy ? (
            <RefreshCcw className="animate-spin" size={16} />
          ) : (
            <Eye size={16} />
          )}
          Preview & Calculate
        </button>
      </div>

      {confirmOpen && preview && (
        <div
          className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => !busy && setConfirmOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-950"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">
                  Calculate {payMonth} payroll?
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review the exact scope before changing payroll records.
                </p>
              </div>
              <button
                className="icon-button"
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <PreviewMetric label="Matched" value={preview.matchedEmployees} />
              <PreviewMetric label="Ready" value={preview.readyEmployees} />
              <PreviewMetric
                label="Blocked"
                value={preview.blockedEmployees}
                danger
              />
              <PreviewMetric
                label="Warnings"
                value={preview.warningEmployees}
                warning
              />
              <PreviewMetric
                label="Remaining"
                value={preview.remainingEmployees}
              />
              <PreviewMetric
                label="Needs Recalc"
                value={preview.needsRecalculationEmployees}
                warning
              />
            </div>

            {preview.blockedEmployees > 0 && (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-200">
                <p className="font-black">
                  <TriangleAlert className="mr-1 inline" size={16} />
                  {preview.blockedEmployees} employee(s) are blocked and will
                  not be calculated.
                </p>
                <div className="mt-2 max-h-32 space-y-1 overflow-y-auto">
                  {preview.issues
                    .filter((issue) => issue.severity === "BLOCKER")
                    .map((issue, index) => (
                      <p key={`${issue.employeeId}-${issue.code}-${index}`}>
                        <b>
                          {issue.employeeCode} · {issue.employeeName}:
                        </b>{" "}
                        {issue.message}
                      </p>
                    ))}
                </div>
              </div>
            )}

            {mode === "FORCE_SELECTED" &&
              preview.alreadyCalculatedEmployees > 0 && (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
                  <b>Recalculation warning:</b> existing unapproved payroll rows
                  in this scope can be replaced. Approved, paid and locked
                  payroll remains protected by the backend.
                </div>
              )}

            <div className="mt-4 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-sm">
                <thead className="table-head sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left">Employee</th>
                    <th className="px-3 py-2 text-left">Department</th>
                    <th className="px-3 py-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.employees.map((employee) => (
                    <tr key={employee.employeeId} className="table-row">
                      <td className="px-3 py-2">
                        <b>{employee.employeeName}</b>
                        <div className="text-xs text-slate-500">
                          {employee.employeeCode}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {employee.departmentName ?? "Unassigned"}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-black ${
                            employee.blocked
                              ? "bg-rose-100 text-rose-700"
                              : employee.needsRecalculation
                                ? "bg-amber-100 text-amber-700"
                                : employee.alreadyCalculated
                                  ? "bg-slate-100 text-slate-700"
                                  : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {employee.payrollStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                This action will attempt to calculate{" "}
                <span className="text-violet-600">{modeCount}</span>{" "}
                employee(s).
              </p>
              <div className="flex gap-2">
                <button
                  className="btn-secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn-primary"
                  type="button"
                  disabled={busy || modeCount === 0}
                  onClick={() => void calculate()}
                >
                  {busy ? (
                    <RefreshCcw className="animate-spin" size={16} />
                  ) : (
                    <Play size={16} />
                  )}
                  {mode === "CHANGED"
                    ? `Recalculate ${modeCount} Changed`
                    : mode === "FORCE_SELECTED"
                      ? `Recalculate ${modeCount}`
                      : `Calculate ${modeCount} Remaining`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function PreviewMetric({
  label,
  value,
  danger,
  warning,
}: {
  label: string;
  value: number;
  danger?: boolean;
  warning?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-3 ${
        danger
          ? "border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/20"
          : warning
            ? "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20"
            : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
      }`}
    >
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-black">{value}</p>
    </div>
  );
}
