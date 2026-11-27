import api from "./api";
import type {
  AccountScope,
  LoginResponse,
  RefreshResponse,
  UserSummary,
} from "../types";

/**
 * Authentication HTTP service.
 *
 * Pages/components never call axios directly for authentication. Keeping all auth
 * calls here makes the flow easier to understand and easier to change later.
 */
export const authService = {
  /** Requires JWT; verifies the user's actual platform record/membership. */
  async accountScope(): Promise<AccountScope> {
    const { data } = await api.get<AccountScope>("/auth/account-scope");
    return data;
  },

  async login(username: string, password: string) {
    const { data } = await api.post<LoginResponse>("/auth/login", {
      username,
      password,
    });

    return data;
  },

  async refresh(refreshToken: string) {
    const { data } = await api.post<RefreshResponse>("/auth/refresh", {
      refreshToken,
    });

    return data;
  },

  async me() {
    const { data } = await api.get<UserSummary>("/auth/me");
    return data;
  },

  async logout(refreshToken?: string | null) {
    const { data } = await api.post<{ message: string }>("/auth/logout", {
      refreshToken: refreshToken ?? null,
    });

    return data;
  },

  async changePassword(
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    const { data } = await api.post<{ message: string }>(
      "/auth/change-password",
      {
        currentPassword,
        newPassword,
        confirmPassword,
      },
    );

    return data;
  },

  async forgotPassword(email: string) {
    const { data } = await api.post<{ message: string }>(
      "/auth/forgot-password",
      { email },
    );

    return data;
  },

  async resetPassword(
    token: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    const { data } = await api.post<{ message: string }>(
      "/auth/reset-password",
      {
        token,
        newPassword,
        confirmPassword,
      },
    );

    return data;
  },
};
