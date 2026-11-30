import api from "./api";
import type {
  BulkPayrollActionResult,
  PayrollDashboard,
  PayrollReadiness,
  PayrollCalculationMode,
  PayrollCalculationResult,
  PayrollCalculationScope,
  PayrollScopePreview,
  PayrollScopeRequest,
  PayrollRecord,
  PayrollRun,
  PayrollSetting,
  PayslipEmailResult,
} from "../types";

type BulkPayload = {
  recordIds?: number[];
  transactionReference?: string;
  paidOn?: string;
  paymentMode?: string;
  externallyConfirmed?: boolean;
  paidAmounts?: Record<number, number>;
  remarks?: string;
};

export const payrollService = {
  async dashboard() {
    const { data } = await api.get<PayrollDashboard>("/payroll/dashboard");
    return data;
  },
  async readiness(payMonth: string) {
    const { data } = await api.get<PayrollReadiness>("/payroll/readiness", {
      params: { payMonth: `${payMonth.slice(0, 7)}-01` },
    });
    return data;
  },
  async runs() {
    const { data } = await api.get<PayrollRun[]>("/payroll/runs");
    return data;
  },
  async previewScope(payload: PayrollScopeRequest) {
    const { data } = await api.post<PayrollScopePreview>(
      "/payroll/scope/preview",
      {
        ...payload,
        payMonth: `${payload.payMonth.slice(0, 7)}-01`,
      },
    );
    return data;
  },
  async calculate(payload: {
    payMonth: string;
    notes?: string;
    scope: PayrollCalculationScope;
    departmentIds?: number[];
    employeeIds?: number[];
    excludedEmployeeIds?: number[];
    calculationMode: PayrollCalculationMode;
  }) {
    const { data } = await api.post<PayrollCalculationResult>(
      "/payroll/calculate",
      {
        ...payload,
        payMonth: `${payload.payMonth.slice(0, 7)}-01`,
        departmentIds: payload.departmentIds ?? [],
        employeeIds: payload.employeeIds ?? [],
        excludedEmployeeIds: payload.excludedEmployeeIds ?? [],
      },
    );
    return data;
  },

  async generate(payMonth: string, notes?: string) {
    const { data } = await api.post<PayrollRun>("/payroll/runs", {
      payMonth,
      notes,
    });
    return data;
  },
  async records(runId: number) {
    const { data } = await api.get<PayrollRecord[]>(
      `/payroll/runs/${runId}/records`,
    );
    return data;
  },
  async mine() {
    const { data } = await api.get<PayrollRecord[]>("/payroll/me");
    return data;
  },
  async forEmployee(employeeId: number) {
    const { data } = await api.get<PayrollRecord[]>(
      `/payroll/employee/${employeeId}`,
    );
    return data;
  },
  async review(recordId: number) {
    const { data } = await api.post<PayrollRecord>(
      `/payroll/records/${recordId}/review`,
    );
    return data;
  },
  async confirm(recordId: number) {
    const { data } = await api.post<PayrollRecord>(
      `/payroll/records/${recordId}/confirm`,
    );
    return data;
  },
  async approve(recordId: number) {
    const { data } = await api.post<PayrollRecord>(
      `/payroll/records/${recordId}/approve`,
    );
    return data;
  },
  async markPaid(
    recordId: number,
    transactionReference: string,
    paidOn?: string,
    paymentMode = "BANK_TRANSFER",
    externallyConfirmed = false,
    paidAmount?: number,
    remarks?: string,
  ) {
    const { data } = await api.post<PayrollRecord>(
      `/payroll/records/${recordId}/mark-paid`,
      { transactionReference, paidOn, paymentMode, externallyConfirmed, paidAmount, remarks },
    );
    return data;
  },
  async emailPayslip(
    recordId: number,
    sendWorkEmail = true,
    sendPersonalEmail = true,
  ) {
    const { data } = await api.post<PayslipEmailResult>(
      `/payroll/records/${recordId}/email-payslip`,
      { sendWorkEmail, sendPersonalEmail },
    );
    return data;
  },
  async lock(recordId: number) {
    const { data } = await api.post<PayrollRecord>(
      `/payroll/records/${recordId}/lock`,
    );
    return data;
  },
  async bulkConfirm(runId: number, recordIds?: number[]) {
    return this.bulk(`/payroll/runs/${runId}/confirm`, { recordIds });
  },
  async bulkApprove(runId: number, recordIds?: number[]) {
    return this.bulk(`/payroll/runs/${runId}/approve`, { recordIds });
  },
  async bulkPay(
    runId: number,
    transactionReference: string,
    recordIds?: number[],
    paidOn?: string,
    paymentMode = "BANK_TRANSFER",
    externallyConfirmed = false,
    paidAmounts?: Record<number, number>,
    remarks?: string,
  ) {
    return this.bulk(`/payroll/runs/${runId}/mark-paid`, {
      recordIds,
      transactionReference,
      paidOn,
      paymentMode, externallyConfirmed, paidAmounts, remarks,
    });
  },
  async bulkEmail(runId: number, recordIds?: number[]) {
    return this.bulk(`/payroll/runs/${runId}/email-payslips`, { recordIds });
  },
  async bulkLock(runId: number, recordIds?: number[]) {
    return this.bulk(`/payroll/runs/${runId}/lock`, { recordIds });
  },
  async bulk(url: string, payload: BulkPayload) {
    const { data } = await api.post<BulkPayrollActionResult>(url, payload);
    return data;
  },
  async removeDraft(recordId: number) {
    await api.delete(`/payroll/records/${recordId}`);
  },
  async downloadPayslipPdf(recordId: number, fileName: string) {
    const response = await api.get<Blob>(
      `/payroll/records/${recordId}/payslip.pdf`,
      { responseType: "blob" },
    );
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  async settings() {
    const { data } = await api.get<PayrollSetting>("/payroll/settings");
    return data;
  },
  async updateSettings(payload: Omit<PayrollSetting, "id">) {
    const { data } = await api.put<PayrollSetting>(
      "/payroll/settings",
      payload,
    );
    return data;
  },
};
