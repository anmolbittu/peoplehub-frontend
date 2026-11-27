import api from "./api";

export const employeeCodeService = {
  async next(draftId?: string): Promise<string> {
    const response = await api.get<{ employeeCode: string }>(
      "/employees/codes/next",
      {
        params: draftId ? { draftId } : {},
      },
    );
    return response.data.employeeCode;
  },
  async available(code: string, draftId?: string): Promise<boolean> {
    const response = await api.get<{
      employeeCode: string;
      available: boolean;
    }>("/employees/codes/available", {
      params: { code, ...(draftId ? { draftId } : {}) },
    });
    return response.data.available;
  },
};
