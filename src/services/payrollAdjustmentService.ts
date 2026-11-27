import api from "./api";
import type { PayrollAdjustment } from "../types";

export interface PayrollAdjustmentInput {
  employeeId?: number | null;
  adjustmentType: "LEAVE_ENCASHMENT" | "BONUS_ENCASHMENT";
  allowanceOn: string;
  title: string;
  description?: string;
  amount: number;
}

export const payrollAdjustmentService = {
  async mine() {
    const { data } = await api.get<PayrollAdjustment[]>(
      "/payroll-adjustments/me",
    );
    return data;
  },

  async forEmployee(employeeId: number) {
    const { data } = await api.get<PayrollAdjustment[]>(
      `/payroll-adjustments/employee/${employeeId}`,
    );
    return data;
  },

  async all() {
    const { data } = await api.get<PayrollAdjustment[]>("/payroll-adjustments");
    return data;
  },

  async create(input: PayrollAdjustmentInput) {
    const { data } = await api.post<PayrollAdjustment>(
      "/payroll-adjustments",
      input,
    );
    return data;
  },

  async update(id: number, input: PayrollAdjustmentInput) {
    const { data } = await api.put<PayrollAdjustment>(
      `/payroll-adjustments/${id}`,
      input,
    );
    return data;
  },

  async remove(id: number) {
    await api.delete(`/payroll-adjustments/${id}`);
  },

  async approve(id: number, remarks?: string) {
    const { data } = await api.post<PayrollAdjustment>(
      `/payroll-adjustments/${id}/approve`,
      { remarks },
    );
    return data;
  },

  async reject(id: number, remarks?: string) {
    const { data } = await api.post<PayrollAdjustment>(
      `/payroll-adjustments/${id}/reject`,
      { remarks },
    );
    return data;
  },
};
