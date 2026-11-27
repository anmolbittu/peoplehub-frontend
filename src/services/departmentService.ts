import api from "./api";
import type { Department } from "../types";

export interface DepartmentPayload {
  departmentCode: string;
  departmentName: string;
  parentDepartmentId?: number | null;
  departmentHeadEmployeeId?: number | null;
  description?: string;
}

/** Department hierarchy/master-data API. */
export const departmentService = {
  async list() {
    const { data } = await api.get<Department[]>("/departments");
    return data;
  },

  async create(payload: DepartmentPayload) {
    const { data } = await api.post<Department>("/departments", payload);
    return data;
  },

  async update(id: number, payload: DepartmentPayload) {
    const { data } = await api.put<Department>(`/departments/${id}`, payload);
    return data;
  },

  async deactivate(id: number) {
    await api.delete(`/departments/${id}`);
  },
};
