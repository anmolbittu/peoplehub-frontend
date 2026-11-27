import api from "./api";
import type { EmployeeLevel } from "../types";

export interface EmployeeLevelPayload {
  levelCode: string;
  levelName: string;
  rankOrder: number;
  description?: string;
  status?: string;
}

export const employeeLevelService = {
  async list() {
    const { data } = await api.get<EmployeeLevel[]>("/employee-levels");
    return data;
  },

  async active() {
    const { data } = await api.get<EmployeeLevel[]>("/employee-levels/active");
    return data;
  },

  async create(payload: EmployeeLevelPayload) {
    const { data } = await api.post<EmployeeLevel>("/employee-levels", payload);
    return data;
  },

  async update(id: number, payload: EmployeeLevelPayload) {
    const { data } = await api.put<EmployeeLevel>(
      `/employee-levels/${id}`,
      payload,
    );
    return data;
  },

  async deactivate(id: number) {
    await api.delete(`/employee-levels/${id}`);
  },
};
