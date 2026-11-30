import api from "./api";
export type PermissionModule = { code: string; actions: string[] };
export type RoleDefinition = { id: number; code: string; name: string; description: string; active: boolean; revision: number; permissions: string[] };
export type RoleInput = Omit<RoleDefinition, "id" | "revision"> & { revision?: number };
export type BuiltInRole = { code: string; name: string; editable: boolean; revision: number; availablePermissions: string[]; permissions: string[]; defaultPermissions: string[] };
const base = "/tenant/application-roles";
export const applicationRoleService = {
  builtIn: async () => (await api.get<BuiltInRole[]>(`${base}/built-in`)).data,
  updateBuiltIn: async (code: string, revision: number, permissions: string[]) =>
    (await api.put<BuiltInRole>(`${base}/built-in/${encodeURIComponent(code)}`, { revision, permissions })).data,
  list: async () => (await api.get<RoleDefinition[]>(base)).data,
  catalog: async () => (await api.get<PermissionModule[]>(`${base}/catalog`)).data,
  create: async (input: RoleInput) => (await api.post<RoleDefinition>(base, input)).data,
  update: async (id: number, input: RoleInput) => (await api.put<RoleDefinition>(`${base}/${id}`, input)).data,
};