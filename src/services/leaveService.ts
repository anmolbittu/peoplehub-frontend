import api from "./api";
import type { LeaveOverview, LeaveRequest, LeaveType } from "../types";

export interface LeaveApplyPayload {
  leaveTypeId: number;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface LeaveTypePayload {
  name: string;
  code: string;
  daysPerYear: number;
  paid: boolean;
  status: "ACTIVE" | "INACTIVE";
}

/** Employee leave, leave-type master data and manager approval and Admin fallback API. */
export const leaveService = {
  /** Active types used in employee Apply Leave dropdown. */
  async types() {
    const { data } = await api.get<LeaveType[]>("/leave/types");
    return data;
  },

  /** Admin/HR list including ACTIVE and INACTIVE types. */
  async manageTypes() {
    const { data } = await api.get<LeaveType[]>("/leave/types/manage");
    return data;
  },

  async createType(payload: LeaveTypePayload) {
    const { data } = await api.post<LeaveType>("/leave/types", payload);
    return data;
  },

  async updateType(id: number, payload: LeaveTypePayload) {
    const { data } = await api.put<LeaveType>(`/leave/types/${id}`, payload);
    return data;
  },

  async changeTypeStatus(id: number, status: "ACTIVE" | "INACTIVE") {
    const { data } = await api.patch<LeaveType>(
      `/leave/types/${id}/status/${status}`,
    );
    return data;
  },

  async deleteType(id: number) {
    await api.delete(`/leave/types/${id}`);
  },

  async mine() {
    const { data } = await api.get<LeaveOverview>("/leave/me");
    return data;
  },

  async apply(payload: LeaveApplyPayload) {
    const { data } = await api.post<LeaveRequest>("/leave", payload);
    return data;
  },

  async cancel(id: number) {
    const { data } = await api.post<LeaveRequest>(`/leave/${id}/cancel`);
    return data;
  },

  async managerPending() {
    const { data } = await api.get<LeaveRequest[]>("/leave/manager/pending");
    return data;
  },

  async managerApprove(id: number, remarks = "") {
    const { data } = await api.post<LeaveRequest>(
      `/leave/${id}/manager-approve`,
      { remarks },
    );

    return data;
  },

  async managerReject(id: number, remarks = "") {
    const { data } = await api.post<LeaveRequest>(
      `/leave/${id}/manager-reject`,
      { remarks },
    );

    return data;
  },

  async adminPending() {
    const { data } = await api.get<LeaveRequest[]>("/leave/admin/pending");
    return data;
  },

  async adminApprove(id: number, remarks = "") {
    const { data } = await api.post<LeaveRequest>(
      `/leave/${id}/admin-approve`,
      { remarks },
    );
    return data;
  },

  async adminReject(id: number, remarks = "") {
    const { data } = await api.post<LeaveRequest>(`/leave/${id}/admin-reject`, {
      remarks,
    });
    return data;
  },
};
