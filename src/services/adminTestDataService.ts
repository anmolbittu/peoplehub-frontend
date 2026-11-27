import api from "./api";
import type { Attendance, EmployeeLoan, LoanPreview } from "../types";

export interface TestTableOption {
  key: string;
  tableName: string;
  label: string;
}

export interface TestRecordRow {
  id: number;
  title: string;
  subtitle: string;
  values: Record<string, unknown>;
}

export interface TestRecordPage {
  key: string;
  tableName: string;
  label: string;
  limit: number;
  records: TestRecordRow[];
}

export interface TestDependencyRow {
  tableName: string;
  columnName: string;
  count: number;
  nullable: boolean;
  handling: string;
}

export interface TestDeletePreview {
  key: string;
  tableName: string;
  id: number;
  dependencies: TestDependencyRow[];
}

export interface TestColumnOption {
  name: string;
  dataType: string;
  columnType: string;
  nullable: boolean;
  primaryKey: boolean;
  autoIncrement: boolean;
  generated: boolean;
  editable: boolean;
}

export interface TestTableSchema {
  key: string;
  tableName: string;
  label: string;
  columns: TestColumnOption[];
}

export interface BulkAttendancePayload {
  employeeIds: number[];
  from: string;
  to: string;
  checkIn?: string | null;
  checkOut?: string | null;
  status: string;
  remarks?: string | null;
  overwriteExisting: boolean;
  includeSaturday: boolean;
  includeSunday: boolean;
}

export interface BulkAttendanceResult {
  employees: number;
  dates: number;
  created: number;
  updated: number;
  skipped: number;
  attendanceIds: number[];
}

export interface BulkRecordCreateResult {
  requested: number;
  created: number;
  ids: number[];
}

export interface TestDeleteResult {
  key: string;
  tableName: string;
  id: number;
  deletedRows: number;
  nulledReferences: number;
  message: string;
}

export interface AdminLoanPayload {
  employeeId: number;
  policyId: number;
  principalAmount: number;
  totalInstallments: number;
  requestDate: string;
  issuedDate?: string | null;
  firstRecoveryMonth?: string | null;
  status: "REQUESTED" | "ACTIVE" | string;
  remarks?: string | null;
}

export interface AdminAttendancePayload {
  employeeId: number;
  date: string;
  checkIn?: string | null;
  checkOut?: string | null;
  status: string;
  remarks?: string | null;
}

/**
 * ADMIN-only removable test-data API wrapper.
 * The normal axios interceptor sends the current logged-in JWT automatically.
 */
export const adminTestDataService = {
  async tables() {
    const { data } = await api.get<TestTableOption[]>(
      "/admin/test-data/tables",
    );
    return data;
  },

  async records(type: string, search = "", limit = 50) {
    const { data } = await api.get<TestRecordPage>("/admin/test-data/records", {
      params: { type, search: search || undefined, limit },
    });
    return data;
  },

  async schema(type: string) {
    const { data } = await api.get<TestTableSchema>(
      `/admin/test-data/records/${encodeURIComponent(type)}/schema`,
    );
    return data;
  },

  async createRecord(type: string, values: Record<string, unknown>) {
    const { data } = await api.post<TestRecordRow>(
      `/admin/test-data/records/${encodeURIComponent(type)}`,
      { values },
    );
    return data;
  },

  async updateRecord(
    type: string,
    id: number,
    values: Record<string, unknown>,
  ) {
    const { data } = await api.put<TestRecordRow>(
      `/admin/test-data/records/${encodeURIComponent(type)}/${id}`,
      { values },
    );
    return data;
  },

  async bulkCreate(type: string, rows: Record<string, unknown>[]) {
    const { data } = await api.post<BulkRecordCreateResult>(
      `/admin/test-data/records/${encodeURIComponent(type)}/bulk`,
      { rows },
    );
    return data;
  },

  async dependencies(type: string, id: number) {
    const { data } = await api.get<TestDeletePreview>(
      `/admin/test-data/records/${encodeURIComponent(type)}/${id}/dependencies`,
    );
    return data;
  },

  async hardDelete(
    type: string,
    id: number,
    input: { cascade: boolean; confirmation: string; reason?: string },
  ) {
    const { data } = await api.delete<TestDeleteResult>(
      `/admin/test-data/records/${encodeURIComponent(type)}/${id}`,
      { data: input },
    );
    return data;
  },

  async attendance(employeeId: number | null, from: string, to: string) {
    const { data } = await api.get<Attendance[]>(
      "/admin/test-data/attendance",
      {
        params: {
          employeeId: employeeId ?? undefined,
          from,
          to,
        },
      },
    );
    return data;
  },

  async saveAttendance(payload: AdminAttendancePayload) {
    const { data } = await api.post<Attendance>(
      "/admin/test-data/attendance",
      payload,
    );
    return data;
  },

  async bulkAttendance(payload: BulkAttendancePayload) {
    const { data } = await api.post<BulkAttendanceResult>(
      "/admin/test-data/attendance/bulk",
      payload,
    );
    return data;
  },

  async deleteAttendance(id: number) {
    await api.delete(`/admin/test-data/attendance/${id}`);
  },

  async recalculatePayrollRun(runId: number) {
    const { data } = await api.post(
      `/admin/test-data/payroll/runs/${runId}/recalculate`,
    );
    return data as {
      id: number;
      payMonth: string;
      status: string;
      recordCount: number;
    };
  },

  async previewLoan(payload: AdminLoanPayload) {
    const { data } = await api.post<LoanPreview>(
      "/admin/test-data/loans/preview",
      payload,
    );
    return data;
  },

  async createLoan(payload: AdminLoanPayload) {
    const { data } = await api.post<EmployeeLoan>(
      "/admin/test-data/loans",
      payload,
    );
    return data;
  },

  async loans(employeeId?: number | null) {
    const { data } = await api.get<EmployeeLoan[]>("/admin/test-data/loans", {
      params: { employeeId: employeeId ?? undefined },
    });
    return data;
  },
};
