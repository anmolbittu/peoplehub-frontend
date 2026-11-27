import { useEffect, useState } from "react";
import { CalendarDays, Megaphone, WalletCards } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelectedCompany } from "../context/SelectedCompany";
import { apiErrorMessage } from "../services/api";
import {
  getDashboardWidgets,
  type DashboardWidgets,
} from "../services/dashboardWidgetsService";
import { money, shortDate } from "../utils/format";
import { ErrorAlert } from "./Feedback";

export function CompanyDashboardWidgets() {
  const company = useSelectedCompany();
  const [data, setData] = useState<DashboardWidgets | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    getDashboardWidgets(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((ex) => {
        if (!controller.signal.aborted) setError(apiErrorMessage(ex));
      });
    return () => controller.abort();
  }, [company?.slug, attempt]);
  const retry = (
    <button
      type="button"
      className="btn-secondary"
      onClick={() => setAttempt((n) => n + 1)}
    >
      Retry
    </button>
  );
  if (error)
    return (
      <div className="mt-6">
        <ErrorAlert message={error} />
        {retry}
      </div>
    );
  if (!data)
    return (
      <p className="mt-6 text-sm text-slate-500" role="status">
        Loading payroll, announcements and holidays…
      </p>
    );
  const payroll = data.payroll.data;
  const latest = payroll?.latest;
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-2">
      <section className="card p-6 xl:col-span-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-lg font-bold">
            <WalletCards size={20} />
            Payroll summary
          </h2>
          {data.payroll.status === "READY" && (
            <Link to="/payroll" className="text-sm font-bold text-violet-600">
              Open payroll
            </Link>
          )}
        </div>
        {data.payroll.status !== "READY" ? (
          <p className="mt-4 text-sm text-slate-500">{data.payroll.message}</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-500">
              Current month net payroll:{" "}
              <b className="text-slate-900 dark:text-white">
                {payroll?.currentMonth
                  ? money(payroll.currentMonth.net)
                  : "No payroll run this month"}
              </b>
            </p>
            <p className="mt-2 text-sm text-slate-500">
              {latest
                ? `Latest run: ${latest.payMonth.slice(0, 7)} · ${latest.status}`
                : "No payroll runs found."}
            </p>
            {latest && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  ["Gross", latest.gross],
                  ["Deductions", latest.deductions],
                  ["Net", latest.net],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-900"
                  >
                    <p className="text-xs font-semibold uppercase text-slate-500">
                      {label}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {money(Number(value))}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
      <section className="card p-6">
        <h2 className="flex items-center gap-3 text-lg font-bold">
          <Megaphone size={20} />
          Announcements
        </h2>
        {data.announcements.status !== "READY" ? (
          <p className="mt-4 text-sm text-slate-500">
            {data.announcements.message}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {(data.announcements.data ?? []).slice(0, 4).map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-500">
                  {item.message}
                </p>
              </article>
            ))}
            {!data.announcements.data?.length && (
              <p className="text-sm text-slate-500">No active announcements.</p>
            )}
          </div>
        )}
      </section>
      <section className="card p-6">
        <h2 className="flex items-center gap-3 text-lg font-bold">
          <CalendarDays size={20} />
          Upcoming holidays
        </h2>
        {data.holidays.status !== "READY" ? (
          <p className="mt-4 text-sm text-slate-500">{data.holidays.message}</p>
        ) : (
          <div className="mt-4 space-y-3">
            {(data.holidays.data ?? []).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <span className="font-semibold">{item.name}</span>
                <span className="text-sm text-slate-500">
                  {shortDate(item.holidayDate)}
                </span>
              </div>
            ))}
            {!data.holidays.data?.length && (
              <p className="text-sm text-slate-500">No upcoming holidays.</p>
            )}
          </div>
        )}
      </section>
      {Object.values(data).some((part) => part.status === "ERROR") && (
        <div className="xl:col-span-2">{retry}</div>
      )}
    </div>
  );
}
