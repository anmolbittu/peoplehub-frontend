import api from "./api";
import type { PermissionConfiguration } from "./userPermissionsService";
export type Member = { id: number; userId: number; email: string; role: string; employeeId: number | null };
export type Decision = "ALLOW" | "DENY";
export type ModuleDecision = Decision | "INHERIT";
export type AccessStatus = { state: "LIVE" | "PILOT_DISABLED" | "MODULE_DISABLED" | "LEGACY"; effective: boolean | null; canGrant: boolean; detail: string; groupDecision?: Decision | null };
export type ModuleResult = { application: Configuration; company: PermissionConfiguration; access: Record<string, AccessStatus> };
export type Configuration = { membershipId: number; revision: number; roleIds: number[]; overrides: Record<string, Decision>; inherited: string[]; stagedAllowed: string[] };
const base = "/tenant/application-access";
export const applicationAccessService = {
  list: async () => (await api.get<Member[]>(base)).data,
  inspect: async (id: number) => (await api.get<Record<string, AccessStatus>>(`${base}/${id}/effective-status`)).data,
  get: async (id: number) => (await api.get<Configuration>(`${base}/${id}`)).data,
  saveModules: async (id: number, input: { revision: number; roleIds: number[]; decisions: Record<string, ModuleDecision>; expectedCompanyOverrides: Record<string, string> }) =>
    (await api.put<ModuleResult>(`${base}/${id}/modules`, input)).data,
  save: async (id: number, input: Pick<Configuration,"revision"|"roleIds"|"overrides">) => (await api.put<Configuration>(`${base}/${id}`, input)).data,
};