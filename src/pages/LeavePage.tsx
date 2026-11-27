import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  CalendarPlus,
  Clock3,
  PlaneTakeoff,
  TimerOff,
} from "lucide-react";
import { ErrorAlert, EmptyState, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import ReportExportButton from "../components/ReportExportButton";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { leaveService } from "../services/leaveService";
import type { LeaveOverview, LeaveType } from "../types";
import { shortDate } from "../utils/format";

const initialForm = {
  leaveTypeId: 0,
  startDate: "",
  endDate: "",
  reason: "",
};

export default function LeavePage() {
  const { user } = useAuth();
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [overview, setOverview] = useState<LeaveOverview | null>(null);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedLeaveType =
    types.find((type) => type.id === form.leaveTypeId) ?? null;

  const load = useCallback(async () => {
    if (!user?.employeeId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [leaveTypes, leaveOverview] = await Promise.all([
        leaveService.types(),
        leaveService.mine(),
      ]);

      setTypes(leaveTypes);
      setOverview(leaveOverview);

      if (leaveTypes[0]) {
        setForm((current) => ({
          ...current,
          leaveTypeId: current.leaveTypeId || leaveTypes[0].id,
        }));
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [user?.employeeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const apply = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await leaveService.apply(form);

      setForm((current) => ({
        ...current,
        startDate: "",
        endDate: "",
        reason: "",
      }));

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  if (!user?.employeeId) {
    return (
      <>
        <PageHeader title="Leave" />
        <EmptyState
          title="No employee profile linked"
          description="This system account is not linked to an employee self-service profile. Create or link an employee account to use personal leave."
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="My leave"
        description="Check balances, apply for time off and track manager or Admin approval."
        actions={<ReportExportButton type="LEAVE" />}
      />

      <ErrorAlert message={error} />

      {loading ? (
        <LoadingBlock label="Loading leave information…" />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[390px_1fr]">
          <div className="space-y-6">
            <form onSubmit={apply} className="card p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-violet-100 p-3 text-violet-600">
                  <CalendarPlus />
                </div>
                <div>
                  <h2 className="font-bold">Apply for leave</h2>
                  <p className="text-xs text-slate-500">
                    Manager approval or Admin fallback
                  </p>
                </div>
              </div>

              <label className="label mt-5" htmlFor="leaveType">
                Leave type
              </label>
              <select
                id="leaveType"
                className="select"
                value={form.leaveTypeId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    leaveTypeId: Number(event.target.value),
                  }))
                }
              >
                {types.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>

              {selectedLeaveType && (
                <div
                  className={`mt-3 rounded-2xl border px-4 py-3 text-sm ${
                    selectedLeaveType.paid
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {selectedLeaveType.paid ? (
                      <BadgeCheck size={17} className="mt-0.5 shrink-0" />
                    ) : (
                      <TimerOff size={17} className="mt-0.5 shrink-0" />
                    )}
                    <div>
                      <b>
                        {selectedLeaveType.paid
                          ? "Paid leave"
                          : "Unpaid / LOP leave"}
                      </b>
                      <p className="mt-1 text-xs leading-5">
                        {selectedLeaveType.paid
                          ? "After final manager or Admin approval, scheduled leave hours are paid and do not create LOP."
                          : "After final approval, the leave days remain unpaid and are counted in LOP days/hours."}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="leaveStart">
                    From
                  </label>
                  <input
                    id="leaveStart"
                    required
                    type="date"
                    className="input"
                    value={form.startDate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        startDate: event.target.value,
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="label" htmlFor="leaveEnd">
                    To
                  </label>
                  <input
                    id="leaveEnd"
                    required
                    type="date"
                    className="input"
                    value={form.endDate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        endDate: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <label className="label mt-4" htmlFor="leaveReason">
                Reason
              </label>
              <textarea
                id="leaveReason"
                required
                className="input min-h-28 resize-y"
                value={form.reason}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    reason: event.target.value,
                  }))
                }
                placeholder="Briefly explain why you need leave"
              />

              <button disabled={saving} className="btn-primary mt-5 w-full">
                <PlaneTakeoff size={16} />
                {saving ? "Submitting…" : "Submit request"}
              </button>
            </form>

            {overview?.lopSummary && (
              <section className="card p-6">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-amber-100 p-3 text-amber-700">
                    <Clock3 />
                  </div>
                  <div>
                    <h2 className="font-bold">LOP & paid-hours summary</h2>
                    <p className="text-xs text-slate-500">
                      Current month through{" "}
                      {shortDate(overview.lopSummary.throughDate)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <LopMetric
                    label="Working days"
                    value={overview.lopSummary.workingDays}
                  />
                  <LopMetric
                    label="Eligible days"
                    value={overview.lopSummary.eligibleDays}
                  />
                  <LopMetric
                    label="Paid leave days"
                    value={overview.lopSummary.paidLeaveDays}
                    tone="good"
                  />
                  <LopMetric
                    label="LOP days"
                    value={overview.lopSummary.lopDays}
                    tone="bad"
                  />
                  <LopMetric
                    label="Paid hours"
                    value={overview.lopSummary.paidHours}
                    suffix=" hrs"
                    tone="good"
                  />
                  <LopMetric
                    label="LOP hours"
                    value={overview.lopSummary.lopHours}
                    suffix=" hrs"
                    tone="bad"
                  />
                  <LopMetric
                    label="Worked hours"
                    value={overview.lopSummary.workedHours}
                    suffix=" hrs"
                  />
                  <LopMetric
                    label="Overtime"
                    value={overview.lopSummary.overtimeHours}
                    suffix=" hrs"
                  />
                </div>

                <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
                  Daily schedule:{" "}
                  <b>{overview.lopSummary.dailyScheduledHours} hrs</b>
                  {" · "}
                  Monthly scheduled:{" "}
                  <b>{overview.lopSummary.scheduledHours} hrs</b>
                  {" · "}
                  Paid leave: <b>{overview.lopSummary.paidLeaveHours} hrs</b>.
                  Extra hours are recorded as overtime information only and do
                  not increase regular salary.
                </div>
              </section>
            )}

            <section className="card p-6">
              <h2 className="font-bold">Leave balances</h2>

              <div className="mt-4 space-y-4">
                {overview?.balances?.length ? (
                  overview.balances.map((balance) => {
                    const percent = balance.totalAllocated
                      ? Math.max(
                          0,
                          Math.min(
                            100,
                            (balance.remaining / balance.totalAllocated) * 100,
                          ),
                        )
                      : 0;

                    return (
                      <div
                        key={balance.id}
                        className="rounded-2xl bg-slate-50 p-4"
                      >
                        <div className="flex justify-between gap-4">
                          <span className="font-semibold text-slate-700">
                            {balance.leaveType}
                          </span>
                          <b className="text-slate-900">
                            {balance.remaining} days
                          </b>
                        </div>

                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500"
                            style={{ width: `${percent}%` }}
                          />
                        </div>

                        <div className="mt-2 text-xs text-slate-400">
                          {balance.used} used of {balance.totalAllocated}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-slate-500">
                    No leave balances found.
                  </p>
                )}
              </div>
            </section>
          </div>

          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 p-5">
              <h2 className="font-bold">Leave history</h2>
              <p className="mt-1 text-sm text-slate-500">
                Track approval state and past requests.
              </p>
            </div>

            {overview?.requests?.length ? (
              <div className="divide-y divide-slate-100">
                {overview.requests.map((request) => (
                  <article
                    key={request.id}
                    className="p-5 transition hover:bg-slate-50/60"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-800">
                          {request.leaveType}
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                          {shortDate(request.startDate)} →{" "}
                          {shortDate(request.endDate)} · {request.totalDays}{" "}
                          working days
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <StatusBadge status={request.status} />
                        {request.status === "APPROVED" && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                              request.paidLeave
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {request.paidLeave
                              ? "PAID · NO LOP"
                              : `LOP ${request.lopDays}d / ${request.lopHours}h`}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-6 text-slate-600">
                      {request.reason}
                    </p>

                    {request.approvalRemarks && (
                      <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
                        <b className="text-slate-700">Approval remarks:</b>{" "}
                        {request.approvalRemarks}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-6">
                <EmptyState
                  title="No leave requests yet"
                  description="Your submitted leave requests will appear here."
                />
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function LopMetric({
  label,
  value,
  suffix = "",
  tone = "neutral",
}: {
  label: string;
  value: number;
  suffix?: string;
  tone?: "neutral" | "good" | "bad";
}) {
  const toneClass =
    tone === "good"
      ? "bg-emerald-50 text-emerald-700"
      : tone === "bad"
        ? "bg-amber-50 text-amber-800"
        : "bg-slate-50 text-slate-800";

  return (
    <div className={`rounded-2xl p-3 ${toneClass}`}>
      <p className="text-[11px] font-black uppercase tracking-wide opacity-70">
        {label}
      </p>
      <p className="mt-1 text-lg font-black">
        {value}
        {suffix}
      </p>
    </div>
  );
}
