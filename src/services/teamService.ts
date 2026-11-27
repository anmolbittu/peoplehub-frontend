import api from "./api";
import type { Team, TeamMemberCandidate, MyTeamMember } from "../types";

export interface TeamInitialMemberPayload {
  employeeId: number;
  teamRole?: string;
  joinedDate?: string;
}

export interface TeamPayload {
  teamCode: string;
  teamName: string;
  description?: string;
  /** Primary/home department. */
  departmentId: number;
  /** Every department participating in the team. Primary is included automatically. */
  departmentIds?: number[];
  managerId?: number | null;
  status?: string;
  initialMembers?: TeamInitialMemberPayload[];
}

export interface TeamUpdatePayload {
  teamCode: string;
  teamName: string;
  description?: string;
  departmentId: number;
  departmentIds?: number[];
  managerId?: number | null;
}

export interface TeamCandidateFilters {
  search?: string;
  designationId?: number | null;
  levelId?: number | null;
  includeCrossDepartment?: boolean;
}

export interface TeamSetupCandidateFilters {
  departmentIds: number[];
  search?: string;
  designationId?: number | null;
  levelId?: number | null;
}

export const teamService = {
  async list() {
    const { data } = await api.get<Team[]>("/teams");
    return data;
  },

  async myMembers() {
    const { data } = await api.get<MyTeamMember[]>("/teams/me/members");
    return data;
  },

  async create(payload: TeamPayload) {
    const { data } = await api.post<Team>("/teams", payload);
    return data;
  },

  async update(teamId: number, payload: TeamUpdatePayload) {
    const { data } = await api.put<Team>(`/teams/${teamId}`, payload);
    return data;
  },

  async updateStatus(teamId: number, status: "ACTIVE" | "INACTIVE") {
    const { data } = await api.put<Team>(`/teams/${teamId}/status`, { status });
    return data;
  },

  async remove(teamId: number) {
    await api.delete(`/teams/${teamId}`);
  },

  /** Candidate lookup before the team exists. */
  async setupCandidates(filters: TeamSetupCandidateFilters) {
    const { data } = await api.post<TeamMemberCandidate[]>(
      "/teams/candidates/search",
      {
        departmentIds: filters.departmentIds,
        search: filters.search || undefined,
        designationId: filters.designationId || undefined,
        levelId: filters.levelId || undefined,
      },
    );
    return data;
  },

  /** Candidate lookup for an already-created team. */
  async candidates(teamId: number, filters: TeamCandidateFilters = {}) {
    const { data } = await api.get<TeamMemberCandidate[]>(
      `/teams/${teamId}/candidates`,
      {
        params: {
          search: filters.search || undefined,
          designationId: filters.designationId || undefined,
          levelId: filters.levelId || undefined,
          includeCrossDepartment: filters.includeCrossDepartment ?? false,
        },
      },
    );

    return data;
  },

  async addMember(teamId: number, payload: TeamInitialMemberPayload) {
    const { data } = await api.post<Team>(`/teams/${teamId}/members`, payload);

    return data;
  },

  async addMembers(teamId: number, members: TeamInitialMemberPayload[]) {
    const { data } = await api.post<Team>(`/teams/${teamId}/members/bulk`, {
      members,
    });
    return data;
  },

  async removeMember(teamId: number, employeeId: number) {
    await api.delete(`/teams/${teamId}/members/${employeeId}`);
  },
};
