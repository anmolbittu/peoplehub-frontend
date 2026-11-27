import api from "./api";
import type {
  StatutoryPreview,
  StatutoryProfile,
  StatutoryProfileEdit,
  StatutoryRule,
} from "../types";

export interface StatutoryProfilePayload {
  pfApplicable: boolean;
  uan?: string;
  pfMemberId?: string;
  pfJoiningDate?: string | null;
  pfExitDate?: string | null;
  pfContributionBasis: string;
  higherWagePf: boolean;
  epsApplicable: boolean;
  epsNumber?: string;
  epsJoiningDate?: string | null;
  esiApplicable: boolean;
  esiIpNumber?: string;
  esiJoiningDate?: string | null;
  esiExitDate?: string | null;
  professionalTaxApplicable: boolean;
  professionalTaxStateCode?: string;
  kycStatus: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  active: boolean;
}

export interface StatutoryRulePayload {
  ruleType: string;
  stateCode?: string | null;
  name: string;
  employeeRate?: number | null;
  employerRate?: number | null;
  wageCeiling?: number | null;
  calculationBasis?: "BASIC" | "BASIC_PLUS_SELECTED" | "GROSS" | string | null;
  calculationComponentIds?: number[] | null;
  secondaryRate?: number | null;
  secondaryWageCeiling?: number | null;
  thresholdMin?: number | null;
  thresholdMax?: number | null;
  fixedAmount?: number | null;
  ptIncomePeriod?: "MONTHLY" | "HALF_YEARLY" | "ANNUAL" | string | null;
  ptDeductionCycle?: "MONTHLY" | "HALF_YEARLY" | "YEARLY" | string | null;
  ptDeductionMonths?: string | null;
  ptSpecialMonth?: number | null;
  ptSpecialAmount?: number | null;
  ptGender?: "ALL" | "MALE" | "FEMALE" | string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  status?: string;
  notes?: string | null;
}

export const statutoryService = {
  async mine() {
    const { data } = await api.get<StatutoryProfile[]>("/statutory/me");
    return data;
  },
  async forEmployee(employeeId: number) {
    const { data } = await api.get<StatutoryProfile[]>(
      `/statutory/employee/${employeeId}`,
    );
    return data;
  },
  async forEmployeeEdit(employeeId: number, date?: string) {
    const { data } = await api.get<StatutoryProfileEdit | null>(
      `/statutory/employee/${employeeId}/edit`,
      { params: date ? { date } : undefined },
    );
    return data;
  },
  async save(employeeId: number, payload: StatutoryProfilePayload) {
    const { data } = await api.post<StatutoryProfile>(
      `/statutory/employee/${employeeId}`,
      payload,
    );
    return data;
  },
  async rules() {
    const { data } = await api.get<StatutoryRule[]>("/statutory/rules");
    return data;
  },
  async preview(
    employeeId: number,
    date: string,
    basic: number,
    gross: number,
  ) {
    const { data } = await api.get<StatutoryPreview>(
      `/statutory/employee/${employeeId}/preview`,
      {
        params: { date, basic, gross },
      },
    );
    return data;
  },
  async createRule(payload: StatutoryRulePayload) {
    const { data } = await api.post<StatutoryRule>("/statutory/rules", payload);
    return data;
  },
  async updateRule(id: number, payload: StatutoryRulePayload) {
    const { data } = await api.put<StatutoryRule>(
      `/statutory/rules/${id}`,
      payload,
    );
    return data;
  },
  async deleteRule(id: number) {
    await api.delete(`/statutory/rules/${id}`);
  },
};
