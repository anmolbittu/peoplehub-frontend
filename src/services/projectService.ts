import api from "./api";
import type { Project, ProjectTask, Timesheet } from "../types";

export const projectService = {
  async list() {
    const { data } = await api.get<Project[]>("/projects");
    return data;
  },

  async get(projectId: number) {
    const { data } = await api.get<Project>(`/projects/${projectId}`);
    return data;
  },

  async create(payload: {
    projectCode: string;
    projectName: string;
    description?: string;
    clientName?: string;
    teamId?: number;
    managerId?: number | null;
    startDate: string;
    endDate?: string;
    status?: string;
    priority?: string;
    budget?: number;
    parentProjectId?: number | null;
    projectType?: string;
    modules?: string[];
  }) {
    const { data } = await api.post<Project>("/projects", payload);
    return data;
  },

  async update(
    projectId: number,
    payload: {
      projectCode: string;
      projectName: string;
      description?: string;
      clientName?: string;
      teamId?: number;
      managerId?: number | null;
      startDate: string;
      endDate?: string;
      priority?: string;
      budget?: number;
    },
  ) {
    const { data } = await api.put<Project>(`/projects/${projectId}`, payload);
    return data;
  },

  async updateStatus(projectId: number, status: string) {
    const { data } = await api.put<Project>(`/projects/${projectId}/status`, {
      status,
    });
    return data;
  },

  async remove(projectId: number) {
    await api.delete(`/projects/${projectId}`);
  },

  async addMember(
    projectId: number,
    payload: {
      employeeId: number;
      projectRole?: string;
      allocationPercentage?: number;
      startDate?: string;
      endDate?: string;
    },
  ) {
    const { data } = await api.post<Project>(
      `/projects/${projectId}/members`,
      payload,
    );
    return data;
  },

  async assignRoles(projectId: number, employeeId: number, roles: string[]) {
    const { data } = await api.put<Project>(
      `/projects/${projectId}/members/${employeeId}/roles`,
      { roles },
    );
    return data;
  },

  async removeMember(projectId: number, employeeId: number) {
    await api.delete(`/projects/${projectId}/members/${employeeId}`);
  },

  async createTask(payload: {
    projectId: number;
    assignedToId?: number | null;
    title: string;
    description?: string;
    priority?: string;
    startDate?: string;
    dueDate?: string;
    estimatedHours?: number;
  }) {
    const { data } = await api.post<ProjectTask>("/projects/tasks", payload);
    return data;
  },

  async projectTasks(projectId: number) {
    const { data } = await api.get<ProjectTask[]>(
      `/projects/${projectId}/tasks`,
    );
    return data;
  },

  async myTasks() {
    const { data } = await api.get<ProjectTask[]>("/projects/tasks/me");
    return data;
  },

  async managedTasks() {
    const { data } = await api.get<ProjectTask[]>("/projects/tasks/managed");
    return data;
  },

  async updateTaskStatus(taskId: number, status: string) {
    const { data } = await api.put<ProjectTask>(
      `/projects/tasks/${taskId}/status`,
      { status },
    );
    return data;
  },

  async submitTimesheet(payload: {
    projectId: number;
    taskId?: number | null;
    workDate: string;
    hours: number;
    description?: string;
  }) {
    const { data } = await api.post<Timesheet>("/projects/timesheets", payload);
    return data;
  },

  async myTimesheets() {
    const { data } = await api.get<Timesheet[]>("/projects/timesheets/me");
    return data;
  },

  async projectTimesheets(projectId: number) {
    const { data } = await api.get<Timesheet[]>(
      `/projects/${projectId}/timesheets`,
    );
    return data;
  },

  async pendingTimesheets() {
    const { data } = await api.get<Timesheet[]>("/projects/timesheets/pending");
    return data;
  },

  async approveTimesheet(id: number) {
    const { data } = await api.post<Timesheet>(
      `/projects/timesheets/${id}/approve`,
    );
    return data;
  },

  async rejectTimesheet(id: number, remarks: string) {
    const { data } = await api.post<Timesheet>(
      `/projects/timesheets/${id}/reject`,
      { remarks },
    );
    return data;
  },
};
