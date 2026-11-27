import api from "./api";
import type {
  EmployeeLoan,
  LoanInstallment,
  LoanPolicy,
  LoanPreview,
} from "../types";

export interface LoanPolicyMasterPayload {
  code: string;
  name: string;
  category: string;
  description?: string;
  active?: boolean;
}

export interface LoanCustomFeePayload {
  name: string;
  feeType: "NONE" | "FIXED" | "PERCENTAGE" | string;
  rate: number;
  amount: number;
  recoveryType: "FINANCED" | "UPFRONT" | string;
}

export interface LoanPolicyVersionPayload {
  effectiveFrom?: string;
  minAmount: number;
  maxAmount: number;
  minInstallments: number;
  maxInstallments: number;
  interestType: string;
  annualInterestRate: number;
  serviceFeeType: string;
  serviceFeeRate: number;
  serviceFeeAmount: number;
  processingFeeType: string;
  processingFeeRate: number;
  processingFeeAmount: number;
  otherFeeType: string;
  otherFeeRate: number;
  otherFeeAmount: number;
  feesFinanced: boolean;
  customFees: LoanCustomFeePayload[];
  interestBase: string;
  recoveryStartRule: string;
  maxEmiSalaryPercent?: number | null;
  minimumServiceMonths?: number;
  probationEligible?: boolean;
}

export interface LoanApprovalPayload {
  interestType?: string;
  interestRate?: number;
  interestBase?: string;
  serviceFeeType?: string;
  serviceFeeRate?: number;
  serviceFeeAmount?: number;
  processingFeeType?: string;
  processingFeeRate?: number;
  processingFeeAmount?: number;
  otherFeeType?: string;
  otherFeeRate?: number;
  otherFeeAmount?: number;
  feesFinanced?: boolean;
  customFees?: LoanCustomFeePayload[];
  totalInstallments?: number;
  issuedDate?: string;
  firstRecoveryMonth?: string;
  remarks?: string;
}

export const loanService = {
  async policies() {
    const { data } = await api.get<LoanPolicy[]>("/loans/policies/current");
    return data;
  },

  async allPolicies() {
    const { data } = await api.get<LoanPolicy[]>("/loans/policies");
    return data;
  },

  async createPolicy(payload: {
    policy: LoanPolicyMasterPayload;
    version: LoanPolicyVersionPayload;
  }) {
    const { data } = await api.post<LoanPolicy>("/loans/policies", payload);
    return data;
  },

  async updatePolicy(id: number, payload: LoanPolicyMasterPayload) {
    const { data } = await api.put<LoanPolicy>(
      `/loans/policies/${id}`,
      payload,
    );
    return data;
  },

  async createPolicyVersion(id: number, payload: LoanPolicyVersionPayload) {
    const { data } = await api.post<LoanPolicy>(
      `/loans/policies/${id}/versions`,
      payload,
    );
    return data;
  },

  async preview(payload: {
    policyId: number;
    principalAmount: number;
    totalInstallments: number;
  }) {
    const { data } = await api.post<LoanPreview>("/loans/preview", payload);
    return data;
  },

  async mine() {
    const { data } = await api.get<EmployeeLoan[]>("/loans/me");
    return data;
  },

  async all() {
    const { data } = await api.get<EmployeeLoan[]>("/loans");
    return data;
  },

  async request(payload: {
    policyId: number;
    principalAmount: number;
    totalInstallments: number;
    remarks?: string;
  }) {
    const { data } = await api.post<EmployeeLoan>("/loans", payload);
    return data;
  },

  async approvalPreview(id: number, payload: LoanApprovalPayload) {
    const { data } = await api.post<LoanPreview>(
      `/loans/${id}/approval-preview`,
      payload,
    );
    return data;
  },

  async approve(id: number, payload: LoanApprovalPayload) {
    const { data } = await api.post<EmployeeLoan>(
      `/loans/${id}/approve`,
      payload,
    );
    return data;
  },

  async reject(id: number, remarks?: string) {
    const { data } = await api.post<EmployeeLoan>(`/loans/${id}/reject`, {
      remarks,
    });
    return data;
  },

  async close(id: number) {
    const { data } = await api.post<EmployeeLoan>(`/loans/${id}/close`);
    return data;
  },

  async installments(id: number) {
    const { data } = await api.get<LoanInstallment[]>(
      `/loans/${id}/installments`,
    );
    return data;
  },
};
