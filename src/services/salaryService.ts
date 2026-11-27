import api from "./api";

import type {
  SalaryComponent,
  SalaryComponentScope,
  SalaryStructure,
} from "../types";

export interface SalaryComponentPayload {
  code: string;
  name: string;
  description?: string | null;

  componentType: "EARNING" | "DEDUCTION" | "EMPLOYER_CONTRIBUTION" | string;

  taxable: boolean;

  preTax?: boolean;

  updateCompensation?: string | null;

  percentageBased?: boolean;

  defaultPercentage?: number | null;

  employeeRate?: number | null;

  employerRate?: number | null;

  calculationType?: string;

  calculationBase?: string;

  fixedAmount?: number | null;

  conditionOperator?: string | null;

  conditionFrom?: number | null;

  conditionTo?: number | null;

  hasMaxLimit?: boolean;

  maxAmount?: number | null;

  complexCalculation?: boolean;

  formulaExpression?: string | null;

  scheduleType?: string;

  oneTimeDate?: string | null;

  effectiveFrom?: string | null;

  effectiveTo?: string | null;

  // ============================================================
  // OPTIONAL EMPLOYEE ELIGIBILITY
  // ============================================================

  eligibilityType?:
    | "ALL"
    | "NEW_JOINER"
    | "JOINING_DATE_RANGE"
    | "TENURE"
    | "PROBATION"
    | "CONFIRMED"
    | string;

  eligibilityOperator?: string | null;

  eligibilityValue?: number | null;

  eligibilityValueTo?: number | null;

  eligibilityUnit?: "DAYS" | "MONTHS" | "YEARS" | string | null;

  eligibilityFromDate?: string | null;

  eligibilityToDate?: string | null;

  applyMode?: "EVERY_PAYROLL" | "ONCE" | "FIRST_N_PAYROLLS" | string;

  applyCount?: number | null;

  // ============================================================
  // EXISTING APPLICABILITY
  // ============================================================

  applyToAllEmployees?: boolean;

  prorateByPaidDays?: boolean;

  taxTreatment?: string;

  includeInPfWages?: boolean;

  includeInEsiWages?: boolean;

  includeInCtc?: boolean;

  payslipVisible?: boolean;

  scopes?: Array<Omit<SalaryComponentScope, "id">>;
}

export interface SalaryStructurePayload {
  effectiveFrom: string;

  effectiveTo?: string | null;

  currency: string;

  payFrequency: string;

  basicSalary: number;

  items: Array<{
    componentId: number;
    amount: number;
    percentage?: number | null;
  }>;
}

/**
 * Normalize custom allowance/deduction component payload.
 *
 * Existing components remain compatible:
 *
 * eligibilityType = ALL
 * applyMode = EVERY_PAYROLL
 */
const normalize = (payload: SalaryComponentPayload) => {
  const calculationType =
    payload.calculationType ??
    (payload.percentageBased ? "PERCENTAGE" : "FIXED");

  const percentageBased =
    calculationType === "PERCENTAGE" ||
    (calculationType === "CONDITIONAL" && payload.defaultPercentage != null);

  return {
    ...payload,

    // ----------------------------------------------------------
    // EXISTING SETTINGS
    // ----------------------------------------------------------

    preTax: payload.preTax ?? false,

    updateCompensation: payload.updateCompensation ?? null,

    percentageBased,

    employeeRate: payload.employeeRate ?? null,

    employerRate: payload.employerRate ?? null,

    hasMaxLimit: payload.hasMaxLimit ?? false,

    maxAmount: payload.hasMaxLimit ? (payload.maxAmount ?? null) : null,

    complexCalculation: payload.complexCalculation ?? false,

    calculationType,

    calculationBase:
      payload.calculationBase ??
      (["PERCENTAGE", "CONDITIONAL"].includes(calculationType)
        ? "BASIC"
        : "FIXED"),

    scheduleType: payload.scheduleType ?? "RECURRING",

    // ----------------------------------------------------------
    // NEW OPTIONAL EMPLOYEE ELIGIBILITY
    // ----------------------------------------------------------

    eligibilityType: payload.eligibilityType ?? "ALL",

    eligibilityOperator: payload.eligibilityOperator ?? null,

    eligibilityValue: payload.eligibilityValue ?? null,

    eligibilityValueTo: payload.eligibilityValueTo ?? null,

    eligibilityUnit: payload.eligibilityUnit ?? null,

    eligibilityFromDate: payload.eligibilityFromDate ?? null,

    eligibilityToDate: payload.eligibilityToDate ?? null,

    applyMode: payload.applyMode ?? "EVERY_PAYROLL",

    applyCount: payload.applyCount ?? null,

    // ----------------------------------------------------------
    // EXISTING EMPLOYEE SCOPE
    // ----------------------------------------------------------

    applyToAllEmployees: payload.applyToAllEmployees ?? true,

    prorateByPaidDays: payload.prorateByPaidDays ?? true,

    // ----------------------------------------------------------
    // EXISTING PAYROLL SETTINGS
    // ----------------------------------------------------------

    taxTreatment:
      payload.taxTreatment ??
      (payload.code.toUpperCase() === "HRA" ? "HRA" : "NORMAL"),

    includeInPfWages: payload.includeInPfWages ?? false,

    includeInEsiWages: payload.includeInEsiWages ?? true,

    includeInCtc: payload.includeInCtc ?? true,

    payslipVisible: payload.payslipVisible ?? true,

    scopes: payload.scopes ?? [],
  };
};

export const salaryService = {
  // ============================================================
  // SALARY COMPONENTS
  // ============================================================

  async components() {
    const { data } = await api.get<SalaryComponent[]>("/salary/components");

    return data;
  },

  async createComponent(payload: SalaryComponentPayload) {
    const { data } = await api.post<SalaryComponent>(
      "/salary/components",
      normalize(payload),
    );

    return data;
  },

  async updateComponent(id: number, payload: SalaryComponentPayload) {
    const { data } = await api.put<SalaryComponent>(
      `/salary/components/${id}`,
      normalize(payload),
    );

    return data;
  },

  async changeComponentStatus(id: number, status: "ACTIVE" | "INACTIVE") {
    const { data } = await api.patch<SalaryComponent>(
      `/salary/components/${id}/status/${status}`,
    );

    return data;
  },

  async removeComponent(id: number) {
    await api.delete(`/salary/components/${id}`);
  },

  // ============================================================
  // EMPLOYEE SALARY STRUCTURES
  // ============================================================

  async mine() {
    const { data } = await api.get<SalaryStructure[]>("/salary/me");

    return data;
  },

  async forEmployee(employeeId: number) {
    const { data } = await api.get<SalaryStructure[]>(
      `/salary/employee/${employeeId}`,
    );

    return data;
  },

  async updateStructure(
    employeeId: number,
    structureId: number,
    payload: SalaryStructurePayload,
  ) {
    const { data } = await api.put<SalaryStructure>(
      `/salary/employee/${employeeId}/${structureId}`,
      payload,
    );

    return data;
  },

  async createStructure(employeeId: number, payload: SalaryStructurePayload) {
    const { data } = await api.post<SalaryStructure>(
      `/salary/employee/${employeeId}`,
      payload,
    );

    return data;
  },
};
