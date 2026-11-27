import { dateTime } from "../utils/format";
import { useCompanyBranding } from "../context/CompanyBrandingContext";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { apiErrorMessage } from "../services/api";
import { notificationService } from "../services/notificationService";
import type { NotificationItem } from "../types";

export default function NotificationsPage() {
  const { brand } = useCompanyBranding();
  const companyName = brand?.companyName ?? "Your company";
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      setNotifications(await notificationService.list());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (id: number) => {
    try {
      await notificationService.read(id);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        description={`${companyName} alerts, leave decisions and account updates.`}
      />

      <ErrorAlert message={error} />

      {loading ? (
        <LoadingBlock label="Loading notifications…" />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description={`New ${companyName} alerts will appear here.`}
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => void markRead(notification.id)}
              className={`card flex w-full items-start gap-4 p-5 text-left transition hover:-translate-y-0.5 ${
                notification.read ? "opacity-70" : "ring-1 ring-violet-100"
              }`}
            >
              <div className="rounded-2xl bg-violet-50 p-3 text-violet-600">
                {notification.read ? (
                  <CheckCheck size={18} />
                ) : (
                  <Bell size={18} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="font-bold text-slate-800">
                  {notification.title}
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {notification.message}
                </p>
                <div className="mt-2 text-xs text-slate-400">
                  {dateTime(notification.createdAt)}
                </div>
              </div>

              {!notification.read && (
                <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-violet-500 ring-4 ring-violet-50" />
              )}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
