import api from "./api";
import type { AuditLog } from "../types";

/** Admin-only backend audit-log API. */
export const auditService = {
  async list(size = 50) {
    const { data } = await api.get<AuditLog[]>("/audit-logs", {
      params: { size },
    });

    return data;
  },
};
