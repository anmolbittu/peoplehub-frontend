import api from "./api";
export type Scope = { permission: string; type: string; ref: number };
export type Grant = { delegateId: number; targetId: number; permission: string; expiresAt: string };
export type DelegatedTarget = { targetId: number; permission: string; expiresAt: string; revision: number; decision: string };
const base = "/tenant/scoped-access";
export const scopedAccessService = {
 scopes: async (id:number) => (await api.get<Scope[]>(`${base}/members/${id}/scopes`)).data,
 saveScope: async (id:number,scope:Scope) => { await api.put(`${base}/members/${id}/scopes`,scope); },
 preview: async (id:number,permission:string,employeeId:number) => (await api.get<{allowed:boolean;reason:string}>(`${base}/members/${id}/preview`,{params:{permission,employeeId}})).data,
 grants: async () => (await api.get<Grant[]>(`${base}/delegations`)).data,
 grant: async (delegateId:number,targetId:number,permission:string,days:number) => {await api.put(`${base}/delegations`,{delegateId,targetId,permission,days});},
 revoke: async (g:Grant) => {await api.delete(`${base}/delegations`,{params:{delegateId:g.delegateId,targetId:g.targetId,permission:g.permission}});},
 mine: async () => (await api.get<DelegatedTarget[]>(`${base}/mine`)).data,
 decide: async (g:DelegatedTarget,decision:"ALLOW"|"DENY") => {await api.put(`${base}/mine/${g.targetId}`,{permission:g.permission,revision:g.revision,decision});},
};