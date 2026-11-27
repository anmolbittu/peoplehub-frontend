import api from "./api";

const ROOT = "/work-management";
export type WorkOption = {
  id: number;
  code: string;
  label: string;
  closed?: boolean;
};
export type WorkIssue = {
  id: number;
  subject: string;
  description?: string | null;
  priority: string;
  tracker_name: string;
  status_name: string;
  status_id: number;
  assignee_employee_id?: number | null;
  start_date?: string | null;
  due_date?: string | null;
  done_percent: number;
  version_id?: number | null;
};
export type WorkFullIssue = WorkIssue & {
  can_edit?: boolean;
  field_rules?: Record<string, string>;
  allowed_statuses?: WorkOption[];
  can_delete?: boolean;
  project_id: number;
  tracker_id: number;
  parent_issue_id?: number | null;
  estimated_hours?: number | null;
  reporter_employee_id?: number;
  created_at?: string;
  updated_at?: string;
};
export type WorkVersion = {
  id: number;
  name: string;
  status?: string;
  description?: string | null;
  target_date?: string | null;
};
export type WorkTimeEntry = {
  id: number;
  issue_id: number;
  employee_id: number;
  spent_on: string;
  hours: number;
  activity: string;
  notes?: string | null;
};
export type WorkComment = {
  id: number;
  author_employee_id: number;
  body: string;
  created_at: string;
};
export type WorkAttachment = {
  id: number;
  file_name: string;
  file_size: number;
  content_type: string;
  uploaded_by: number;
  created_at: string;
};
export type WorkActivity = {
  kind: string;
  record_id: number;
  issue_id?: number;
  subject: string;
  description?: string | null;
  occurred_at?: string;
};
export type WorkflowRule = {
  id: number;
  tracker_id: number;
  role_code: string;
  from_status_id: number;
  to_status_id: number;
};
export type IssueForm = {
  transitionNote?: string;
  statusId?: number;
  trackerId: number;
  subject: string;
  description?: string;
  priority: string;
  assigneeEmployeeId?: number | null;
  versionId?: number | null;
  parentIssueId?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  estimatedHours?: number | null;
};
export type ProjectNote = {
  can_manage: boolean | number;
  edited_at?: string;
  editor_name?: string;
  id: number;
  body: string;
  author_name: string;
  created_at: string;
};
export type ProjectFile = {
  can_manage: boolean | number;
  replaced_at?: string;
  replacer_name?: string;
  id: number;
  issue_id: number | null;
  file_name: string;
  file_size: number;
  uploader_name: string;
  created_at: string;
};
export const workManagementApi = {
  editProjectNote: async (id: number, noteId: number, body: string) =>
    api.put(`${ROOT}/projects/${id}/notes/${noteId}`, { body }),
  deleteProjectNote: async (id: number, noteId: number) =>
    api.delete(`${ROOT}/projects/${id}/notes/${noteId}`),
  deleteProjectFile: async (id: number, fileId: number) =>
    api.delete(`${ROOT}/projects/${id}/files/${fileId}`),
  replaceProjectFile: async (id: number, fileId: number, file: File) => {
    const data = new FormData();
    data.append("file", file);
    await api.put(`${ROOT}/projects/${id}/files/${fileId}`, data, {
      headers: { "Content-Type": undefined },
    });
  },
  projectNotes: async (id: number) =>
    (await api.get<ProjectNote[]>(`${ROOT}/projects/${id}/notes`)).data,
  postProjectNote: async (id: number, body: string) =>
    (await api.post(`${ROOT}/projects/${id}/notes`, { body })).data,
  projectFiles: async (id: number) =>
    (await api.get<ProjectFile[]>(`${ROOT}/projects/${id}/files`)).data,
  uploadProjectFile: async (id: number, file: File) => {
    const data = new FormData();
    data.append("file", file);
    await api.post(`${ROOT}/projects/${id}/files`, data, {
      headers: { "Content-Type": undefined },
    });
  },
  downloadProjectFile: async (id: number, fileId: number) =>
    (
      await api.get<Blob>(`${ROOT}/projects/${id}/files/${fileId}`, {
        responseType: "blob",
      })
    ).data,

  issues: async (projectId: number) =>
    (await api.get<WorkIssue[]>(`${ROOT}/projects/${projectId}/issues`)).data,
  issue: async (issueId: number) =>
    (await api.get<WorkFullIssue>(`${ROOT}/issues/${issueId}`)).data,
  subissues: async (issueId: number) =>
    (await api.get<WorkIssue[]>(`${ROOT}/issues/${issueId}/subissues`)).data,
  deleteIssue: async (issueId: number) =>
    (await api.delete(`${ROOT}/issues/${issueId}`)).data,
  createIssue: async (projectId: number, payload: IssueForm) =>
    (
      await api.post<WorkFullIssue>(
        `${ROOT}/projects/${projectId}/issues`,
        payload,
      )
    ).data,
  updateIssue: async (issueId: number, payload: Record<string, unknown>) =>
    (await api.put<WorkFullIssue>(`${ROOT}/issues/${issueId}`, payload)).data,
  changeStatus: async (
    issueId: number,
    statusId: number,
    comment = "",
    assigneeEmployeeId?: number,
  ) =>
    (
      await api.patch(`${ROOT}/issues/${issueId}/status`, {
        statusId,
        comment,
        assigneeEmployeeId,
      })
    ).data,
  trackers: async (projectId: number) =>
    (await api.get<WorkOption[]>(`${ROOT}/projects/${projectId}/trackers`))
      .data,
  statuses: async (projectId: number) =>
    (await api.get<WorkOption[]>(`${ROOT}/projects/${projectId}/statuses`))
      .data,
  versions: async (projectId: number) =>
    (await api.get<WorkVersion[]>(`${ROOT}/projects/${projectId}/versions`))
      .data,
  createVersion: async (
    projectId: number,
    name: string,
    targetDate: string,
    description = "",
  ) =>
    (
      await api.post(`${ROOT}/projects/${projectId}/versions`, {
        name,
        targetDate: targetDate || null,
        description,
      })
    ).data,
  gantt: async (projectId: number) =>
    (await api.get<WorkIssue[]>(`${ROOT}/projects/${projectId}/gantt`)).data,
  activity: async (projectId: number) =>
    (await api.get<WorkActivity[]>(`${ROOT}/projects/${projectId}/activity`))
      .data,
  wiki: async (projectId: number) =>
    (
      await api.get<{ slug: string; title: string; revision: number }[]>(
        `${ROOT}/projects/${projectId}/wiki`,
      )
    ).data,
  wikiPage: async (projectId: number, slug: string) =>
    (
      await api.get<{
        slug: string;
        title: string;
        content: string;
        revision: number;
      }>(`${ROOT}/projects/${projectId}/wiki/${slug}`)
    ).data,
  saveWiki: async (
    projectId: number,
    slug: string,
    title: string,
    content: string,
  ) =>
    (
      await api.put(`${ROOT}/projects/${projectId}/wiki/${slug}`, {
        title,
        content,
      })
    ).data,
  comments: async (issueId: number) =>
    (await api.get<WorkComment[]>(`${ROOT}/issues/${issueId}/comments`)).data,
  comment: async (issueId: number, body: string) =>
    (await api.post(`${ROOT}/issues/${issueId}/comments`, { body })).data,
  timeEntries: async (issueId: number) =>
    (await api.get<WorkTimeEntry[]>(`${ROOT}/issues/${issueId}/time`)).data,
  projectTime: async (projectId: number) =>
    (await api.get<WorkTimeEntry[]>(`${ROOT}/projects/${projectId}/time`)).data,
  logTime: async (
    issueId: number,
    spentOn: string,
    hours: number,
    activity: string,
    notes: string,
  ) =>
    (
      await api.post(`${ROOT}/issues/${issueId}/time`, {
        spentOn,
        hours,
        activity,
        notes,
      })
    ).data,
  dependencies: async (projectId: number) =>
    (
      await api.get<{ blocker_issue_id: number; blocked_issue_id: number }[]>(
        `${ROOT}/projects/${projectId}/dependencies`,
      )
    ).data,
  addDependency: async (issueId: number, blockerIssueId: number) =>
    (
      await api.post(`${ROOT}/issues/${issueId}/dependencies`, {
        blockerIssueId,
      })
    ).data,
  attachments: async (issueId: number) =>
    (await api.get<WorkAttachment[]>(`${ROOT}/issues/${issueId}/attachments`))
      .data,
  uploadAttachment: async (issueId: number, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return (
      await api.post(`${ROOT}/issues/${issueId}/attachments`, body, {
        headers: { "Content-Type": undefined },
      })
    ).data;
  },
  downloadAttachment: async (issueId: number, attachmentId: number) =>
    (
      await api.get<Blob>(
        `${ROOT}/issues/${issueId}/attachments/${attachmentId}`,
        { responseType: "blob" },
      )
    ).data,
  deleteAttachment: async (issueId: number, attachmentId: number) =>
    (await api.delete(`${ROOT}/issues/${issueId}/attachments/${attachmentId}`))
      .data,
  workflowRules: async () =>
    (await api.get<WorkflowRule[]>(`${ROOT}/admin/workflows`)).data,
  addWorkflow: async (payload: {
    trackerId: number;
    roleCode: string;
    fromStatusId: number;
    toStatusId: number;
  }) => (await api.post(`${ROOT}/admin/workflows`, payload)).data,
  removeWorkflow: async (ruleId: number) =>
    (await api.delete(`${ROOT}/admin/workflows/${ruleId}`)).data,
  addStatus: async (code: string, label: string, closed: boolean) =>
    (await api.post(`${ROOT}/admin/statuses`, { code, label, closed })).data,
  addTracker: async (code: string, label: string) =>
    (await api.post(`${ROOT}/admin/trackers`, { code, label })).data,
};
// Company-scoped portfolio reads. Never fetch every project in a browser loop.
export type PortfolioPage<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
};
export type PortfolioIssue = {
  id: number;
  project_id: number;
  project_name: string;
  project_code: string;
  subject: string;
  tracker_name: string;
  status_name: string;
  priority: string;
  is_closed: boolean | number;
  assignee_employee_id: number | null;
  reporter_employee_id: number;
  start_date?: string | null;
  due_date?: string | null;
  done_percent: number;
  updated_at?: string;
};
export type PortfolioTime = {
  id: number;
  issue_id: number;
  project_id: number;
  project_name: string;
  subject: string;
  employee_id: number;
  spent_on: string;
  hours: number;
  activity: string;
  notes?: string | null;
};
export type PortfolioActivity = {
  kind: "ISSUE" | "COMMENT";
  issue_id: number;
  project_id: number;
  project_name: string;
  subject: string;
  occurred_at: string;
};
export type PortfolioWiki = {
  id: number;
  project_id: number;
  project_name: string;
  slug: string;
  title: string;
  revision: number;
  updated_at: string;
};
export const workPortfolioApi = {
  issues: async (params: {
    page?: number;
    size?: number;
    q?: string;
    scope?: "all" | "mine" | "reported";
    state?: "all" | "open" | "closed" | "overdue";
  }) =>
    (
      await api.get<PortfolioPage<PortfolioIssue>>(`${ROOT}/portfolio/issues`, {
        params,
      })
    ).data,
  time: async (page = 0) =>
    (
      await api.get<PortfolioPage<PortfolioTime>>(`${ROOT}/portfolio/time`, {
        params: { page },
      })
    ).data,
  activity: async (page = 0) =>
    (
      await api.get<PortfolioPage<PortfolioActivity>>(
        `${ROOT}/portfolio/activity`,
        { params: { page } },
      )
    ).data,
  wiki: async (page = 0) =>
    (
      await api.get<PortfolioPage<PortfolioWiki>>(`${ROOT}/portfolio/wiki`, {
        params: { page },
      })
    ).data,
};
