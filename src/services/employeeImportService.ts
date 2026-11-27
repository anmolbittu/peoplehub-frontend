import api from "./api";

export interface EmployeeImportRowPreview {
  rowNumber: number;
  fullName: string;
  officialEmail: string;
  role: string;
  department: string;
  designation: string;
  reportingManagerEmail?: string | null;
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface EmployeeImportPreview {
  sheetName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  managerRows: number;
  hrRows: number;
  employeeRows: number;
  adminRows: number;
  rows: EmployeeImportRowPreview[];
}

export interface EmployeeImportResultRow {
  rowNumber: number;
  fullName: string;
  officialEmail: string;
  personalEmail?: string | null;
  employeeCode?: string | null;
  loginId?: string | null;
  temporaryPassword?: string | null;
  officialEmailStatus?: string | null;
  personalEmailStatus?: string | null;
  status: "IMPORTED" | "FAILED" | "SKIPPED" | string;
  message: string;
}

export interface EmployeeImportResult {
  totalRows: number;
  importedRows: number;
  failedRows: number;
  rows: EmployeeImportResultRow[];
}

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

export const employeeImportService = {
  async downloadTemplate() {
    const response = await api.get<Blob>("/employee-import/template", {
      responseType: "blob",
    });
    saveBlob(response.data, "Iiiqbets_Employee_Import_Example.xlsx");
  },

  async preview(file: File) {
    const form = new FormData();
    form.append("file", file);

    const { data } = await api.post<EmployeeImportPreview>(
      "/employee-import/preview",
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120_000,
      },
    );

    return data;
  },

  async execute(file: File, skipInvalidRows: boolean) {
    const form = new FormData();
    form.append("file", file);
    form.append("skipInvalidRows", String(skipInvalidRows));

    const { data } = await api.post<EmployeeImportResult>(
      "/employee-import/execute",
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 180_000,
      },
    );

    return data;
  },
};
