import api from "./api";
import type { PerformanceCycle, PerformanceGoal } from "../types";

export const performanceCycleService = {
  async cycles() {
    const { data } = await api.get<PerformanceCycle[]>("/performance/cycles");
    return data;
  },

  async createCycle(payload: {
    name: string;
    cycleType?: string;
    startDate: string;
    endDate: string;
    selfReviewDeadline?: string;
    managerReviewDeadline?: string;
    status?: string;
  }) {
    const { data } = await api.post<PerformanceCycle>(
      "/performance/cycles",
      payload,
    );
    return data;
  },

  async updateCycleStatus(cycleId: number, status: string) {
    const { data } = await api.put<PerformanceCycle>(
      `/performance/cycles/${cycleId}/status`,
      null,
      { params: { status } },
    );
    return data;
  },

  async createGoal(payload: {
    cycleId: number;
    employeeId: number;
    title: string;
    description?: string;
    metric?: string;
    targetValue?: string;
    weight?: number;
    dueDate?: string;
  }) {
    const { data } = await api.post<PerformanceGoal>(
      "/performance/cycles/goals",
      payload,
    );
    return data;
  },

  async myGoals() {
    const { data } = await api.get<PerformanceGoal[]>(
      "/performance/cycles/goals/me",
    );
    return data;
  },

  async employeeGoals(employeeId: number) {
    const { data } = await api.get<PerformanceGoal[]>(
      `/performance/cycles/goals/employee/${employeeId}`,
    );
    return data;
  },

  async cycleGoals(cycleId: number) {
    const { data } = await api.get<PerformanceGoal[]>(
      `/performance/cycles/${cycleId}/goals`,
    );
    return data;
  },

  async updateProgress(
    goalId: number,
    payload: {
      currentValue?: string;
      progressPercentage?: number;
      status?: string;
    },
  ) {
    const { data } = await api.put<PerformanceGoal>(
      `/performance/cycles/goals/${goalId}/progress`,
      payload,
    );
    return data;
  },
};
