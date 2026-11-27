import api from "./api";
import type { Holiday } from "../types";

export interface HolidayPayload {
  holidayDate: string;
  name: string;
  description?: string;
  holidayType?: string;
}

/** Holiday-calendar API. */
export const holidayService = {
  async list(year?: number) {
    const { data } = await api.get<Holiday[]>("/holidays", {
      params: { year },
    });

    return data;
  },

  async create(payload: HolidayPayload) {
    const { data } = await api.post<Holiday>("/holidays", payload);
    return data;
  },

  async update(id: number, payload: HolidayPayload) {
    const { data } = await api.put<Holiday>(`/holidays/${id}`, payload);

    return data;
  },

  async setStatus(id: number, status: "ACTIVE" | "INACTIVE") {
    const { data } = await api.patch<Holiday>(
      `/holidays/${id}/status/${status}`,
    );
    return data;
  },

  async remove(id: number) {
    await api.delete(`/holidays/${id}`);
  },
};
