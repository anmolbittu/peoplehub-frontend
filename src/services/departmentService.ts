import api from "./api";
import type { Department } from "../types";

export interface DepartmentPayload {
  departmentCode: string;
  departmentName: string;
  parentDepartmentId?: number | null;
  departmentHeadEmployeeId?: number | null;
  description?: string;
  reactivate?: boolean;
}

/** Department hierarchy/master-data API. */
export interface HeadOption {
  id: number;
  employeeCode: string;
  fullName: string;
  designationName: string | null;
  officialEmail: string;
  jobRoleName?: string | null;
}
export const departmentService = {
  async headOptions(search: string, signal?: AbortSignal) {
    const { data } = await api.get<HeadOption[]>("/departments/head-options", {
      params: { search },
      signal,
    });
    return data;
  },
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
