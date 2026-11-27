import api from "./api";
import type { Reimbursement } from "../types";

export const reimbursementService = {
  async mine() {
    const { data } = await api.get<Reimbursement[]>("/reimbursements/me");
    return data;
  },

  async forEmployee(employeeId: number) {
    const { data } = await api.get<Reimbursement[]>(
      `/reimbursements/employee/${employeeId}`,
    );
    return data;
  },

  async pending() {
    const { data } = await api.get<Reimbursement[]>("/reimbursements/pending");
    return data;
  },

  async submit(input: {
    employeeId?: number;
    expenseType: string;
    amount: number;
    expenseDate: string;
    description?: string;
    receipt?: File | null;
  }) {
    const form = new FormData();
    if (input.employeeId != null)
      form.append("employeeId", String(input.employeeId));
    form.append("expenseType", input.expenseType);
    form.append("amount", String(input.amount));
    form.append("expenseDate", input.expenseDate);
    if (input.description) form.append("description", input.description);
    if (input.receipt) form.append("receipt", input.receipt);

    const { data } = await api.post<Reimbursement>("/reimbursements", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
    });
    return data;
  },

  async approve(id: number, remarks?: string) {
    const { data } = await api.post<Reimbursement>(
      `/reimbursements/${id}/approve`,
      { remarks },
    );
    return data;
  },

  async reject(id: number, remarks?: string) {
    const { data } = await api.post<Reimbursement>(
      `/reimbursements/${id}/reject`,
      { remarks },
    );
    return data;
  },

  async markPaid(id: number, paymentReference: string) {
    const { data } = await api.post<Reimbursement>(
      `/reimbursements/${id}/mark-paid`,
      {
        paymentReference,
      },
    );
    return data;
  },

  async downloadReceipt(id: number) {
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
};
