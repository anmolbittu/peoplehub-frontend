import {
  Laptop2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { apiErrorMessage } from "../services/api";
import { sessionService } from "../services/sessionService";
import type { UserSession } from "../types";
import { dateTime } from "../utils/format";

export default function SessionsPage() {
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSessions(await sessionService.list());
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const revoke = async (id: number) => {
    if (!window.confirm("Sign out this session?")) return;
    try {
      await sessionService.revoke(id);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const revokeAll = async () => {
    if (
      !window.confirm(
        "Sign out all active sessions? You may need to sign in again.",
      )
    )
      return;
    try {
      await sessionService.revokeAll();
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Login Sessions"
        description="Review browsers/devices using your account and revoke sessions you no longer trust."
        actions={
          <button
            type="button"
            onClick={() => void revokeAll()}
            className="btn-danger"
          >
            <LogOut size={16} />
            Revoke all
          </button>
        }
      />
      <ErrorAlert message={error} />

      {loading ? (
        <LoadingBlock label="Loading sessions…" />
      ) : sessions.length === 0 ? (
        <EmptyState
          title="No tracked sessions"
          description="New logins after Phase 3 will appear here."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {sessions.map((session) => {
            const mobile =
              session.userAgent?.toLowerCase().includes("mobile") ||
              session.userAgent?.toLowerCase().includes("android") ||
              session.userAgent?.toLowerCase().includes("iphone");
            return (
              <article
                key={session.id}
                className={`card p-5 ${session.current ? "ring-2 ring-emerald-200" : ""}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-3">
                    <div className="phase3-icon">
                      {mobile ? (
                        <Smartphone size={18} />
                      ) : (
                        <Laptop2 size={18} />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-black text-slate-900">
                          {session.deviceLabel || "Unknown device"}
                        </h3>
                        {session.current && (
                          <span className="badge bg-emerald-50 text-emerald-700">
                            <ShieldCheck size={12} className="mr-1" />
                            Current
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        IP {session.ipAddress || "Unknown"}
                      </p>
                    </div>
                  </div>
                  {!session.revoked && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => void revoke(session.id)}
                    >
                      <LogOut size={15} />
                      Revoke
                    </button>
                  )}
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div className="phase3-stat">
                    <span>Last seen</span>
                    <strong>{dateTime(session.lastSeenAt)}</strong>
                  </div>
                  <div className="phase3-stat">
                    <span>Expires</span>
                    <strong>{dateTime(session.expiresAt)}</strong>
                  </div>
                </div>
                {session.revoked && (
                  <div className="mt-4 badge bg-rose-50 text-rose-700">
                    Revoked
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <button
        type="button"
        className="btn-secondary mt-5"
        onClick={() => void load()}
      >
        <RefreshCw size={15} />
        Refresh
      </button>
    </div>
  );
}
