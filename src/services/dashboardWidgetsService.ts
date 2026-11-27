import api from "./api";
import type { Announcement, Holiday } from "../types";
export type DashboardSection<T> = {
  status: "READY" | "DENIED" | "ERROR";
  data: T | null;
  message: string | null;
};
export type PayrollSnapshot = {
  runId: number;
  payMonth: string;
  status: string;
  gross: number;
  deductions: number;
  net: number;
};
export type DashboardWidgets = {
  payroll: DashboardSection<{
    latest: PayrollSnapshot | null;
    currentMonth: PayrollSnapshot | null;
  }>;
  announcements: DashboardSection<Announcement[]>;
  holidays: DashboardSection<Holiday[]>;
};
export async function getDashboardWidgets(
  signal?: AbortSignal,
): Promise<DashboardWidgets> {
  const { data } = await api.get<DashboardWidgets>(
    "/tenant/dashboard/widgets",
    { signal },
  );
  return data;
}
