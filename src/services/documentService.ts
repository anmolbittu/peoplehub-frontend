import api from "./api";
import type { DocumentType, EmployeeDocument } from "../types";

export const documentService = {
  async types() {
    const { data } = await api.get<DocumentType[]>("/documents/types");
    return data;
  },

  async mine() {
    const { data } = await api.get<EmployeeDocument[]>("/documents/me");
    return data;
  },

  async forEmployee(employeeId: number) {
    const { data } = await api.get<EmployeeDocument[]>(
      `/documents/employee/${employeeId}`,
    );
    return data;
  },

  async upload(
    employeeId: number,
    input: {
      documentTypeId: number;
      documentName?: string;
      documentNumber?: string;
      expiryDate?: string;
      file: File;
    },
  ) {
    const form = new FormData();
    form.append("documentTypeId", String(input.documentTypeId));
    if (input.documentName) form.append("documentName", input.documentName);
    if (input.documentNumber)
      form.append("documentNumber", input.documentNumber);
    if (input.expiryDate) form.append("expiryDate", input.expiryDate);
    form.append("file", input.file);

    const { data } = await api.post<EmployeeDocument>(
      `/documents/employee/${employeeId}`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60_000,
      },
    );
    return data;
  },

  async remove(documentId: number) {
    await api.delete(`/documents/${documentId}`);
  },

  async download(documentId: number, fileName: string) {
    const response = await api.get<Blob>(`/documents/${documentId}/download`, {
      responseType: "blob",
    });

    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Give the browser time to begin saving before invalidating the blob URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
};
