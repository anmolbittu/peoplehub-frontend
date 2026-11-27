import api from "./api";
import type { EmployeeContract } from "../types";

export interface ContractPayload {
  contractCode?: string;
  employeeId: number;
  salaryStructureId?: number | null;
  startDate: string;
  endDate?: string | null;
  contractType: string;
  wageType: "MONTHLY" | "DAILY" | "HOURLY" | string;
  dailyCalculationMethod:
    "WORKING_DAYS" | "CALENDAR_DAYS" | "FIXED_30" | string;
  workingDaysPerMonth?: number | null;
  hoursPerDay?: number | null;
  status: string;
  notes?: string;
}

export const contractService = {
  async list() {
    const { data } = await api.get<EmployeeContract[]>("/contracts");
    return data;
  },
  async forEmployee(employeeId: number) {
    const { data } = await api.get<EmployeeContract[]>(
      `/contracts/employee/${employeeId}`,
    );
    return data;
  },
  async create(payload: ContractPayload) {
    const { data } = await api.post<EmployeeContract>("/contracts", payload);
    return data;
  },
  async update(id: number, payload: ContractPayload) {
    const { data } = await api.put<EmployeeContract>(
      `/contracts/${id}`,
      payload,
    );
    return data;
  },
  async changeStatus(id: number, status: string) {
    const { data } = await api.patch<EmployeeContract>(
      `/contracts/${id}/status/${status}`,
    );
    return data;
  },
  async remove(id: number) {
    await api.delete(`/contracts/${id}`);
  },
};
