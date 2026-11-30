import api from "./api";

import type {
  Employee,
  EmployeeCreatePayload,
  ManagerOption,
  PageResponse,
  PayrollAdjustment,
  Reimbursement,
} from "../types";

export interface EmployeeCreateResponse {
  employee: Employee;
  temporaryPassword: string;
}

export interface EmployeeFilters {
  search?: string;
  status?: string;
  departmentId?: number | null;
  designationId?: number | null;
  managerId?: number | null;
  shiftId?: number | null;
  levelId?: number | null;
  page?: number;
  size?: number;
}

export interface EmployeeReimbursementInput {
  employeeId?: number;
  expenseType: string;
  amount: number;
  expenseDate: string;
  description?: string;
  receipt?: File | null;
}

export interface EmployeeEncashmentInput {
  employeeId?: number | null;

  adjustmentType: "LEAVE_ENCASHMENT" | "BONUS_ENCASHMENT";

  allowanceOn: string;

  title: string;

  description?: string;

  amount: number;
}

/**
 * Employee master data + employee profile APIs.
 *
 * Reimbursements and encashments are included here
 * because they are employee-service operations.
 */
export const employeeService = {
  // ============================================================
  // EMPLOYEES
  // ============================================================

  async list(
    searchOrFilters: string | EmployeeFilters = "",
    page = 0,
    size = 20,
  ) {
    const filters: EmployeeFilters =
      typeof searchOrFilters === "string"
        ? {
            search: searchOrFilters,
            page,
            size,
          }
        : searchOrFilters;

    const { data } = await api.get<PageResponse<Employee>>("/employees", {
      params: {
        search: filters.search || undefined,

        status: filters.status || undefined,

        departmentId: filters.departmentId || undefined,

        designationId: filters.designationId || undefined,

        managerId: filters.managerId || undefined,

        shiftId: filters.shiftId || undefined,

        levelId: filters.levelId || undefined,

        page: filters.page ?? 0,

        size: filters.size ?? 20,
      },
    });

    return data;
  },

  // ============================================================
  // MANAGERS
  // ============================================================

  async managers() {
    const { data } = await api.get<ManagerOption[]>("/employees/managers");

    return data;
  },

  // ============================================================
  // EMPLOYEE BY ID
  // ============================================================

  async issueTemporaryPassword(employeeId: number) {
    const { data } = await api.post<{
      loginEmail: string;
      temporaryPassword: string;
    }>(`/employees/${employeeId}/temporary-password`);
    return data;
  },

  async get(id: number) {
    const { data } = await api.get<Employee>(`/employees/${id}`);

    return data;
  },

  // ============================================================
  // LOGGED-IN EMPLOYEE
  // ============================================================

  async me() {
    const { data } = await api.get<Employee>("/employees/me");

    return data;
  },

  // ============================================================
  // UPDATE MY CONTACT DETAILS
  // ============================================================

  async updateMyContactDetails(payload: {
    personalEmail?: string;
    phone?: string;
    alternatePhone?: string;
    maritalStatus?: string;
    bloodGroup?: string;
    addresses: Employee["addresses"];
    emergencyContacts: Employee["emergencyContacts"];
  }) {
    const { data } = await api.put<Employee>(
      "/employees/me/contact-details",
      payload,
    );

    return data;
  },

  // ============================================================
  // CREATE EMPLOYEE
  // ============================================================

  async create(payload: EmployeeCreatePayload) {
    const { data } = await api.post<EmployeeCreateResponse>(
      "/employees",
      payload,
    );

    return data;
  },

  // ============================================================
  // UPDATE EMPLOYEE
  // ============================================================

  async update(
    id: number,

    payload: Partial<EmployeeCreatePayload> & {
      employmentStatus?: string;
    },
  ) {
    const { data } = await api.put<Employee>(`/employees/${id}`, payload);

    return data;
  },

  // ============================================================
  // CHANGE EMPLOYEE STATUS
  // ============================================================

  async changeStatus(id: number, status: string) {
    const { data } = await api.put<Employee>(`/employees/${id}/status`, {
      status,
    });

    return data;
  },

  // ============================================================
  // ARCHIVE / DELETE EMPLOYEE
  // ============================================================

  /**
   * Admin-only delete/archive action.
   *
   * Backend should safely archive the employee
   * instead of physically deleting important
   * payroll/history information.
   */
  async archive(id: number) {
    await api.delete(`/employees/${id}`);
  },

  async unarchive(id: number) {
    return employeeService.changeStatus(id, "UNARCHIVE");
  },

  // ============================================================
  // PROFILE PHOTO
  // ============================================================

  async uploadPhoto(id: number, file: File) {
    const formData = new FormData();

    formData.append("file", file);

    const { data } = await api.post<{
      profilePhoto: string;
    }>(`/employees/${id}/profile-photo`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });

    return data;
  },

  // ============================================================
  // REIMBURSEMENTS
  // ============================================================

  /**
   * Reimbursements for logged-in employee.
   */
  async myReimbursements() {
    const { data } = await api.get<Reimbursement[]>("/reimbursements/me");

    return data;
  },

  /**
   * Reimbursements of a particular employee.
   *
   * Used by HR / Admin / Manager depending
   * on backend permission.
   */
  async reimbursements(employeeId: number) {
    const { data } = await api.get<Reimbursement[]>(
      `/reimbursements/employee/${employeeId}`,
    );

    return data;
  },

  /**
   * Pending reimbursements requiring
   * approval.
   */
  async pendingReimbursements() {
    const { data } = await api.get<Reimbursement[]>("/reimbursements/pending");

    return data;
  },

  /**
   * Submit new reimbursement.
   *
   * Can contain receipt attachment.
   */
  async submitReimbursement(input: EmployeeReimbursementInput) {
    const form = new FormData();

    if (input.employeeId != null) {
      form.append("employeeId", String(input.employeeId));
    }

    form.append("expenseType", input.expenseType);

    form.append("amount", String(input.amount));

    form.append("expenseDate", input.expenseDate);

    if (input.description?.trim()) {
      form.append("description", input.description.trim());
    }

    if (input.receipt) {
      form.append("receipt", input.receipt);
    }

    const { data } = await api.post<Reimbursement>("/reimbursements", form, {
      headers: {
        "Content-Type": "multipart/form-data",
      },

      timeout: 60_000,
    });

    return data;
  },

  /**
   * Approve reimbursement.
   */
  async approveReimbursement(id: number, remarks?: string) {
    const { data } = await api.post<Reimbursement>(
      `/reimbursements/${id}/approve`,
      {
        remarks,
      },
    );

    return data;
  },

  /**
   * Reject reimbursement.
   */
  async rejectReimbursement(id: number, remarks?: string) {
    const { data } = await api.post<Reimbursement>(
      `/reimbursements/${id}/reject`,
      {
        remarks,
      },
    );

    return data;
  },

  /**
   * HR/Admin marks approved reimbursement
   * as paid.
   */
  async markReimbursementPaid(id: number, paymentReference: string) {
    const { data } = await api.post<Reimbursement>(
      `/reimbursements/${id}/mark-paid`,
      {
        paymentReference,
      },
    );

    return data;
  },

  /**
   * Download reimbursement receipt.
   */
  async downloadReimbursementReceipt(id: number) {
    const response = await api.get<Blob>(`/reimbursements/${id}/receipt`, {
      responseType: "blob",
    });

    const url = URL.createObjectURL(response.data);

    const link = document.createElement("a");

    link.href = url;

    link.download = `reimbursement-${id}`;

    link.click();

    URL.revokeObjectURL(url);
  },

  // ============================================================
  // ENCASHMENTS
  // ============================================================

  /**
   * Logged-in employee encashments.
   */
  async myEncashments() {
    const { data } = await api.get<PayrollAdjustment[]>(
      "/payroll-adjustments/me",
    );

    return data;
  },

  /**
   * All encashment requests for HR/Admin approval queue.
   */
  async allEncashments() {
    const { data } = await api.get<PayrollAdjustment[]>("/payroll-adjustments");

    return data;
  },

  /**
   * Encashments for particular employee.
   */
  async encashments(employeeId: number) {
    const { data } = await api.get<PayrollAdjustment[]>(
      `/payroll-adjustments/employee/${employeeId}`,
    );

    return data;
  },

  /**
   * Create:
   *
   * LEAVE_ENCASHMENT
   *
   * or
   *
   * BONUS_ENCASHMENT
   */
  async createEncashment(input: EmployeeEncashmentInput) {
    const { data } = await api.post<PayrollAdjustment>(
      "/payroll-adjustments",
      input,
    );

    return data;
  },

  /**
   * Convenience method for
   * Leave Encashment.
   */
  async createLeaveEncashment(
    input: Omit<EmployeeEncashmentInput, "adjustmentType">,
  ) {
    return employeeService.createEncashment({
      ...input,

      adjustmentType: "LEAVE_ENCASHMENT",
    });
  },

  /**
   * Convenience method for
   * Bonus Encashment.
   */
  async createBonusEncashment(
    input: Omit<EmployeeEncashmentInput, "adjustmentType">,
  ) {
    return employeeService.createEncashment({
      ...input,

      adjustmentType: "BONUS_ENCASHMENT",
    });
  },

  /**
   * Update pending encashment.
   */
  async updateEncashment(
    id: number,

    input: EmployeeEncashmentInput,
  ) {
    const { data } = await api.put<PayrollAdjustment>(
      `/payroll-adjustments/${id}`,
      input,
    );

    return data;
  },

  /**
   * Delete encashment.
   */
  async deleteEncashment(id: number) {
    await api.delete(`/payroll-adjustments/${id}`);
  },

  /**
   * Approve encashment.
   */
  async approveEncashment(id: number, remarks?: string) {
    const { data } = await api.post<PayrollAdjustment>(
      `/payroll-adjustments/${id}/approve`,
      {
        remarks,
      },
    );

    return data;
  },

  /**
   * Reject encashment.
   */
  async rejectEncashment(id: number, remarks?: string) {
    const { data } = await api.post<PayrollAdjustment>(
      `/payroll-adjustments/${id}/reject`,
      {
        remarks,
      },
    );

    return data;
  },
};
