import api from "./api";
import type { PerformanceReview } from "../types";

export interface PerformanceReviewPayload {
  employeeId: number;
  cycleId?: number | null;
  reviewPeriod: string;
  rating?: number;
  strengths?: string;
  improvements?: string;
  goals?: string;
  comments?: string;
  reviewDate?: string;
}

export interface SelfReviewPayload {
  selfRating?: number | null;
  selfComments?: string;
}

export interface ManagerReviewPayload {
  managerRating?: number | null;
  strengths?: string;
  improvements?: string;
  managerComments?: string;
  promotionRecommended?: boolean;
  suggestedDesignation?: string;
  incrementPercentage?: number | null;
  trainingNeeds?: string;
}

export interface HrFinalizePayload {
  finalRating?: number | null;
  hrComments?: string;
}

export interface PerformanceHistoryFilters {
  cycleId?: number | null;
  departmentId?: number | null;
  employeeId?: number | null;
  status?: string;
  search?: string;
}

export const performanceService = {
  /** Legacy endpoint retained for compatibility. */
  async create(payload: PerformanceReviewPayload) {
    const { data } = await api.post<PerformanceReview>("/performance", payload);

    return data;
  },

  async submitSelfReview(cycleId: number, payload: SelfReviewPayload) {
    const { data } = await api.put<PerformanceReview>(
      `/performance/cycles/${cycleId}/self-review`,
      payload,
    );

    return data;
  },

  async submitManagerReview(
    employeeId: number,
    cycleId: number,
    payload: ManagerReviewPayload,
  ) {
    const { data } = await api.put<PerformanceReview>(
      `/performance/employee/${employeeId}/cycles/${cycleId}/manager-review`,
      payload,
    );

    return data;
  },

  async finalize(
    employeeId: number,
    cycleId: number,
    payload: HrFinalizePayload,
  ) {
    const { data } = await api.put<PerformanceReview>(
      `/performance/employee/${employeeId}/cycles/${cycleId}/finalize`,
      payload,
    );

    return data;
  },

  async unlock(reviewId: number) {
    const { data } = await api.put<PerformanceReview>(
      `/performance/${reviewId}/unlock`,
    );

    return data;
  },

  async mine() {
    const { data } = await api.get<PerformanceReview[]>("/performance/me");

    return data;
  },

  async forEmployee(employeeId: number) {
    const { data } = await api.get<PerformanceReview[]>(
      `/performance/employee/${employeeId}`,
    );

    return data;
  },

  async history(filters: PerformanceHistoryFilters) {
    const { data } = await api.get<PerformanceReview[]>(
      "/performance/history",
      {
        params: {
          cycleId: filters.cycleId || undefined,
          departmentId: filters.departmentId || undefined,
          employeeId: filters.employeeId || undefined,
          status: filters.status || undefined,
          search: filters.search || undefined,
        },
      },
    );

    return data;
  },
};
