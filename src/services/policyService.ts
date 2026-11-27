import api from "./api";
import type { Policy } from "../types";

export interface PolicyPayload {
  title: string;
  category: string;
  version: string;
  effectiveDate: string;
  description?: string;
  attachmentUrl?: string;
  acknowledgementRequired: boolean;
  status: string;
}

export const policyService = {
  async visible() {
    const { data } = await api.get<Policy[]>("/policies");
    return data;
  },

  async all() {
    const { data } = await api.get<Policy[]>("/policies/all");
    return data;
  },

  async create(payload: PolicyPayload) {
    const { data } = await api.post<Policy>("/policies", payload);
    return data;
  },

  async update(id: number, payload: PolicyPayload) {
    const { data } = await api.put<Policy>(`/policies/${id}`, payload);
    return data;
  },

  async remove(id: number) {
    await api.delete(`/policies/${id}`);
  },

  async acknowledge(id: number) {
    await api.post(`/policies/${id}/acknowledge`);
  },
};
