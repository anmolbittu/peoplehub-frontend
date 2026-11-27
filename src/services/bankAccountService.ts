import api from "./api";
import type { BankAccount } from "../types";

export interface BankAccountPayload {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName?: string;
  accountType: string;
  purpose?: string;
  verificationStatus?: string;
  active?: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  primary: boolean;
}

export const bankAccountService = {
  async mine() {
    const { data } = await api.get<BankAccount[]>("/bank-accounts/me");
    return data;
  },
  async forEmployee(employeeId: number) {
    const { data } = await api.get<BankAccount[]>(
      `/bank-accounts/employee/${employeeId}`,
    );
    return data;
  },
  async create(employeeId: number, payload: BankAccountPayload) {
    const normalized = {
      purpose: "SALARY",
      verificationStatus: "PENDING",
      active: true,
      ...payload,
    };
    const { data } = await api.post<BankAccount>(
      `/bank-accounts/employee/${employeeId}`,
      normalized,
    );
    return data;
  },
  async update(accountId: number, payload: BankAccountPayload) {
    const normalized = {
      purpose: "SALARY",
      verificationStatus: "PENDING",
      active: true,
      ...payload,
    };
    const { data } = await api.put<BankAccount>(
      `/bank-accounts/${accountId}`,
      normalized,
    );
    return data;
  },
  async requestPrimary(accountId: number) {
    const { data } = await api.post<BankAccount>(
      `/bank-accounts/${accountId}/request-primary`,
    );
    return data;
  },
  async verifyForPayroll(accountId: number) {
    const { data } = await api.post<BankAccount>(
      `/bank-accounts/${accountId}/verify-payroll`,
    );
    return data;
  },
  async remove(accountId: number) {
    await api.delete(`/bank-accounts/${accountId}`);
  },
};
