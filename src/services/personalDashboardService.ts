import api from "./api";
import type { Role } from "../types";
export type Widget = { id: string; label: string; permission: string; path: string; adminOnly: boolean };
export type Placement = { id: string; wide: boolean };
export type DashboardLayout = { available: Widget[]; layout: Placement[] };
export type Metric = { value: string; detail: string; items?: {label:string;value:number}[]; rows?: {label:string;detail:string}[] };
export type WorkspaceNavigation = { role: Role; permissions: Record<string, boolean>; enabledModules: string[]; delegated: boolean };
export type DashboardPresets = { registry: Widget[]; audiences: { key:string; label:string }[]; presets: { key:string; configured:boolean; layout:Placement[] }[] };
const base = "/tenant/personal-dashboard";
export const personalDashboardService = {
  defaults: async (signal?: AbortSignal) => (await api.get<DashboardPresets>(`${base}/defaults`,{signal})).data,
  saveDefaults: async (audience:string,layout:Placement[],signal?:AbortSignal) => (await api.put<DashboardPresets>(`${base}/defaults`,layout,{params:{audience},signal})).data,
  resetDefaults: async (audience:string,signal?:AbortSignal) => (await api.delete<DashboardPresets>(`${base}/defaults`,{params:{audience},signal})).data,
  navigation: async (signal?: AbortSignal) => (await api.get<WorkspaceNavigation>(`${base}/navigation`, {signal})).data,
  get: async (signal?: AbortSignal) => (await api.get<DashboardLayout>(base,{signal})).data,
  save: async (layout: Placement[], signal?: AbortSignal) => (await api.put<DashboardLayout>(base,layout,{signal})).data,
  reset: async (signal?: AbortSignal) => (await api.delete<DashboardLayout>(base,{signal})).data,
  metric: async (id: string,signal?: AbortSignal) => (await api.get<Metric>(`${base}/widgets/${encodeURIComponent(id)}`,{signal})).data,
};