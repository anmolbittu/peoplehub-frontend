import api from "./api";
import type { NotificationItem } from "../types";

/** User notification API. */
export const notificationService = {
  async list() {
    const { data } = await api.get<NotificationItem[]>("/notifications");
    return data;
  },

  async read(id: number) {
    const { data } = await api.post<NotificationItem>(
      `/notifications/${id}/read`,
    );

    return data;
  },
};
