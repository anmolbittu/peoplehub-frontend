import api from "./api";
import type { DashboardData } from "../types";

/**
 * Uses a tenant-verified endpoint instead of the unscoped /dashboard API.
 * The backend verifies the selected company for every request.
 * The backend independently verifies the company membership and role.
 */
export const dashboardService = {
  async get(): Promise<DashboardData> {
    // Use the active company attached by the central Axios interceptor.
    // Never hardcode Iiiqbets: Super Admin may be managing ABC or BBC.
    const { data } = await api.get<DashboardData>("/tenant/dashboard");
    return data;
  },
};
