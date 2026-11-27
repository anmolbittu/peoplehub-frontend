import api from "./api";
import type { Announcement } from "../types";

export interface AnnouncementPayload {
  title: string;
  message: string;
  audienceType?: string;
  audienceValue?: string;
  priority?: string;
  publishFrom: string;
  publishUntil?: string;
  status?: string;
}

export const announcementService = {
  async visible() {
    const { data } = await api.get<Announcement[]>("/announcements");
    return data;
  },

  async all() {
    const { data } = await api.get<Announcement[]>("/announcements/all");
    return data;
  },

  async create(payload: AnnouncementPayload) {
    const { data } = await api.post<Announcement>("/announcements", payload);
    return data;
  },

  async update(id: number, payload: AnnouncementPayload) {
    const { data } = await api.put<Announcement>(
      `/announcements/${id}`,
      payload,
    );
    return data;
  },

  async archive(id: number) {
    await api.delete(`/announcements/${id}`);
  },
};
