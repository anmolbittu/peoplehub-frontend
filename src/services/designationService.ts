import api from "./api";
import type { Designation } from "../types";

export interface DesignationPayload {
  designationCode: string;
  designationName: string;
  departmentId: number;
  minimumLevelId: number;
  maximumLevelId: number;
  description?: string;
}

/** Department-aware designation/job-title master-data API. */
export const designationService = {
  async list() {
    const { data } = await api.get<Designation[]>("/designations");
    return data;
  },

  async create(payload: DesignationPayload) {
    const { data } = await api.post<Designation>("/designations", payload);
    return data;
  },

  async update(id: number, payload: DesignationPayload) {
    const { data } = await api.put<Designation>(`/designations/${id}`, payload);
    return data;
  },

  async deactivate(id: number) {
    await api.delete(`/designations/${id}`);
  },
};
