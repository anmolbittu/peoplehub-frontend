import api from "./api";
import type { Shift } from "../types";

export interface ShiftPayload {
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
}

/** Attendance shift master-data API. */
export const shiftService = {
  async list() {
    const { data } = await api.get<Shift[]>("/shifts");
    return data;
  },

  async create(payload: ShiftPayload) {
    const { data } = await api.post<Shift>("/shifts", payload);
    return data;
  },

  async update(id: number, payload: ShiftPayload) {
    const { data } = await api.put<Shift>(`/shifts/${id}`, payload);
    return data;
  },

  async setStatus(id: number, status: "ACTIVE" | "INACTIVE") {
    const { data } = await api.patch<Shift>(`/shifts/${id}/status`, { status });
    return data;
  },

  async deactivate(id: number) {
    await api.delete(`/shifts/${id}`);
  },
};
