import api from "./api";
import { apiErrorMessage } from "./api";
import { getSelectedCompanySlug } from "../context/SelectedCompany";

export type ReportType = "PROJECTS" | "ISSUES" | "WORK_TIME" | "EMPLOYEES" |
  "ATTENDANCE" | "LEAVE" | "HOLIDAYS" | "OPTIONAL_HOLIDAYS" | "PAYROLL" |
  "SHIFTS" | "ASSETS" | "PERFORMANCE" | "LOANS" | "REIMBURSEMENTS" | "EMPLOYEE_PERSONAL" | "EMPLOYEE_ADDRESS" | "EMPLOYEE_BANK" | "EMPLOYEE_STATUTORY" | "EMPLOYEE_PROJECT" | "EMPLOYEE_SALARY" | "EMPLOYEE_INSURANCE" | "EMPLOYEE_DOCUMENT" | "EMPLOYEE_EMERGENCY";
export type ReportFormat = "PDF" | "XLSX" | "CSV";

export const reportNames: Record<ReportType, string> = {
  EMPLOYEE_PERSONAL: "Personal and contact details",
  EMPLOYEE_ADDRESS: "Employee addresses",
  EMPLOYEE_BANK: "Employee bank accounts",
  EMPLOYEE_STATUTORY: "PF, EPS and ESI",
  EMPLOYEE_PROJECT: "Employee project assignments",
  EMPLOYEE_SALARY: "Employee salary structures",
  EMPLOYEE_INSURANCE: "Employee insurance enrollments",
  EMPLOYEE_DOCUMENT: "Employee document register",
  EMPLOYEE_EMERGENCY: "Emergency contacts",
  PROJECTS: "Projects", ISSUES: "Issues & Trackers", WORK_TIME: "Time Tracking",
  EMPLOYEES: "Employee Directory", ATTENDANCE: "Attendance", LEAVE: "Leave History",
  HOLIDAYS: "Holiday Calendar", OPTIONAL_HOLIDAYS: "Optional Holiday Requests",
  PAYROLL: "Payroll Register", SHIFTS: "Shifts", ASSETS: "Asset Inventory",
  PERFORMANCE: "Performance Reviews", LOANS: "Employee Loans",
  REIMBURSEMENTS: "Reimbursements",
};

export type ReportParams = {
  type: ReportType;
  format: ReportFormat;
  from?: string;
  to?: string;
  projectId?: number;
  columns?: string;
};
export type ReportField = { key: string; label: string };
export type ReportPreview = {
  dateRangeNote?: string;
  company?: string;
  title?: string;
  fields: ReportField[];
  rows: Record<string, unknown>[];
  displayedRows: number;
  moreRows: boolean;
};
export type ReportTemplate = {
  id: number;
  name: string;
  type: ReportType;
  format: ReportFormat;
  from: string | null;
  to: string | null;
  projectId: number | null;
  columns: string;
  updatedAt: string;
};
export type ReportHistoryItem = {
  id: number;
  type: ReportType;
  format: ReportFormat;
  from: string;
  to: string;
  projectId: number | null;
  rowCount: number;
  generatedAt: string;
};

export async function getReportTypes(): Promise<ReportType[]> {
  const { data } = await api.get<ReportType[]>("/reports/types");
  return data;
}
export async function getReportFields(type: ReportType): Promise<ReportField[]> {
  const { data } = await api.get<ReportField[]>("/reports/fields", { params: { type } });
  return data;
}
export async function previewReport(params: ReportParams): Promise<ReportPreview> {
  const { data } = await api.get<ReportPreview>("/reports/preview", { params });
  return data;
}
export async function listReportTemplates(): Promise<ReportTemplate[]> {
  const { data } = await api.get<ReportTemplate[]>("/reports/library/templates");
  return data;
}
export async function saveReportTemplate(input: Omit<ReportTemplate, "id" | "updatedAt">): Promise<ReportTemplate> {
  const { data } = await api.post<ReportTemplate>("/reports/library/templates", input);
  return data;
}
export async function deleteReportTemplate(id: number): Promise<void> {
  await api.delete(`/reports/library/templates/${id}`);
}
export async function listReportHistory(): Promise<ReportHistoryItem[]> {
  const { data } = await api.get<ReportHistoryItem[]>("/reports/library/history");
  return data;
}

export async function downloadReport(params: ReportParams): Promise<void> {
  let blob: Blob;
  try {
    const { data } = await api.get<Blob>("/reports/export", {
      params, responseType: "blob", timeout: 120_000,
    });
    blob = data instanceof Blob ? data : new Blob([data]);
    if (blob.type.includes("json")) {
      throw new Error("Server returned an error instead of a report");
    }
  } catch (error) {
    // axios can return a Blob body even for a JSON 403/400 when responseType=blob.
    const maybe = error as { response?: { status?: number; data?: unknown } };
    const message = maybe?.response?.status === 403 ? "You do not have permission to export this report." :
      maybe?.response?.status === 413 ? "Too many rows. Reduce the date range or filters." :
      "Report download failed. Verify the backend, company and report filters.";
    throw new Error(message);
  }
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `peoplehub_${params.type.toLowerCase()}_${params.to || "report"}.${params.format.toLowerCase()}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

async function exportBlobError(error: unknown): Promise<Error> {
  const response = (error as { response?: { status?: number; data?: unknown } })?.response;
  if (response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await response.data.text()) as { message?: string; detail?: string; error?: string };
      const detail = body.message || body.detail || body.error;
      if (typeof detail === "string" && detail.trim()) return new Error(`${response.status ?? "Export"}: ${detail}`);
    } catch { /* fallback for non-JSON responses */ }
  }
  return new Error(apiErrorMessage(error));
}
function saveExportBlob(blob: Blob, format: "XLSX" | "CSV", fallback: string, filename?: string) {
  if (!(blob instanceof Blob) || blob.type.includes("json") || blob.type.includes("text/html")) throw new Error("Server returned an invalid export file.");
  const name = filename?.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").replace(/\.(xlsx|csv)$/i, "").slice(0, 100) || fallback;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = `${name}.${format.toLowerCase()}`;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export async function downloadEmployeeWorkbook(categories: ReportType[], employeeCodes: string[], activeOnly: boolean, columns?: string[], options?: { format: "XLSX" | "CSV"; filename?: string }): Promise<void> {
  const company = getSelectedCompanySlug();
  try {
    const { data } = await api.post<Blob>("/reports/employee-workbook", { categories, employeeCodes, activeOnly, columns, format: options?.format }, { responseType: "blob", timeout: 120_000 });
    if (company !== getSelectedCompanySlug()) throw new Error("Company changed. Export cancelled.");
    saveExportBlob(data, options?.format ?? "XLSX", "peoplehub_employee_master", options?.filename);
  } catch (error) { throw await exportBlobError(error); }
}

export type AttendanceExportFilters = {
  attendanceView: "today" | "history";
  from: string; to: string; departmentId?: number; employeeId?: number;
  status?: string; search?: string;
};
export async function downloadAttendanceList(filters: AttendanceExportFilters, columns: string[], format: "XLSX" | "CSV", filename?: string): Promise<void> {
  const company = getSelectedCompanySlug();
  try {
    const { data } = await api.get<Blob>("/reports/export", { params: { type: "ATTENDANCE", ...filters, columns: columns.join(","), format }, responseType: "blob", timeout: 120_000 });
    if (company !== getSelectedCompanySlug()) throw new Error("Company changed. Export cancelled.");
    saveExportBlob(data, format, `peoplehub_attendance_${filters.to}`, filename);
  } catch (error) { throw await exportBlobError(error); }
}
