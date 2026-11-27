import api from "./api";
import type {
  Attendance,
  AttendanceHistory,
  BulkAttendanceResult,
} from "../types";

export interface AttendanceHistoryFilters {
  from?: string;
  to?: string;
  departmentId?: number | null;
  designationId?: number | null;
  managerId?: number | null;
  employeeId?: number | null;
  status?: string;
  search?: string;
}

export interface BulkAttendancePayload {
  employeeIds: number[];
  fromDate: string;
  toDate: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  status: string;
  remarks?: string;
  overwriteExisting: boolean;
  includeSaturdays: boolean;
  includeSundays: boolean;
}

/** API wrapper for attendance operations. */
export const attendanceService = {
  async checkIn() {
    const { data } = await api.post<Attendance>("/attendance/me/check-in");

    return data;
  },

  async checkOut() {
    const { data } = await api.post<Attendance>("/attendance/me/check-out");

    return data;
  },

  async mine(from?: string, to?: string) {
    const { data } = await api.get<Attendance[]>("/attendance/me", {
      params: { from, to },
    });

    return data;
  },

  async today() {
    const { data } = await api.get<Attendance[]>("/attendance/today");

    return data;
  },

  async history(filters: AttendanceHistoryFilters) {
    const { data } = await api.get<AttendanceHistory>("/attendance/history", {
      params: {
        from: filters.from,
        to: filters.to,
        departmentId: filters.departmentId || undefined,
        designationId: filters.designationId || undefined,
        managerId: filters.managerId || undefined,
        employeeId: filters.employeeId || undefined,
        status: filters.status || undefined,
        search: filters.search || undefined,
      },
    });

    return data;
  },

  async correct(
    employeeId: number,
    payload: {
      date: string;
      checkIn?: string | null;
      checkOut?: string | null;
      status: string;
      remarks?: string;
    },
  ) {
    const { data } = await api.put<Attendance>(
      `/attendance/${employeeId}`,
      payload,
    );

    return data;
  },

  async bulkCorrect(payload: BulkAttendancePayload) {
    const { data } = await api.post<BulkAttendanceResult>(
      "/attendance/bulk",
      payload,
    );

    return data;
  },

  async deleteRecord(attendanceId: number) {
    await api.delete(`/attendance/record/${attendanceId}`);
  },
};
