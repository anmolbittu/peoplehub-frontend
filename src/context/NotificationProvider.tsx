import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { notificationService } from "../services/notificationService";

import { logger } from "../services/logger";

import type { NotificationItem } from "../types";
import { useSelectedCompany } from "./SelectedCompany";
import { useAuth } from "./AuthContext";

interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  refresh: () => Promise<void>;
  markRead: (id: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined,
);

const ACCESS_TOKEN_KEY = "peoplehub_token";

export function NotificationProvider({ children }: { children: ReactNode }) {
  const selectedCompany = useSelectedCompany();
  const selectedCompanySlug = selectedCompany?.slug ?? null;
  const { accountScope } = useAuth();
  const isPlatformWithoutCompany = Boolean(
    accountScope?.platformAdmin && !selectedCompanySlug,
  );

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const refresh = useCallback(async () => {
    if (isPlatformWithoutCompany) {
      setNotifications([]);
      return;
    }
    try {
      const result = await notificationService.list();

      setNotifications(result);
    } catch (error) {
      logger.warn("NOTIFICATION", "Unable to refresh notifications", {
        error: String(error),
      });
    }
  }, [isPlatformWithoutCompany, selectedCompanySlug]);

  const markRead = useCallback(
    async (id: number) => {
      await notificationService.read(id);

      await refresh();
    },
    [refresh],
  );

  useEffect(() => {
    if (isPlatformWithoutCompany) {
      setNotifications([]);
      return;
    }
    void refresh();

    /*
     * Polling fallback.
     *
     * Even if SSE fails,
     * notifications still update.
     */
    const polling = window.setInterval(() => {
      void refresh();
    }, 30_000);

    const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);

    let cancelled = false;

    let controller: AbortController | null = null;

    /*
     * Native EventSource cannot add
     * Authorization header.
     *
     * Therefore use authenticated fetch
     * for the SSE stream.
     */
    const connectStream = async () => {
      if (!accessToken) {
        return;
      }

      controller = new AbortController();

      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/notifications/stream`,
          {
            method: "GET",

            headers: {
              Authorization: `Bearer ${accessToken}`,

              Accept: "text/event-stream",
              ...(selectedCompanySlug
                ? { "X-Company-Slug": selectedCompanySlug }
                : {}),
            },

            signal: controller.signal,
          },
        );

        if (!response.ok || !response.body) {
          logger.warn(
            "NOTIFICATION",
            "Realtime notification stream unavailable",
            {
              status: response.status,
            },
          );

          return;
        }

        const reader = response.body.getReader();

        const decoder = new TextDecoder();

        let buffer = "";

        while (!cancelled) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          buffer += decoder.decode(value, {
            stream: true,
          });

          /*
           * SSE events end with blank line.
           */
          const events = buffer.split("\n\n");

          buffer = events.pop() ?? "";

          for (const event of events) {
            if (event.includes("event:notification")) {
              void refresh();
            }
          }
        }
      } catch (error) {
        if (!cancelled) {
          logger.warn(
            "NOTIFICATION",
            "Realtime notification stream disconnected",
            {
              error: String(error),
            },
          );
        }
      }
    };

    void connectStream();

    return () => {
      cancelled = true;

      controller?.abort();

      window.clearInterval(polling);
    };
  }, [refresh, selectedCompanySlug, isPlatformWithoutCompany]);

  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length;

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      refresh,
      markRead,
    }),
    [notifications, unreadCount, refresh, markRead],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications must be used inside NotificationProvider",
    );
  }

  return context;
}
