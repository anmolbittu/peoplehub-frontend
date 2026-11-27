import api from "./api";

export type DraftSection =
  | "PERSONAL"
  | "CONTACT"
  | "WORK"
  | "BANK"
  | "PF_TAX"
  | "SALARY"
  | "PREVIOUS_TAX"
  | "DOCUMENTS";
export interface EmployeeDraft {
  id: string;
  section: DraftSection;
  completedSections: DraftSection[];
  payload: Record<string, unknown>;
}
export const employeeDraftService = {
  create: async () => (await api.post<EmployeeDraft>("/employee-drafts")).data,
  list: async () => (await api.get<EmployeeDraft[]>("/employee-drafts")).data,
  get: async (id: string) =>
    (await api.get<EmployeeDraft>(`/employee-drafts/${id}`)).data,
  save: async (
    id: string,
    section: DraftSection,
    payload: Record<string, unknown>,
    complete: boolean,
  ) =>
    (
      await api.put<EmployeeDraft>(`/employee-drafts/${id}`, {
        section,
        complete,
        payload,
      })
    ).data,
  remove: async (id: string) => {
    await api.delete(`/employee-drafts/${id}`);
  },
};
