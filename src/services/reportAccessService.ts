import api from "./api";
import type { ReportType } from "./reportService";

export type Decision = "INHERIT" | "ALLOW" | "DENY";
export type CompanyRole = "HR" | "MANAGER" | "EMPLOYEE";
export type RoleSetting = {
  role: CompanyRole;
  report: ReportType;
  view: boolean;
  export: boolean;
};
export type UserSetting = {
  report: ReportType;
  viewDecision: Decision;
  exportDecision: Decision;
};
export type UserOption = {
  id: number;
  name: string;
  email: string;
  role: CompanyRole;
};
export type ReportAccess = {
  report: ReportType;
  view: boolean;
  export: boolean;
};

export const reportAccessService = {
  async mine(): Promise<ReportAccess[]> {
    const { data } = await api.get<ReportAccess[]>("/reports/access/me");
    return data;
  },
  async roles(): Promise<RoleSetting[]> {
    const { data } = await api.get<RoleSetting[]>("/reports/access/roles");
    return data;
  },
  async saveRole(
    role: CompanyRole,
    report: ReportType,
    view: boolean,
    canExport: boolean,
  ) {
    const { data } = await api.put<RoleSetting>(
      `/reports/access/roles/${role}/${report}`,
      { view, export: canExport },
    );
    return data;
  },
  async users(q = ""): Promise<UserOption[]> {
    const { data } = await api.get<UserOption[]>("/reports/access/users", {
      params: { q },
    });
    return data;
  },
  async userSettings(userId: number): Promise<UserSetting[]> {
    const { data } = await api.get<UserSetting[]>(
      `/reports/access/users/${userId}`,
    );
    return data;
  },
  async saveUser(
    userId: number,
    report: ReportType,
    viewDecision: Decision,
    exportDecision: Decision,
  ) {
    const { data } = await api.put<UserSetting>(
      `/reports/access/users/${userId}/${report}`,
      { report, viewDecision, exportDecision },
    );
    return data;
  },
};
