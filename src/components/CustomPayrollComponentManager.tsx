import {
  BadgeIndianRupee,
  Calculator,
  Check,
  ChevronDown,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ErrorAlert, LoadingBlock } from "./Feedback";
import { PageHeader } from "./PageHeader";
import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { designationService } from "../services/designationService";
import { employeeService } from "../services/employeeService";
import {
  salaryService,
  type SalaryComponentPayload,
} from "../services/salaryService";

import type {
  Department,
  Designation,
  Employee,
  SalaryComponent,
  SalaryComponentScope,
} from "../types";
import { money, shortDate } from "../utils/format";

type ManagerKind = "ALLOWANCE" | "DEDUCTION";
type AmountMethod = "FIXED" | "PERCENTAGE";
type ScopeMode = "ALL" | "INCLUDE" | "EXCLUDE";
type EligibilityType =
  | "ALL"
  | "NEW_JOINER"
  | "JOINING_DATE_RANGE"
  | "TENURE"
  | "PROBATION"
  | "CONFIRMED";
type EligibilityUnit = "DAYS" | "MONTHS" | "YEARS";
type ApplyMode = "EVERY_PAYROLL" | "ONCE" | "FIRST_N_PAYROLLS";
type CalculationBase =
  | "PAYABLE_BASIC"
  | "CONTRACT_BASIC"
  | "PAYABLE_GROSS"
  | "CONTRACT_GROSS"
  | "BASIC"
  | "GROSS";

type Props = {
  kind: ManagerKind;
  embedded?: boolean;
  onSaved?: (component: SalaryComponent) => void | Promise<void>;
};

type FormState = {
  code: string;
  name: string;
  description: string;

  amountMethod: AmountMethod;
  fixedAmount: string;
  percentage: string;
  calculationBase: CalculationBase;

  conditionEnabled: boolean;
  conditionOperator: string;
  conditionFrom: string;
  conditionTo: string;

  eligibilityType: EligibilityType;
  eligibilityOperator: string;
  eligibilityValue: string;
  eligibilityValueTo: string;
  eligibilityUnit: EligibilityUnit;
  eligibilityFromDate: string;
  eligibilityToDate: string;
  applyMode: ApplyMode;
  applyCount: string;

  departmentMode: ScopeMode;
  departmentIds: number[];
  designationMode: ScopeMode;
  designationIds: number[];
  employeeMode: ScopeMode;
  employeeIds: number[];

  scheduleType: "RECURRING" | "ONE_TIME" | "VARIABLE";
  oneTimeDate: string;
  effectiveFrom: string;
  effectiveTo: string;

  taxable: boolean;
  prorateByPaidDays: boolean;
  payslipVisible: boolean;
  includeInCtc: boolean;

  // Hidden values are deliberately preserved. This form does not manage statutory wage bases.
  includeInPfWages: boolean;
  includeInEsiWages: boolean;
  taxTreatment: string;
  preTax: boolean;
  updateCompensation: string | null;
};

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
};

const operators: Array<[string, string]> = [
  ["GT", "Greater Than (>)"],
  ["GTE", "Greater Than or Equal (>=)"],
  ["LT", "Less Than (<)"],
  ["LTE", "Less Than or Equal (<=)"],
  ["EQ", "Equal (=)"],
  ["NEQ", "Not Equal (!=)"],
  ["BETWEEN", "Between / Range"],
];

const scopeModes: Array<[ScopeMode, string]> = [
  ["ALL", "All"],
  ["INCLUDE", "Include selected"],
  ["EXCLUDE", "Exclude selected"],
];

function blankForm(kind: ManagerKind): FormState {
  return {
    code: "",
    name: "",
    description: "",
    amountMethod: "FIXED",
    fixedAmount: "",
    percentage: "",
    calculationBase: "PAYABLE_BASIC",
    conditionEnabled: false,
    conditionOperator: "GT",
    conditionFrom: "",
    conditionTo: "",
    eligibilityType: "ALL",
    eligibilityOperator: "LTE",
    eligibilityValue: "30",
    eligibilityValueTo: "",
    eligibilityUnit: "DAYS",
    eligibilityFromDate: "",
    eligibilityToDate: "",
    applyMode: "EVERY_PAYROLL",
    applyCount: "",
    departmentMode: "ALL",
    departmentIds: [],
    designationMode: "ALL",
    designationIds: [],
    employeeMode: "ALL",
    employeeIds: [],
    scheduleType: "RECURRING",
    oneTimeDate: "",
    effectiveFrom: today(),
    effectiveTo: "",
    taxable: kind === "ALLOWANCE",
    prorateByPaidDays: kind === "ALLOWANCE",
    payslipVisible: true,
    includeInCtc: kind === "ALLOWANCE",
    includeInPfWages: false,
    includeInEsiWages: false,
    taxTreatment: "NORMAL",
    preTax: false,
    updateCompensation: null,
  };
}

function modeFor(scopes: SalaryComponentScope[], type: string): ScopeMode {
  const same = scopes.filter((scope) => scope.scopeType === type);
  if (same.some((scope) => scope.include)) return "INCLUDE";
  if (same.some((scope) => !scope.include)) return "EXCLUDE";
  return "ALL";
}

function idsFor(scopes: SalaryComponentScope[], type: string, mode: ScopeMode) {
  if (mode === "ALL") return [];
  const include = mode === "INCLUDE";
  return scopes
    .filter((scope) => scope.scopeType === type && scope.include === include)
    .map((scope) => Number(scope.scopeValue))
    .filter(Number.isFinite);
}

function operatorText(value?: string | null) {
  return (
    {
      GT: ">",
      GTE: ">=",
      LT: "<",
      LTE: "<=",
      EQ: "=",
      NEQ: "!=",
      BETWEEN: "between",
    }[value ?? ""] ??
    value ??
    ""
  );
}

function calculationBaseLabel(value?: string | null) {
  switch ((value ?? "").toUpperCase()) {
    case "PAYABLE_BASIC":
      return "Payable Basic Salary";
    case "CONTRACT_BASIC":
      return "Contract Basic Salary";
    case "PAYABLE_GROSS":
      return "Payable Gross Salary";
    case "CONTRACT_GROSS":
      return "Contract Gross Salary";
    case "GROSS":
      return "Gross Salary (legacy)";
    case "BASIC":
      return "Basic Salary (legacy)";
    default:
      return value || "Payable Basic Salary";
  }
}

function amountSummary(component: SalaryComponent) {
  const base = calculationBaseLabel(component.calculationBase);
  const amount =
    component.defaultPercentage != null
      ? `${Number(component.defaultPercentage)}% of ${base}`
      : money(component.fixedAmount ?? 0);

  if (component.calculationType !== "CONDITIONAL") return amount;
  if (component.conditionOperator === "BETWEEN") {
    return `${amount} when ${base} is between ${money(component.conditionFrom ?? 0)} and ${money(component.conditionTo ?? 0)}`;
  }
  return `${amount} when ${base} ${operatorText(component.conditionOperator)} ${money(component.conditionFrom ?? 0)}`;
}

function scopeSummary(component: SalaryComponent) {
  const scopes = component.scopes ?? [];
  const include = scopes.filter((scope) => scope.include);
  const exclude = scopes.filter((scope) => !scope.include);
  const parts: string[] = [];

  if (include.length === 0) parts.push("All employees");
  else {
    const dep = include.filter((s) => s.scopeType === "DEPARTMENT").length;
    const des = include.filter((s) => s.scopeType === "DESIGNATION").length;
    const emp = include.filter((s) => s.scopeType === "EMPLOYEE").length;
    if (dep) parts.push(`${dep} dept included`);
    if (des) parts.push(`${des} designation included`);
    if (emp) parts.push(`${emp} employee included`);
  }

  if (exclude.length) parts.push(`${exclude.length} excluded`);
  return parts.join(" · ");
}

function eligibilitySummary(component: SalaryComponent) {
  const type = (component.eligibilityType ?? "ALL").toUpperCase();
  const applyMode = (component.applyMode ?? "EVERY_PAYROLL").toUpperCase();

  let rule = "All employees";
  if (type === "NEW_JOINER") {
    rule = `New joiners: first ${component.eligibilityValue ?? 0} ${(component.eligibilityUnit ?? "DAYS").toLowerCase()}`;
  } else if (type === "JOINING_DATE_RANGE") {
    rule = `Joined ${component.eligibilityFromDate ?? "—"} to ${component.eligibilityToDate ?? "—"}`;
  } else if (type === "TENURE") {
    const op = operatorText(component.eligibilityOperator);
    const valueTo =
      component.eligibilityOperator === "BETWEEN"
        ? ` and ${component.eligibilityValueTo ?? 0}`
        : "";
    rule = `Tenure ${op} ${component.eligibilityValue ?? 0}${valueTo} ${(component.eligibilityUnit ?? "DAYS").toLowerCase()}`;
  } else if (type === "PROBATION") {
    rule = "Employees in probation";
  } else if (type === "CONFIRMED") {
    rule = "Confirmed employees";
  }

  if (applyMode === "ONCE") return `${rule} · first payroll only`;
  if (applyMode === "FIRST_N_PAYROLLS")
    return `${rule} · first ${component.applyCount ?? 0} payrolls`;
  return `${rule} · every eligible payroll`;
}

function parseLocalDate(value?: string | null) {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function addEligibilityUnit(date: Date, value: number, unit: EligibilityUnit) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (unit === "YEARS") result.setFullYear(result.getFullYear() + value);
  else if (unit === "MONTHS") result.setMonth(result.getMonth() + value);
  else result.setDate(result.getDate() + value);
  return result;
}

function elapsedEligibilityUnits(from: Date, to: Date, unit: EligibilityUnit) {
  if (unit === "DAYS")
    return Math.floor((to.getTime() - from.getTime()) / 86_400_000);

  if (unit === "YEARS") {
    let years = to.getFullYear() - from.getFullYear();
    const anniversary = new Date(
      from.getFullYear() + years,
      from.getMonth(),
      from.getDate(),
    );
    if (anniversary > to) years -= 1;
    return years;
  }

  let months =
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth());
  const anniversary = new Date(
    from.getFullYear(),
    from.getMonth() + months,
    from.getDate(),
  );
  if (anniversary > to) months -= 1;
  return months;
}

function matchesNumericOperator(
  actual: number,
  operator: string,
  from: number,
  to?: number,
) {
  switch (operator) {
    case "GT":
      return actual > from;
    case "GTE":
      return actual >= from;
    case "LT":
      return actual < from;
    case "LTE":
      return actual <= from;
    case "EQ":
      return actual === from;
    case "NEQ":
      return actual !== from;
    case "BETWEEN":
      return to != null && actual >= from && actual <= to;
    default:
      return false;
  }
}

function matchesEligibility(
  form: FormState,
  employee: Employee,
  referenceDate = today(),
) {
  if (form.eligibilityType === "ALL") return true;

  const employment = employee.employment;
  const joining = parseLocalDate(employment?.joiningDate);
  const reference = parseLocalDate(referenceDate);
  if (!employment || !joining || !reference) return false;

  if (form.eligibilityType === "NEW_JOINER") {
    const value = Number(form.eligibilityValue);
    if (!Number.isFinite(value) || value <= 0 || reference < joining)
      return false;
    return (
      reference <= addEligibilityUnit(joining, value, form.eligibilityUnit)
    );
  }

  if (form.eligibilityType === "JOINING_DATE_RANGE") {
    const from = parseLocalDate(form.eligibilityFromDate);
    const to = parseLocalDate(form.eligibilityToDate);
    return !!from && !!to && joining >= from && joining <= to;
  }

  if (form.eligibilityType === "TENURE") {
    if (reference < joining) return false;
    const value = Number(form.eligibilityValue);
    const valueTo = form.eligibilityValueTo
      ? Number(form.eligibilityValueTo)
      : undefined;
    if (!Number.isFinite(value)) return false;
    const actual = elapsedEligibilityUnits(
      joining,
      reference,
      form.eligibilityUnit,
    );
    return matchesNumericOperator(
      actual,
      form.eligibilityOperator,
      value,
      valueTo,
    );
  }

  if (form.eligibilityType === "PROBATION") {
    const confirmation = parseLocalDate(employment.confirmationDate);
    if (confirmation && confirmation <= reference) return false;
    if (employment.probationPeriod == null || employment.probationPeriod <= 0) {
      return !confirmation || confirmation > reference;
    }
    return (
      reference <=
      addEligibilityUnit(joining, employment.probationPeriod, "DAYS")
    );
  }

  if (form.eligibilityType === "CONFIRMED") {
    const confirmation = parseLocalDate(employment.confirmationDate);
    return !!confirmation && confirmation <= reference;
  }

  return true;
}

export function CustomPayrollComponentManager({
  kind,
  embedded = false,
  onSaved,
}: Props) {
  const isAllowance = kind === "ALLOWANCE";
  const noun = isAllowance ? "Allowance" : "Deduction";

  const [components, setComponents] = useState<SalaryComponent[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SalaryComponent | null>(null);
  const [form, setForm] = useState<FormState>(() => blankForm(kind));
  const [employeeSearch, setEmployeeSearch] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, employeePage, departmentRows, designationRows] =
        await Promise.all([
          salaryService.components(),
          employeeService.list({ status: "ACTIVE", page: 0, size: 500 }),
          departmentService.list(),
          designationService.list(),
        ]);

      const componentType = isAllowance ? "EARNING" : "DEDUCTION";
      setComponents(
        rows.filter(
          (component) =>
            component.componentType === componentType &&
            !component.systemManaged,
        ),
      );
      setEmployees(employeePage.content);
      setDepartments(departmentRows.filter((row) => row.status === "ACTIVE"));
      setDesignations(designationRows.filter((row) => row.status === "ACTIVE"));
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return components.filter((component) => {
      if (statusFilter !== "ALL" && component.status !== statusFilter)
        return false;
      if (!q) return true;
      return `${component.name} ${component.code} ${component.description ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [components, search, statusFilter]);

  const departmentFilteredEmployees = useMemo(() => {
    // While HR has chosen Include/Exclude but has not selected a department yet,
    // keep the list visible. Validation will still prevent saving an incomplete rule.
    if (form.departmentMode === "ALL" || form.departmentIds.length === 0) {
      return employees;
    }

    if (form.departmentMode === "INCLUDE") {
      return employees.filter((employee) => {
        const departmentId = employee.employment?.departmentId ?? null;
        return (
          departmentId != null && form.departmentIds.includes(departmentId)
        );
      });
    }

    return employees.filter((employee) => {
      const departmentId = employee.employment?.departmentId ?? null;
      return departmentId == null || !form.departmentIds.includes(departmentId);
    });
  }, [employees, form.departmentIds, form.departmentMode]);

  const filteredDesignations = useMemo(() => {
    if (form.departmentMode === "ALL" || form.departmentIds.length === 0) {
      return designations;
    }

    // Some older designation rows may not have departmentId populated.
    // For those rows, infer the department relation from active employees using
    // that designation so the Designation list never becomes incorrectly empty.
    const designationDepartments = new Map<number, Set<number>>();
    employees.forEach((employee) => {
      const designationId = employee.employment?.designationId ?? null;
      const departmentId = employee.employment?.departmentId ?? null;
      if (designationId == null || departmentId == null) return;

      const set =
        designationDepartments.get(designationId) ?? new Set<number>();
      set.add(departmentId);
      designationDepartments.set(designationId, set);
    });

    const isRelatedToSelectedDepartments = (designation: Designation) => {
      if (designation.departmentId != null) {
        return form.departmentIds.includes(designation.departmentId);
      }

      const inferredDepartments = designationDepartments.get(designation.id);
      return (
        inferredDepartments != null &&
        [...inferredDepartments].some((departmentId) =>
          form.departmentIds.includes(departmentId),
        )
      );
    };

    if (form.departmentMode === "INCLUDE") {
      return designations.filter(isRelatedToSelectedDepartments);
    }

    // Department EXCLUDE: show designations that are still usable by at least one
    // employee outside the excluded departments. Explicit department-linked
    // designations are kept only when their department is not excluded.
    return designations.filter((designation) => {
      if (designation.departmentId != null) {
        return !form.departmentIds.includes(designation.departmentId);
      }

      const inferredDepartments = designationDepartments.get(designation.id);
      if (!inferredDepartments || inferredDepartments.size === 0) {
        return true;
      }

      return [...inferredDepartments].some(
        (departmentId) => !form.departmentIds.includes(departmentId),
      );
    });
  }, [designations, employees, form.departmentIds, form.departmentMode]);

  const employeeCandidates = useMemo(() => {
    // Progressive filtering: after selecting Department, show its employees
    // immediately. Designation narrows the list only after a designation is picked.
    if (form.designationMode === "ALL" || form.designationIds.length === 0) {
      return departmentFilteredEmployees;
    }

    if (form.designationMode === "INCLUDE") {
      return departmentFilteredEmployees.filter((employee) => {
        const designationId = employee.employment?.designationId ?? null;
        return (
          designationId != null && form.designationIds.includes(designationId)
        );
      });
    }

    return departmentFilteredEmployees.filter((employee) => {
      const designationId = employee.employment?.designationId ?? null;
      return (
        designationId == null || !form.designationIds.includes(designationId)
      );
    });
  }, [departmentFilteredEmployees, form.designationIds, form.designationMode]);

  const eligibleEmployees = useMemo(() => {
    // Keep the existing Department -> Designation -> Employee scope logic,
    // then add the new optional eligibility gate on top of it.
    let scoped = employeeCandidates;

    if (form.employeeMode === "INCLUDE" && form.employeeIds.length > 0) {
      scoped = scoped.filter((employee) =>
        form.employeeIds.includes(employee.id),
      );
    } else if (form.employeeMode === "EXCLUDE" && form.employeeIds.length > 0) {
      scoped = scoped.filter(
        (employee) => !form.employeeIds.includes(employee.id),
      );
    }

    return scoped.filter((employee) => matchesEligibility(form, employee));
  }, [employeeCandidates, form]);

  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );
  const departmentById = useMemo(
    () => new Map(departments.map((department) => [department.id, department])),
    [departments],
  );
  const designationById = useMemo(
    () =>
      new Map(designations.map((designation) => [designation.id, designation])),
    [designations],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(blankForm(kind));
    setEmployeeSearch("");
    setError("");
    setFormOpen(true);
  };

  const openEdit = (component: SalaryComponent) => {
    const scopes = component.scopes ?? [];
    const departmentMode = modeFor(scopes, "DEPARTMENT");
    const designationMode = modeFor(scopes, "DESIGNATION");
    const employeeMode = modeFor(scopes, "EMPLOYEE");

    setEditing(component);
    setForm({
      code: component.code,
      name: component.name,
      description: component.description ?? "",
      amountMethod:
        component.defaultPercentage != null ? "PERCENTAGE" : "FIXED",
      fixedAmount:
        component.fixedAmount == null ? "" : String(component.fixedAmount),
      percentage:
        component.defaultPercentage == null
          ? ""
          : String(component.defaultPercentage),
      calculationBase: ([
        "PAYABLE_BASIC",
        "CONTRACT_BASIC",
        "PAYABLE_GROSS",
        "CONTRACT_GROSS",
        "BASIC",
        "GROSS",
      ].includes((component.calculationBase ?? "").toUpperCase())
        ? component.calculationBase.toUpperCase()
        : "PAYABLE_BASIC") as CalculationBase,
      conditionEnabled: component.calculationType === "CONDITIONAL",
      conditionOperator: component.conditionOperator ?? "GT",
      conditionFrom:
        component.conditionFrom == null ? "" : String(component.conditionFrom),
      conditionTo:
        component.conditionTo == null ? "" : String(component.conditionTo),
      eligibilityType: (component.eligibilityType as EligibilityType) ?? "ALL",
      eligibilityOperator: component.eligibilityOperator ?? "LTE",
      eligibilityValue:
        component.eligibilityValue == null
          ? "30"
          : String(component.eligibilityValue),
      eligibilityValueTo:
        component.eligibilityValueTo == null
          ? ""
          : String(component.eligibilityValueTo),
      eligibilityUnit: (component.eligibilityUnit as EligibilityUnit) ?? "DAYS",
      eligibilityFromDate: component.eligibilityFromDate ?? "",
      eligibilityToDate: component.eligibilityToDate ?? "",
      applyMode: (component.applyMode as ApplyMode) ?? "EVERY_PAYROLL",
      applyCount:
        component.applyCount == null ? "" : String(component.applyCount),
      departmentMode,
      departmentIds: idsFor(scopes, "DEPARTMENT", departmentMode),
      designationMode,
      designationIds: idsFor(scopes, "DESIGNATION", designationMode),
      employeeMode,
      employeeIds: idsFor(scopes, "EMPLOYEE", employeeMode),
      scheduleType:
        (component.scheduleType as FormState["scheduleType"]) ?? "RECURRING",
      oneTimeDate: component.oneTimeDate ?? "",
      effectiveFrom: component.effectiveFrom ?? today(),
      effectiveTo: component.effectiveTo ?? "",
      taxable: component.taxable,
      prorateByPaidDays: component.prorateByPaidDays,
      payslipVisible: component.payslipVisible,
      includeInCtc: component.includeInCtc,
      includeInPfWages: component.includeInPfWages,
      includeInEsiWages: component.includeInEsiWages,
      taxTreatment: component.taxTreatment ?? "NORMAL",
      preTax: component.preTax,
      updateCompensation: component.updateCompensation ?? null,
    });
    setEmployeeSearch("");
    setError("");
    setFormOpen(true);
  };

  const patch = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleId = (
    key: "departmentIds" | "designationIds" | "employeeIds",
    id: number,
  ) => {
    setForm((current) => ({
      ...current,
      [key]: current[key].includes(id)
        ? current[key].filter((value) => value !== id)
        : [...current[key], id],
    }));
  };

  const buildScopes = (): Array<Omit<SalaryComponentScope, "id">> => {
    const scopes: Array<Omit<SalaryComponentScope, "id">> = [];

    const add = (
      type: "DEPARTMENT" | "DESIGNATION" | "EMPLOYEE",
      mode: ScopeMode,
      ids: number[],
      label: (id: number) => string,
    ) => {
      if (mode === "ALL") return;
      const include = mode === "INCLUDE";
      ids.forEach((id) => {
        scopes.push({
          scopeType: type,
          scopeValue: String(id),
          include,
          label: label(id),
        });
      });
    };

    add(
      "DEPARTMENT",
      form.departmentMode,
      form.departmentIds,
      (id) => departmentById.get(id)?.departmentName ?? String(id),
    );
    add(
      "DESIGNATION",
      form.designationMode,
      form.designationIds,
      (id) => designationById.get(id)?.designationName ?? String(id),
    );
    add("EMPLOYEE", form.employeeMode, form.employeeIds, (id) => {
      const employee = employeeById.get(id);
      return employee
        ? `${employee.fullName} (${employee.employeeCode})`
        : String(id);
    });

    return scopes;
  };

  const validate = () => {
    if (!form.name.trim() || !form.code.trim()) {
      setError(`${noun} name and code are required.`);
      return false;
    }
    if (
      form.amountMethod === "FIXED" &&
      (!form.fixedAmount || Number(form.fixedAmount) < 0)
    ) {
      setError("Enter a valid fixed amount.");
      return false;
    }
    if (
      form.amountMethod === "PERCENTAGE" &&
      (!form.percentage ||
        Number(form.percentage) <= 0 ||
        Number(form.percentage) > 100)
    ) {
      setError("Percentage must be greater than 0 and not more than 100.");
      return false;
    }
    if (form.conditionEnabled && !form.conditionFrom) {
      setError("Condition amount is required.");
      return false;
    }
    if (
      form.conditionEnabled &&
      form.conditionOperator === "BETWEEN" &&
      !form.conditionTo
    ) {
      setError("Maximum condition amount is required for a range.");
      return false;
    }
    if (form.scheduleType === "ONE_TIME" && !form.oneTimeDate) {
      setError("Payroll date is required for a one-time component.");
      return false;
    }

    if (
      form.eligibilityType === "NEW_JOINER" &&
      (!form.eligibilityValue || Number(form.eligibilityValue) <= 0)
    ) {
      setError("New joiner period must be greater than 0.");
      return false;
    }

    if (form.eligibilityType === "JOINING_DATE_RANGE") {
      if (!form.eligibilityFromDate || !form.eligibilityToDate) {
        setError("Joining Date Range requires From and To dates.");
        return false;
      }
      if (form.eligibilityToDate < form.eligibilityFromDate) {
        setError("Joining Date To cannot be before From.");
        return false;
      }
    }

    if (form.eligibilityType === "TENURE") {
      if (form.eligibilityValue === "" || Number(form.eligibilityValue) < 0) {
        setError("Enter a valid tenure value.");
        return false;
      }
      if (
        form.eligibilityOperator === "BETWEEN" &&
        (form.eligibilityValueTo === "" ||
          Number(form.eligibilityValueTo) < Number(form.eligibilityValue))
      ) {
        setError("Enter a valid maximum tenure value.");
        return false;
      }
    }

    if (
      form.applyMode === "FIRST_N_PAYROLLS" &&
      (!form.applyCount || Number(form.applyCount) <= 0)
    ) {
      setError("First N Payrolls requires a payroll count greater than 0.");
      return false;
    }

    const selectedModeMissing = [
      [form.departmentMode, form.departmentIds.length, "department"],
      [form.designationMode, form.designationIds.length, "designation"],
      [form.employeeMode, form.employeeIds.length, "employee"],
    ].find(([mode, count]) => mode !== "ALL" && count === 0);

    if (selectedModeMissing) {
      setError(
        `Select at least one ${selectedModeMissing[2]} for the chosen include/exclude mode.`,
      );
      return false;
    }

    return true;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const hasIncludeScope =
        form.departmentMode === "INCLUDE" ||
        form.designationMode === "INCLUDE" ||
        form.employeeMode === "INCLUDE";

      const payload: SalaryComponentPayload = {
        code: form.code.trim().toUpperCase().replace(/\s+/g, "_"),
        name: form.name.trim(),
        description: form.description.trim() || null,
        componentType: isAllowance ? "EARNING" : "DEDUCTION",

        taxable: isAllowance ? form.taxable : false,
        preTax: form.preTax,
        updateCompensation: form.updateCompensation,

        calculationType: form.conditionEnabled
          ? "CONDITIONAL"
          : form.amountMethod,
        calculationBase:
          form.amountMethod === "FIXED" && !form.conditionEnabled
            ? "FIXED"
            : form.calculationBase,
        percentageBased: form.amountMethod === "PERCENTAGE",
        defaultPercentage:
          form.amountMethod === "PERCENTAGE" ? Number(form.percentage) : null,
        fixedAmount:
          form.amountMethod === "FIXED" ? Number(form.fixedAmount) : null,

        conditionOperator: form.conditionEnabled
          ? form.conditionOperator
          : null,
        conditionFrom:
          form.conditionEnabled && form.conditionFrom
            ? Number(form.conditionFrom)
            : null,
        conditionTo:
          form.conditionEnabled &&
          form.conditionOperator === "BETWEEN" &&
          form.conditionTo
            ? Number(form.conditionTo)
            : null,

        scheduleType: form.scheduleType,
        oneTimeDate: form.scheduleType === "ONE_TIME" ? form.oneTimeDate : null,
        effectiveFrom: form.effectiveFrom || null,
        effectiveTo: form.effectiveTo || null,

        eligibilityType: form.eligibilityType,
        eligibilityOperator:
          form.eligibilityType === "TENURE" ? form.eligibilityOperator : null,
        eligibilityValue:
          form.eligibilityType === "NEW_JOINER" ||
          form.eligibilityType === "TENURE"
            ? Number(form.eligibilityValue)
            : null,
        eligibilityValueTo:
          form.eligibilityType === "TENURE" &&
          form.eligibilityOperator === "BETWEEN"
            ? Number(form.eligibilityValueTo)
            : null,
        eligibilityUnit:
          form.eligibilityType === "NEW_JOINER" ||
          form.eligibilityType === "TENURE"
            ? form.eligibilityUnit
            : null,
        eligibilityFromDate:
          form.eligibilityType === "JOINING_DATE_RANGE"
            ? form.eligibilityFromDate
            : null,
        eligibilityToDate:
          form.eligibilityType === "JOINING_DATE_RANGE"
            ? form.eligibilityToDate
            : null,
        applyMode: form.applyMode,
        applyCount:
          form.applyMode === "FIRST_N_PAYROLLS"
            ? Number(form.applyCount)
            : null,

        applyToAllEmployees: !hasIncludeScope,
        prorateByPaidDays: form.prorateByPaidDays,
        payslipVisible: form.payslipVisible,
        includeInCtc: isAllowance ? form.includeInCtc : false,

        // Keep statutory inputs outside this custom form.
        includeInPfWages: form.includeInPfWages,
        includeInEsiWages: form.includeInEsiWages,
        taxTreatment: form.taxTreatment,

        scopes: buildScopes(),
      };

      const savedComponent = editing
        ? await salaryService.updateComponent(editing.id, payload)
        : await salaryService.createComponent(payload);
      await onSaved?.(savedComponent);

      setFormOpen(false);
      setNotice(`${noun} saved successfully.`);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (component: SalaryComponent) => {
    try {
      await salaryService.changeComponentStatus(
        component.id,
        component.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      );
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const remove = async (component: SalaryComponent) => {
    if (
      !window.confirm(
        `Delete ${component.name}? Existing payroll history stays protected.`,
      )
    )
      return;
    try {
      await salaryService.removeComponent(component.id);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const conditionPreview = () => {
    if (!form.conditionEnabled)
      return "No salary condition. Scope and schedule decide applicability.";
    const base = calculationBaseLabel(form.calculationBase);
    if (form.conditionOperator === "BETWEEN") {
      return `Apply when ${base} is between ${money(Number(form.conditionFrom || 0))} and ${money(Number(form.conditionTo || 0))}.`;
    }
    return `Apply when ${base} ${operatorText(form.conditionOperator)} ${money(Number(form.conditionFrom || 0))}.`;
  };

  const searchedEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employeeCandidates;

    return employeeCandidates.filter((employee) =>
      `${employee.employeeCode} ${employee.fullName} ${employee.employment?.departmentName ?? ""} ${employee.employment?.designationName ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [employeeCandidates, employeeSearch]);

  useEffect(() => {
    const allowedDesignationIds = new Set(
      filteredDesignations.map((item) => item.id),
    );

    setForm((current) => {
      const nextDesignationIds = current.designationIds.filter((id) =>
        allowedDesignationIds.has(id),
      );

      if (nextDesignationIds.length === current.designationIds.length) {
        return current;
      }

      return {
        ...current,
        designationIds: nextDesignationIds,
      };
    });
  }, [filteredDesignations]);

  useEffect(() => {
    const allowedEmployeeIds = new Set(
      employeeCandidates.map((employee) => employee.id),
    );

    setForm((current) => {
      const nextEmployeeIds = current.employeeIds.filter((id) =>
        allowedEmployeeIds.has(id),
      );

      if (nextEmployeeIds.length === current.employeeIds.length) {
        return current;
      }

      return {
        ...current,
        employeeIds: nextEmployeeIds,
      };
    });
  }, [employeeCandidates]);

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title={isAllowance ? "Allowances" : "Custom Deductions"}
          description={
            isAllowance
              ? "Create reusable allowance rules by amount, salary condition, department, designation and employee scope."
              : "Create company deductions only. PF, EPS, ESI, PT, TDS and cess remain statutory-managed."
          }
          actions={
            <button type="button" className="btn-primary" onClick={openCreate}>
              <Plus size={16} /> Create {noun}
            </button>
          }
        />
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border border-violet-200 bg-violet-50/60 p-5 dark:border-violet-900/40 dark:bg-violet-950/20">
          <div>
            <h2 className="text-lg font-black">
              {isAllowance ? "Allowance Rules" : "Custom Deduction Rules"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Fixed/percentage rules with conditions and include/exclude scope.
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus size={16} /> Create {noun}
          </button>
        </div>
      )}

      <ErrorAlert message={error} />
      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-5 dark:border-slate-800">
          <div className="relative min-w-[260px] flex-1">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="input pl-10"
              placeholder={`Search ${noun.toLowerCase()}s...`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <select
            className="select w-auto"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        {loading ? (
          <LoadingBlock />
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No custom {noun.toLowerCase()}s found.
          </div>
        ) : (
          <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((component) => (
              <article
                key={component.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-200">
                      <BadgeIndianRupee size={20} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-black">{component.name}</h3>
                      <p className="text-xs text-slate-500">{component.code}</p>
                    </div>
                  </div>
                  <span
                    className={
                      component.status === "ACTIVE"
                        ? "status-badge status-active"
                        : "status-badge"
                    }
                  >
                    {component.status}
                  </span>
                </div>

                <div className="mt-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <p className="text-[11px] font-black uppercase tracking-wide text-slate-400">
                    Rule
                  </p>
                  <p className="mt-1 text-sm font-black">
                    {amountSummary(component)}
                  </p>
                </div>

                <div className="mt-4 space-y-2 text-sm">
                  <InfoLine
                    label="Applies to"
                    value={scopeSummary(component)}
                  />
                  <InfoLine
                    label="Eligibility"
                    value={eligibilitySummary(component)}
                  />
                  <InfoLine label="Schedule" value={component.scheduleType} />
                  <InfoLine
                    label="Effective"
                    value={`${component.effectiveFrom ? shortDate(component.effectiveFrom) : "—"}${component.effectiveTo ? ` to ${shortDate(component.effectiveTo)}` : " onward"}`}
                  />
                </div>

                <div className="mt-4 flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    className="icon-button"
                    title="Edit"
                    onClick={() => openEdit(component)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    title={
                      component.status === "ACTIVE" ? "Deactivate" : "Activate"
                    }
                    onClick={() => void changeStatus(component)}
                  >
                    {component.status === "ACTIVE" ? (
                      <PowerOff size={16} />
                    ) : (
                      <Power size={16} />
                    )}
                  </button>
                  <button
                    type="button"
                    className="icon-button text-rose-600"
                    title="Delete"
                    onClick={() => void remove(component)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {formOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
          <div className="flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-black">
                  {editing ? `Edit ${noun}` : `Create ${noun}`}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Amount → Condition → Employee Eligibility → Applicability →
                  Schedule → Payroll behaviour
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setFormOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-6">
              <ErrorAlert message={error} />

              <Section
                number="1"
                title="Basic Information"
                description={`Name and identify this ${noun.toLowerCase()}.`}
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label={`${noun} Name *`}>
                    <input
                      className="input"
                      value={form.name}
                      onChange={(e) => patch("name", e.target.value)}
                      placeholder={
                        isAllowance ? "House Rent Allowance" : "Meal Recovery"
                      }
                    />
                  </Field>
                  <Field label="Code *">
                    <input
                      className="input uppercase"
                      value={form.code}
                      onChange={(e) =>
                        patch(
                          "code",
                          e.target.value.toUpperCase().replace(/\s+/g, "_"),
                        )
                      }
                      placeholder={isAllowance ? "HRA_CUSTOM" : "MEAL_RECOVERY"}
                    />
                  </Field>
                  <div className="md:col-span-2">
                    <Field label="Description">
                      <textarea
                        className="input min-h-20"
                        value={form.description}
                        onChange={(e) => patch("description", e.target.value)}
                        placeholder="Optional HR note"
                      />
                    </Field>
                  </div>
                </div>
              </Section>

              <Section
                number="2"
                title={`${noun} Amount`}
                description="Choose fixed amount or percentage like the reference form."
                icon={<Calculator size={18} />}
              >
                <div className="grid gap-4 lg:grid-cols-2">
                  <ChoiceCard
                    selected={form.amountMethod === "FIXED"}
                    title="Fixed Amount"
                    description="Same rupee amount for every eligible employee."
                    onClick={() => patch("amountMethod", "FIXED")}
                  />
                  <ChoiceCard
                    selected={form.amountMethod === "PERCENTAGE"}
                    title="Percentage"
                    description="Calculate from payable/contract Basic or Gross salary."
                    onClick={() => patch("amountMethod", "PERCENTAGE")}
                  />
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {form.amountMethod === "FIXED" ? (
                    <Field label="Amount (₹) *">
                      <input
                        className="input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.fixedAmount}
                        onChange={(e) => patch("fixedAmount", e.target.value)}
                        placeholder="5000"
                      />
                    </Field>
                  ) : (
                    <>
                      <Field label="Percentage (%) *">
                        <input
                          className="input"
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={form.percentage}
                          onChange={(e) => patch("percentage", e.target.value)}
                          placeholder="10"
                        />
                      </Field>
                      <Field label="Based On *">
                        <select
                          className="select"
                          value={form.calculationBase}
                          onChange={(e) =>
                            patch(
                              "calculationBase",
                              e.target.value as FormState["calculationBase"],
                            )
                          }
                        >
                          <option value="PAYABLE_BASIC">
                            Payable Basic Salary (after LOP/proration)
                          </option>
                          <option value="CONTRACT_BASIC">
                            Contract Basic Salary (before LOP)
                          </option>
                          <option value="PAYABLE_GROSS">
                            Payable Gross Salary
                          </option>
                          <option value="CONTRACT_GROSS">
                            Contract Gross Salary
                          </option>
                          <option value="BASIC">Basic Salary (legacy)</option>
                          <option value="GROSS">Gross Salary (legacy)</option>
                        </select>
                      </Field>
                    </>
                  )}
                </div>
              </Section>

              <Section
                number="3"
                title="Condition"
                description={`Optionally apply this ${noun.toLowerCase()} only when salary matches a condition.`}
              >
                <ToggleRow
                  label="Apply Condition"
                  description="Turn on when this rule depends on payable/contract Basic or Gross salary."
                  checked={form.conditionEnabled}
                  onChange={(checked) => patch("conditionEnabled", checked)}
                />

                {form.conditionEnabled && (
                  <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <Field label="Based On *">
                      <select
                        className="select"
                        value={form.calculationBase}
                        onChange={(e) =>
                          patch(
                            "calculationBase",
                            e.target.value as FormState["calculationBase"],
                          )
                        }
                      >
                        <option value="PAYABLE_BASIC">
                          Payable Basic Salary (after LOP/proration)
                        </option>
                        <option value="CONTRACT_BASIC">
                          Contract Basic Salary (before LOP)
                        </option>
                        <option value="PAYABLE_GROSS">
                          Payable Gross Salary
                        </option>
                        <option value="CONTRACT_GROSS">
                          Contract Gross Salary
                        </option>
                        <option value="BASIC">Basic Salary (legacy)</option>
                        <option value="GROSS">Gross Salary (legacy)</option>
                      </select>
                    </Field>
                    <Field label="Operator *">
                      <select
                        className="select"
                        value={form.conditionOperator}
                        onChange={(e) =>
                          patch("conditionOperator", e.target.value)
                        }
                      >
                        {operators.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label={
                        form.conditionOperator === "BETWEEN"
                          ? "Minimum Amount (₹) *"
                          : "Condition Amount (₹) *"
                      }
                    >
                      <input
                        className="input"
                        type="number"
                        step="0.01"
                        value={form.conditionFrom}
                        onChange={(e) => patch("conditionFrom", e.target.value)}
                      />
                    </Field>
                    {form.conditionOperator === "BETWEEN" && (
                      <Field label="Maximum Amount (₹) *">
                        <input
                          className="input"
                          type="number"
                          step="0.01"
                          value={form.conditionTo}
                          onChange={(e) => patch("conditionTo", e.target.value)}
                        />
                      </Field>
                    )}
                  </div>
                )}

                <div className="mt-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-800 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-violet-200">
                  {conditionPreview()}
                </div>
              </Section>

              <Section
                number="4"
                title="Employee Eligibility"
                description="Optional new-joiner, joining-date, tenure, probation or confirmation logic. All Employees keeps the old behaviour unchanged."
              >
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Field label="Apply For">
                    <select
                      className="select"
                      value={form.eligibilityType}
                      onChange={(e) =>
                        patch(
                          "eligibilityType",
                          e.target.value as EligibilityType,
                        )
                      }
                    >
                      <option value="ALL">All Employees</option>
                      <option value="NEW_JOINER">New Joiners</option>
                      <option value="JOINING_DATE_RANGE">
                        Employees by Joining Date
                      </option>
                      <option value="TENURE">Employees by Tenure</option>
                      <option value="PROBATION">Employees in Probation</option>
                      <option value="CONFIRMED">Confirmed Employees</option>
                    </select>
                  </Field>

                  {form.eligibilityType === "NEW_JOINER" && (
                    <>
                      <Field label="Joined Within">
                        <input
                          className="input"
                          type="number"
                          min="1"
                          value={form.eligibilityValue}
                          onChange={(e) =>
                            patch("eligibilityValue", e.target.value)
                          }
                        />
                      </Field>
                      <Field label="Period">
                        <select
                          className="select"
                          value={form.eligibilityUnit}
                          onChange={(e) =>
                            patch(
                              "eligibilityUnit",
                              e.target.value as EligibilityUnit,
                            )
                          }
                        >
                          <option value="DAYS">Days</option>
                          <option value="MONTHS">Months</option>
                          <option value="YEARS">Years</option>
                        </select>
                      </Field>
                    </>
                  )}

                  {form.eligibilityType === "JOINING_DATE_RANGE" && (
                    <>
                      <Field label="Joining Date From">
                        <input
                          className="input"
                          type="date"
                          value={form.eligibilityFromDate}
                          onChange={(e) =>
                            patch("eligibilityFromDate", e.target.value)
                          }
                        />
                      </Field>
                      <Field label="Joining Date To">
                        <input
                          className="input"
                          type="date"
                          value={form.eligibilityToDate}
                          onChange={(e) =>
                            patch("eligibilityToDate", e.target.value)
                          }
                        />
                      </Field>
                    </>
                  )}

                  {form.eligibilityType === "TENURE" && (
                    <>
                      <Field label="Tenure Operator">
                        <select
                          className="select"
                          value={form.eligibilityOperator}
                          onChange={(e) =>
                            patch("eligibilityOperator", e.target.value)
                          }
                        >
                          {operators.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        label={
                          form.eligibilityOperator === "BETWEEN"
                            ? "Minimum Tenure"
                            : "Tenure Value"
                        }
                      >
                        <input
                          className="input"
                          type="number"
                          min="0"
                          value={form.eligibilityValue}
                          onChange={(e) =>
                            patch("eligibilityValue", e.target.value)
                          }
                        />
                      </Field>
                      {form.eligibilityOperator === "BETWEEN" && (
                        <Field label="Maximum Tenure">
                          <input
                            className="input"
                            type="number"
                            min="0"
                            value={form.eligibilityValueTo}
                            onChange={(e) =>
                              patch("eligibilityValueTo", e.target.value)
                            }
                          />
                        </Field>
                      )}
                      <Field label="Tenure Unit">
                        <select
                          className="select"
                          value={form.eligibilityUnit}
                          onChange={(e) =>
                            patch(
                              "eligibilityUnit",
                              e.target.value as EligibilityUnit,
                            )
                          }
                        >
                          <option value="DAYS">Days</option>
                          <option value="MONTHS">Months</option>
                          <option value="YEARS">Years</option>
                        </select>
                      </Field>
                    </>
                  )}
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <Field label="Apply Mode">
                    <select
                      className="select"
                      value={form.applyMode}
                      onChange={(e) =>
                        patch("applyMode", e.target.value as ApplyMode)
                      }
                    >
                      <option value="EVERY_PAYROLL">
                        Every Payroll During Eligibility
                      </option>
                      <option value="ONCE">First Payroll Only</option>
                      <option value="FIRST_N_PAYROLLS">First N Payrolls</option>
                    </select>
                  </Field>
                  {form.applyMode === "FIRST_N_PAYROLLS" && (
                    <Field label="Number of Payrolls">
                      <input
                        className="input"
                        type="number"
                        min="1"
                        value={form.applyCount}
                        onChange={(e) => patch("applyCount", e.target.value)}
                        placeholder="3"
                      />
                    </Field>
                  )}
                </div>

                <div className="mt-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-800 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-violet-200">
                  {form.eligibilityType === "ALL" &&
                    "All employees continue through your existing scope logic."}
                  {form.eligibilityType === "NEW_JOINER" &&
                    `Employee must be within the first ${form.eligibilityValue || 0} ${form.eligibilityUnit.toLowerCase()} from joining.`}
                  {form.eligibilityType === "JOINING_DATE_RANGE" &&
                    `Employee joining date must be from ${form.eligibilityFromDate || "—"} to ${form.eligibilityToDate || "—"}.`}
                  {form.eligibilityType === "TENURE" &&
                    `Employee tenure must be ${operatorText(form.eligibilityOperator)} ${form.eligibilityValue || 0}${form.eligibilityOperator === "BETWEEN" ? ` to ${form.eligibilityValueTo || 0}` : ""} ${form.eligibilityUnit.toLowerCase()}.`}
                  {form.eligibilityType === "PROBATION" &&
                    "Employee must currently be inside the configured probation period and not confirmed yet."}
                  {form.eligibilityType === "CONFIRMED" &&
                    "Employee must have a confirmation date on or before payroll date."}
                  <span className="mt-1 block text-xs font-medium opacity-80">
                    {form.applyMode === "ONCE" &&
                      "Payroll occurrence: first actual payroll after joining only."}
                    {form.applyMode === "FIRST_N_PAYROLLS" &&
                      `Payroll occurrence: first ${form.applyCount || 0} actual payrolls after joining.`}
                    {form.applyMode === "EVERY_PAYROLL" &&
                      "Payroll occurrence: every payroll while the employee remains eligible."}
                  </span>
                </div>
              </Section>

              <Section
                number="5"
                title="Applicability"
                description="Use All / Include / Exclude independently for department, designation and employee. Exclusion always wins."
                icon={<Users size={18} />}
              >
                <div className="grid gap-5 xl:grid-cols-3">
                  <ScopeSelector
                    title="Department"
                    mode={form.departmentMode}
                    onMode={(mode) => patch("departmentMode", mode)}
                    selectedIds={form.departmentIds}
                    onToggle={(id) => toggleId("departmentIds", id)}
                    items={departments.map((item) => ({
                      id: item.id,
                      label: item.departmentName,
                      sublabel: item.departmentCode,
                    }))}
                  />
                  <div>
                    <ScopeSelector
                      title="Designation"
                      mode={form.designationMode}
                      onMode={(mode) => patch("designationMode", mode)}
                      selectedIds={form.designationIds}
                      onToggle={(id) => toggleId("designationIds", id)}
                      items={filteredDesignations.map((item) => ({
                        id: item.id,
                        label: item.designationName,
                        sublabel: item.departmentName ?? item.designationCode,
                      }))}
                    />
                    <p className="mt-2 px-1 text-xs font-semibold text-slate-500">
                      {form.departmentMode === "ALL" ||
                      form.departmentIds.length === 0
                        ? `${filteredDesignations.length} active designation${filteredDesignations.length === 1 ? "" : "s"} available.`
                        : `${filteredDesignations.length} designation${filteredDesignations.length === 1 ? "" : "s"} related to the selected department scope.`}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="font-black">Employee</h4>
                      <select
                        className="select w-auto text-sm"
                        value={form.employeeMode}
                        onChange={(e) =>
                          patch("employeeMode", e.target.value as ScopeMode)
                        }
                      >
                        {scopeModes.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {form.employeeMode !== "ALL" && (
                      <>
                        <div className="relative mt-3">
                          <Search
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            className="input pl-9"
                            placeholder="Search employee..."
                            value={employeeSearch}
                            onChange={(e) => setEmployeeSearch(e.target.value)}
                          />
                        </div>
                        <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500 dark:bg-slate-900">
                          Showing {employeeCandidates.length} employee
                          {employeeCandidates.length === 1 ? "" : "s"} from the
                          selected department/designation scope.
                        </div>
                        <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                          {searchedEmployees.map((employee) => (
                            <label
                              key={employee.id}
                              className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
                            >
                              <input
                                type="checkbox"
                                className="mt-1"
                                checked={form.employeeIds.includes(employee.id)}
                                onChange={() =>
                                  toggleId("employeeIds", employee.id)
                                }
                              />
                              <span className="min-w-0">
                                <strong className="block truncate">
                                  {employee.fullName}
                                </strong>
                                <span className="block truncate text-xs text-slate-500">
                                  {employee.employeeCode} ·{" "}
                                  {employee.employment?.departmentName ??
                                    "No department"}
                                </span>
                              </span>
                            </label>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-900/50 dark:bg-violet-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-black uppercase tracking-wide text-violet-600 dark:text-violet-300">
                        Live Employee Preview
                      </p>
                      <p className="mt-1 text-xl font-black">
                        {eligibleEmployees.length} eligible
                      </p>
                      <p className="text-xs text-slate-500">
                        Updates automatically from Department → Designation →
                        Employee selection.
                      </p>
                    </div>
                    <div className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-600 shadow-sm dark:bg-slate-950 dark:text-slate-300">
                      {form.departmentIds.length} dept ·{" "}
                      {form.designationIds.length} designation ·{" "}
                      {form.employeeIds.length} employee selected
                    </div>
                  </div>

                  {eligibleEmployees.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white/70 p-5 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950/50">
                      No active employees match the current Department /
                      Designation / Employee filters.
                    </div>
                  ) : (
                    <>
                      <div className="mt-4 grid max-h-64 gap-2 overflow-y-auto md:grid-cols-2 xl:grid-cols-3">
                        {eligibleEmployees.slice(0, 60).map((employee) => (
                          <div
                            key={employee.id}
                            className="flex items-start gap-2 rounded-xl bg-white p-3 text-sm shadow-sm dark:bg-slate-950"
                          >
                            <Check
                              size={15}
                              className="mt-0.5 shrink-0 text-emerald-600"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-bold">
                                {employee.fullName}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {employee.employeeCode} ·{" "}
                                {employee.employment?.departmentName ?? "—"} ·{" "}
                                {employee.employment?.designationName ?? "—"}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                      {eligibleEmployees.length > 60 && (
                        <p className="mt-3 text-xs font-semibold text-slate-500">
                          Showing first 60 of {eligibleEmployees.length}{" "}
                          eligible employees.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </Section>

              <Section
                number="6"
                title="Schedule"
                description="Choose recurring, one-time or variable and effective dates."
              >
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Field label="Frequency *">
                    <select
                      className="select"
                      value={form.scheduleType}
                      onChange={(e) =>
                        patch(
                          "scheduleType",
                          e.target.value as FormState["scheduleType"],
                        )
                      }
                    >
                      <option value="RECURRING">Recurring</option>
                      <option value="ONE_TIME">One Time</option>
                      <option value="VARIABLE">Variable</option>
                    </select>
                  </Field>
                  {form.scheduleType === "ONE_TIME" && (
                    <Field label="Payroll Date *">
                      <input
                        className="input"
                        type="date"
                        value={form.oneTimeDate}
                        onChange={(e) => patch("oneTimeDate", e.target.value)}
                      />
                    </Field>
                  )}
                  <Field label="Effective From *">
                    <input
                      className="input"
                      type="date"
                      value={form.effectiveFrom}
                      onChange={(e) => patch("effectiveFrom", e.target.value)}
                    />
                  </Field>
                  <Field label="Effective To">
                    <input
                      className="input"
                      type="date"
                      value={form.effectiveTo}
                      onChange={(e) => patch("effectiveTo", e.target.value)}
                    />
                  </Field>
                </div>
              </Section>

              <Section
                number="7"
                title="Payroll Behaviour"
                description="Custom component settings only. Statutory PF/ESI/PT/TDS/Cess controls are intentionally not shown here."
              >
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {isAllowance && (
                    <ToggleRow
                      label="Taxable"
                      description="Treat this custom earning as taxable salary."
                      checked={form.taxable}
                      onChange={(checked) => patch("taxable", checked)}
                    />
                  )}
                  <ToggleRow
                    label="Prorate on LOP"
                    description="Reduce the component when paid days are lower."
                    checked={form.prorateByPaidDays}
                    onChange={(checked) => patch("prorateByPaidDays", checked)}
                  />
                  <ToggleRow
                    label="Show on Payslip"
                    description="Display this custom component on the payslip."
                    checked={form.payslipVisible}
                    onChange={(checked) => patch("payslipVisible", checked)}
                  />
                  {isAllowance && (
                    <ToggleRow
                      label="Include in CTC"
                      description="Include this allowance in company CTC."
                      checked={form.includeInCtc}
                      onChange={(checked) => patch("includeInCtc", checked)}
                    />
                  )}
                </div>

                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
                  <strong>Statutory isolation:</strong> PF, EPS, ESI,
                  Professional Tax/state tax, TDS and cess remain in your
                  existing statutory/tax modules. This custom form does not
                  provide controls to edit them.
                </div>
              </Section>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                className="btn-secondary"
                disabled={saving}
                onClick={() => setFormOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={saving}
                onClick={() => void save()}
              >
                {saving ? "Saving..." : `Save ${noun}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({
  number,
  title,
  description,
  icon,
  children,
}: {
  number: string;
  title: string;
  description: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-slate-200 p-5 dark:border-slate-800">
      <div className="mb-5 flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-100 font-black text-violet-700 dark:bg-violet-950/40 dark:text-violet-200">
          {icon ?? number}
        </div>
        <div>
          <p className="text-xs font-black uppercase tracking-[0.12em] text-violet-600">
            Section {number}
          </p>
          <h3 className="text-base font-black">{title}</h3>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function ChoiceCard({
  selected,
  title,
  description,
  onClick,
}: {
  selected: boolean;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition ${
        selected
          ? "border-violet-500 bg-violet-50 ring-2 ring-violet-100 dark:bg-violet-950/20"
          : "border-slate-200 hover:border-violet-300 dark:border-slate-800"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`grid h-5 w-5 place-items-center rounded-full border ${selected ? "border-violet-600 bg-violet-600" : "border-slate-300"}`}
        >
          {selected && <span className="h-2 w-2 rounded-full bg-white" />}
        </span>
        <div>
          <p className="font-black">{title}</p>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
      </div>
    </button>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-20 cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
      <span>
        <strong className="block text-sm">{label}</strong>
        <span className="mt-1 block text-xs text-slate-500">{description}</span>
      </span>
      <input
        type="checkbox"
        className="h-5 w-5 accent-violet-600"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

type ScopeItem = { id: number; label: string; sublabel?: string | null };

function ScopeSelector({
  title,
  mode,
  onMode,
  selectedIds,
  onToggle,
  items,
}: {
  title: string;
  mode: ScopeMode;
  onMode: (mode: ScopeMode) => void;
  selectedIds: number[];
  onToggle: (id: number) => void;
  items: ScopeItem[];
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(true);
  const visible = items.filter((item) =>
    `${item.label} ${item.sublabel ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-black">{title}</h4>
        <select
          className="select w-auto text-sm"
          value={mode}
          onChange={(e) => onMode(e.target.value as ScopeMode)}
        >
          {scopeModes.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {mode !== "ALL" && (
        <>
          <button
            type="button"
            className="mt-3 flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-left text-xs font-bold dark:bg-slate-900"
            onClick={() => setOpen((value) => !value)}
          >
            {selectedIds.length} selected
            <ChevronDown size={14} className={open ? "rotate-180" : ""} />
          </button>

          {open && (
            <div className="mt-3">
              <input
                className="input"
                placeholder={`Search ${title.toLowerCase()}...`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="mt-2 max-h-52 space-y-2 overflow-y-auto pr-1">
                {visible.map((item) => (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => onToggle(item.id)}
                    />
                    <span className="min-w-0">
                      <strong className="block truncate">{item.label}</strong>
                      {item.sublabel && (
                        <span className="block truncate text-xs text-slate-500">
                          {item.sublabel}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span className="max-w-[68%] text-right text-xs font-bold">{value}</span>
    </div>
  );
}
