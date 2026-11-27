import api from "./api";

export type Scope = "OWN" | "TEAM" | "DEPARTMENT" | "ALL";
export type Decision = "ALLOW" | "DENY";
export type PermissionConfiguration = {
  scope: Scope;
  overrides: Record<string, Decision>;
};
export type NamedOption = { id: number; name: string };
export type UserOption = {
  id: number;
  employeeCode: string;
  name: string;
  email: string;
  role: string;
  departmentId: number | null;
  departmentName: string | null;
  designationId: number | null;
  designationName: string | null;
};
export type OptionsResponse = {
  employees: UserOption[];
  departments: NamedOption[];
  designations: NamedOption[];
};

const BASE = "/admin/user-permissions";
export const userPermissionsService = {
  getCapabilities: async (role: string) =>
    (await api.get<Record<string, string[]>>(`${BASE}/capabilities/${role}`))
      .data,
  getOptions: async () =>
    (await api.get<OptionsResponse>(`${BASE}/options`)).data,
  getUser: async (userId: number) =>
    (await api.get<PermissionConfiguration>(`${BASE}/${userId}`)).data,
  saveUser: async (userId: number, value: PermissionConfiguration) =>
    (await api.put<PermissionConfiguration>(`${BASE}/${userId}`, value)).data,
  getMine: async () =>
    (await api.get<Record<string, boolean>>("/permissions/me")).data,
};
