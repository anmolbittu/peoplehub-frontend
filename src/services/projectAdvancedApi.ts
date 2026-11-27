import api from "./api";

const root = "/work-management/advanced";
export type ProjectOption = {
  id: number;
  project_name: string;
  project_code: string;
};
export type ModuleConfig = { module_code: string; enabled: boolean | number };
export type AdvancedProject = {
  id: number;
  project_name: string;
  project_code: string;
  project_type: string;
  parent_project_id: number | null;
  status: string;
};
export type ProjectSettings = {
  project: AdvancedProject;
  modules: ModuleConfig[];
  canManage: boolean;
  types: string[];
  roles: string[];
  subprojects: Array<{
    id: number;
    project_name: string;
    project_code: string;
    status: string;
    project_type: string;
  }>;
};
export type Candidate = {
  id: number;
  employee_code: string;
  employee_name: string;
  department_id: number | null;
  department_name: string | null;
  already_member: boolean | number;
};
export type Member = {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  project_role: string;
  role_codes: string | null;
  is_active: boolean | number;
};
export type Page<T> = { items: T[]; total: number; page: number; size: number };
export type IssueRow = {
  id: number;
  can_edit?: boolean;
  can_delete?: boolean;
  subject: string;
  priority: string;
  tracker_id: number;
  tracker_name: string;
  status_id: number;
  status_name: string;
  closed: boolean | number;
  assignee_employee_id: number | null;
  assignee_name: string | null;
  version_id: number | null;
  version_name: string | null;
  done_percent: number;
  due_date: string | null;
  updated_at: string;
};
export type IssueFilters = {
  search?: string;
  statusId?: number;
  trackerId?: number;
  assigneeId?: number;
  versionId?: number;
  priority?: string;
  includeClosed?: boolean;
  sort?: string;
  page?: number;
  size?: number;
};
export type SavedQuery = {
  id: number;
  title: string;
  filters_json: string;
  is_public: boolean | number;
  owner_user_id: number;
};
const asParams = (obj: Record<string, unknown>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(obj))
    if (value !== undefined && value !== null && value !== "")
      params.set(key, String(value));
  return params;
};
export const projectAdvancedApi = {
  parents: async () =>
    (await api.get<ProjectOption[]>(`${root}/projects/parents`)).data,
  settings: async (pid: number) =>
    (await api.get<ProjectSettings>(`${root}/projects/${pid}/settings`)).data,
  saveSettings: async (
    pid: number,
    body: {
      projectType: string;
      parentProjectId: number | null;
      status: string;
      modules: Record<string, boolean>;
    },
  ) =>
    (await api.put<ProjectSettings>(`${root}/projects/${pid}/settings`, body))
      .data,
  members: async (pid: number) =>
    (await api.get<Member[]>(`${root}/projects/${pid}/members`)).data,
  candidates: async (
    pid: number,
    filters: {
      search?: string;
      departmentIds?: string;
      page: number;
      size: number;
    },
  ) =>
    (
      await api.get<Page<Candidate>>(
        `${root}/projects/${pid}/member-candidates`,
        { params: filters },
      )
    ).data,
  saveMembers: async (
    pid: number,
    assignments: Array<{ employeeId: number; roles: string[] }>,
  ) =>
    (
      await api.post<{ saved: number }>(
        `${root}/projects/${pid}/members/bulk`,
        { assignments },
      )
    ).data,
  issues: async (pid: number, filters: IssueFilters) =>
    (
      await api.get<Page<IssueRow>>(`${root}/projects/${pid}/issues`, {
        params: asParams(filters),
      })
    ).data,
  quickIssue: async (
    issueId: number,
    body: {
      statusId?: number;
      priority?: string;
      assigneeEmployeeId?: number;
      donePercent?: number;
      versionId?: number;
    },
  ) => (await api.patch(`${root}/issues/${issueId}/quick`, body)).data,
  watcherState: async (iid: number) =>
    (
      await api.get<{ watching: boolean; count: number }>(
        `${root}/issues/${iid}/watchers`,
      )
    ).data,
  watch: async (iid: number) =>
    (
      await api.post<{ watching: boolean; count: number }>(
        `${root}/issues/${iid}/watchers`,
      )
    ).data,
  unwatch: async (iid: number) =>
    (
      await api.delete<{ watching: boolean; count: number }>(
        `${root}/issues/${iid}/watchers`,
      )
    ).data,
  copyIssue: async (iid: number) =>
    (
      await api.post<{ id: number; projectId: number }>(
        `${root}/issues/${iid}/copy`,
      )
    ).data,
  queries: async (pid: number) =>
    (await api.get<SavedQuery[]>(`${root}/projects/${pid}/queries`)).data,
  saveQuery: async (
    pid: number,
    body: { title: string; filtersJson: string; isPublic: boolean },
  ) => (await api.post(`${root}/projects/${pid}/queries`, body)).data,
};
