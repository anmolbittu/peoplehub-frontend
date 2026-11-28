import api from "./api";
export interface JobRole {
  id: number;
  designationId: number;
  designationName: string;
  departmentId: number | null;
  departmentName: string | null;
  roleCode: string;
  roleName: string;
  responsibilities: string | null;
  status: string;
}
export interface JobRoleInput {
  designationId: number;
  roleCode: string;
  roleName: string;
  responsibilities: string;
  reactivate?: boolean;
}
export const jobRoleService = {
  async list() {
    return (await api.get<JobRole[]>("/designations/job-roles")).data;
  },
  async create(input: JobRoleInput) {
    return (await api.post<JobRole>("/designations/job-roles", input)).data;
  },
  async update(id: number, input: JobRoleInput) {
    return (await api.put<JobRole>(`/designations/job-roles/${id}`, input))
      .data;
  },
  async deactivate(id: number) {
    await api.delete(`/designations/job-roles/${id}`);
  },
};
