import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { logger } from "./logger";
import { getSelectedCompanySlug } from "../context/SelectedCompany";

export const API_ORIGIN =
  import.meta.env.VITE_API_ORIGIN ?? "http://localhost:8080";

const ACCESS_TOKEN_KEY = "peoplehub_token";
const REFRESH_TOKEN_KEY = "peoplehub_refresh_token";

/**
 * Main API client used by every frontend service.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 20_000,
});

/** A second client is used only for refresh calls to avoid interceptor loops. */
const refreshClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 20_000,
});

interface RetryableConfig extends InternalAxiosRequestConfig {
  _peopleHubRetried?: boolean;
}

let refreshPromise: Promise<string> | null = null;

// Refresh calls bypass the main interceptor to avoid an infinite refresh loop,
// but they still carry a request ID so backend logs remain traceable.
refreshClient.interceptors.request.use((config) => {
  config.headers["X-Request-Id"] = crypto.randomUUID();
  const companyMatch = window.location.hostname
    .toLowerCase()
    .match(/^([a-z0-9-]+)\.localhost$/);
  if (companyMatch) config.headers["X-Company-Slug"] = companyMatch[1];

  return config;
});

api.interceptors.request.use((config) => {
  const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
  const requestId = crypto.randomUUID();
  // Subdomain selects requested tenant; Spring Boot verifies JWT membership.
  const companyMatch = window.location.hostname
    .toLowerCase()
    .match(/^([a-z0-9-]+)\.localhost$/);
  // A Super Admin explicitly chooses a company in the platform UI.
  // The server separately validates their platform privilege and company status.
  const selectedSlug = getSelectedCompanySlug();
  if (selectedSlug) config.headers["X-Company-Slug"] = selectedSlug;
  else if (companyMatch) config.headers["X-Company-Slug"] = companyMatch[1];

  // Send the same request ID to Spring Boot. The backend places it in MDC,
  // includes it in peoplehub.log, and returns it again in X-Request-Id.
  config.headers["X-Request-Id"] = requestId;

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  logger.debug("API", "Request started", {
    requestId,
    method: config.method?.toUpperCase(),
    url: config.url,
  });

  return config;
});

api.interceptors.response.use(
  (response) => {
    logger.info("API", "Request completed", {
      status: response.status,
      url: response.config.url,
      requestId: response.headers["x-request-id"],
    });

    return response;
  },
  async (error: AxiosError) => {
    const status = error.response?.status;
    const originalRequest = error.config as RetryableConfig | undefined;
    const requestUrl = String(originalRequest?.url ?? "");

    logger.error("API", "Request failed", {
      status: status ?? "NETWORK",
      url: requestUrl || "unknown",
      message: apiErrorMessage(error),
      requestId: error.response?.headers?.["x-request-id"],
    });

    const isAuthenticationEndpoint =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/refresh") ||
      requestUrl.includes("/auth/forgot-password") ||
      requestUrl.includes("/auth/reset-password");

    // Access token expired/invalid: try exactly one refresh, then retry the API call.
    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._peopleHubRetried &&
      !isAuthenticationEndpoint
    ) {
      const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

      if (refreshToken) {
        originalRequest._peopleHubRetried = true;

        try {
          const newAccessToken = await refreshAccessToken(refreshToken);
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        } catch (refreshError) {
          logger.warn("AUTH", "Refresh token failed; session will be cleared", {
            message: apiErrorMessage(refreshError),
          });
        }
      }

      window.dispatchEvent(new CustomEvent("peoplehub:unauthorized"));
    }

    return Promise.reject(error);
  },
);

async function refreshAccessToken(refreshToken: string): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post<{ accessToken: string }>("/auth/refresh", { refreshToken })
      .then((response) => {
        localStorage.setItem(ACCESS_TOKEN_KEY, response.data.accessToken);
        logger.info("AUTH", "Access token refreshed");
        return response.data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      { message?: string; detail?: string; error?: string } | undefined;
    const message = data?.message ?? data?.detail ?? data?.error;
    if (error.response?.status === 403) {
      // Make the failing API visible instead of showing a generic page-wide
      // banner. Never display headers, passwords, tokens, or query strings.
      const path = String(error.config?.url ?? "unknown endpoint").split(
        "?",
      )[0];
      const method = (error.config?.method ?? "GET").toUpperCase();
      const explanation =
        message && message !== "Forbidden" ? ` — ${message}` : "";
      return `403 Forbidden: ${method} ${path}${explanation}`;
    }
    return message ?? error.message ?? "The request could not be completed.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unexpected error.";
}

export default api;
