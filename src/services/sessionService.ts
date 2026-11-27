import api from "./api";
import type { UserSession } from "../types";

const REFRESH_TOKEN_KEY = "peoplehub_refresh_token";

export const sessionService = {
  async list() {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    const { data } = await api.get<UserSession[]>("/sessions", {
      headers: refreshToken ? { "X-Refresh-Token": refreshToken } : undefined,
    });
    return data;
  },

  async revoke(id: number) {
    await api.delete(`/sessions/${id}`);
  },

  async revokeAll() {
    const { data } = await api.post<{ message: string }>(
      "/sessions/revoke-all",
    );
    return data;
  },
};
