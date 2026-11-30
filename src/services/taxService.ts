import api from "./api";
import type {
  EmployeeTaxProfile,
  IndianTaxRegime,
  TdsCalculation,
  TaxConfiguration,
} from "../types";

export interface TaxSlabPayload {
  ageCategory: string;
  minIncome: number;
  maxIncome?: number | null;
  fixedTaxAmount?: number | null;
  taxRate: number;
}

export interface TaxRegimePayload {
  standardDeduction: number;
  rebateIncomeLimit: number;
  maxRebate: number;
  cessRate: number;
  defaultRegime: boolean;
  status: string;
}

export interface TaxDeclarationPayload {
  deductionRuleId: number;
  declaredAmount: number;
  approvedAmount?: number;
  proofReference?: string | null;
  status?: string;
}

export interface TaxProfilePayload {
  regimeId: number;
  pan?: string | null;
  residentialStatus: string;
  previousEmployerIncome: number;
  previousEmployerTds: number;
  otherIncome: number;
  taxCalculationMode?: "AUTO" | "FIXED" | string;
  fixedMonthlyTax?: number | null;
  declarationStatus: string;
  proofStatus: string;
  declarations: TaxDeclarationPayload[];
}

export const taxService = {
  async configuration(taxYear?: string) {
    const { data } = await api.get<TaxConfiguration>("/tax/configuration", {
      params: taxYear ? { taxYear } : undefined,
    });
    return data;
  },

  async editAccess() {
    return (await api.get<boolean>("/tax/configuration/edit-access")).data;
  },
  async saveConfiguration(id: number, regime: TaxRegimePayload, slabs: TaxSlabPayload[]) {
    return (await api.put<IndianTaxRegime>(`/tax/regimes/${id}/configuration`, {regime, slabs})).data;
  },
  async updateRegime(id: number, payload: TaxRegimePayload) {
    const { data } = await api.put<IndianTaxRegime>(
      `/tax/regimes/${id}`,
      payload,
    );
    return data;
  },

  async replaceSlabs(id: number, slabs: TaxSlabPayload[]) {
    const { data } = await api.put<IndianTaxRegime>(
      `/tax/regimes/${id}/slabs`,
      slabs,
    );
    return data;
  },

  async myProfile(taxYear?: string) {
    const { data } = await api.get<EmployeeTaxProfile>("/tax/profile/me", {
      params: taxYear ? { taxYear } : undefined,
    });
    return data;
  },

  async saveMyProfile(payload: TaxProfilePayload, taxYear?: string) {
    const { data } = await api.put<EmployeeTaxProfile>(
      "/tax/profile/me",
      payload,
      {
        params: taxYear ? { taxYear } : undefined,
      },
    );
    return data;
  },

  async employeeProfile(employeeId: number, taxYear?: string) {
    const { data } = await api.get<EmployeeTaxProfile>(
      `/tax/profiles/${employeeId}`,
      {
        params: taxYear ? { taxYear } : undefined,
      },
    );
    return data;
  },

  async saveEmployeeProfile(
    employeeId: number,
    payload: TaxProfilePayload,
    taxYear?: string,
  ) {
    const { data } = await api.put<EmployeeTaxProfile>(
      `/tax/profiles/${employeeId}`,
      payload,
      {
        params: taxYear ? { taxYear } : undefined,
      },
    );
    return data;
  },

  async myTds(taxYear?: string) {
    const { data } = await api.get<TdsCalculation[]>("/tax/tds/me", {
      params: taxYear ? { taxYear } : undefined,
    });
    return data;
  },

  async employeeTds(employeeId: number, taxYear?: string) {
    const { data } = await api.get<TdsCalculation[]>(
      `/tax/tds/employee/${employeeId}`,
      {
        params: taxYear ? { taxYear } : undefined,
      },
    );
    return data;
  },
};
