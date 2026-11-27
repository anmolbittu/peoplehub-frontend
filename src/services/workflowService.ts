import api from "./api";
import type { WorkOption } from "./workManagementApi";

const root = "/work-management/admin/workflow-config";
export type WorkflowRole = {
  code: string;
  label: string;
  can_create: boolean | number;
  can_edit: boolean | number;
};
export type Transition = {
  fromStatusId: number;
  toStatusId: number;
  condition: "ANY" | "AUTHOR" | "ASSIGNEE";
  noteRequired: boolean;
  assigneeRequired: boolean;
  assigneeRole: string | null;
};
export type FieldRule = {
  statusId: number;
  field: string;
  permission: "REQUIRED" | "READ_ONLY";
};
export type WorkflowMatrix = {
  revision: number;
  transitions: Transition[];
  fields: FieldRule[];
};
export type WorkflowMetadata = {
  roles: WorkflowRole[];
  trackers: WorkOption[];
  statuses: WorkOption[];
  fields: string[];
};
export type IssueHistory = {
  id: number;
  actor_name: string;
  event_type: string;
  changes_json: string | Record<string, unknown>;
  note?: string;
  created_at: string;
};

export type IssueWorkflowContext = {
  statuses: WorkOption[];
  fields: Record<string, string>;
  assignees: { id: number; name: string }[];
  noteRequired: boolean;
  assigneeRequired: boolean;
};
export const workflowService = {
  issue: async (id: number, statusId: number) =>
    (
      await api.get<IssueWorkflowContext>(
        `/work-management/issues/${id}/workflow`,
        { params: { statusId } },
      )
    ).data,
  creation: async (project: number, tracker: number, statusId?: number) =>
    (
      await api.get<IssueWorkflowContext>(
        `/work-management/projects/${project}/issue-workflow`,
        { params: { trackerId: tracker, statusId } },
      )
    ).data,
  history: async (id: number) =>
    (await api.get<IssueHistory[]>(`/work-management/issues/${id}/history`))
      .data,
  metadata: async () => (await api.get<WorkflowMetadata>(root)).data,
  load: async (tracker: number, role: string) =>
    (await api.get<WorkflowMatrix>(`${root}/${tracker}/${role}`)).data,
  save: async (tracker: number, role: string, matrix: WorkflowMatrix) =>
    (await api.put<WorkflowMatrix>(`${root}/${tracker}/${role}`, matrix)).data,
  addRole: async (body: {
    code: string;
    label: string;
    canCreate: boolean;
    canEdit: boolean;
  }) => api.post(`${root}/roles`, body),
  initial: async (project: number, tracker: number) =>
    (
      await api.get<WorkOption[]>(
        `/work-management/projects/${project}/initial-statuses`,
        { params: { trackerId: tracker } },
      )
    ).data,
  fields: async (issue: number, status: number) =>
    (
      await api.get<{ fields: Record<string, string> }>(
        `/work-management/issues/${issue}/workflow`,
        { params: { statusId: status } },
      )
    ).data.fields,
};
