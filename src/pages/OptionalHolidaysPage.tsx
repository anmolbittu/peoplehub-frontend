import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Sparkles,
  XCircle,
} from "lucide-react";
import { ErrorAlert, EmptyState, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { holidayService } from "../services/holidayService";
import {
  optionalHolidayService,
  type OptionalHolidayPolicy,
  type OptionalHolidayOverview,
  type OptionalHolidayRequest,
} from "../services/optionalHolidayService";
import type { Holiday } from "../types";
import { shortDate } from "../utils/format";

const currentYear = new Date().getFullYear();
const initialPolicy: OptionalHolidayPolicy = {
  annualQuota: 2,
  approvalRequired: true,
};
const chip = (s: string) =>
  s === "APPROVED"
    ? "text-emerald-700 bg-emerald-50"
    : s === "PENDING"
      ? "text-amber-700 bg-amber-50"
      : s === "REJECTED"
        ? "text-rose-700 bg-rose-50"
        : "text-slate-600 bg-slate-100";

export default function OptionalHolidaysPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const canApply = Boolean(user?.employeeId);
  const [year, setYear] = useState(currentYear);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [overview, setOverview] = useState<OptionalHolidayOverview | null>(
    null,
  );
  const [policy, setPolicy] = useState<OptionalHolidayPolicy>(initialPolicy);
  const [queue, setQueue] = useState<OptionalHolidayRequest[]>([]);
  const [holidayId, setHolidayId] = useState(0);
  const [reason, setReason] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const results = await Promise.all([
        holidayService.list(year),
        optionalHolidayService.policy(),
        canApply ? optionalHolidayService.mine(year) : Promise.resolve(null),
        canManage ? optionalHolidayService.requests(year) : Promise.resolve([]),
      ]);
      setHolidays(results[0]);
      setPolicy(results[1]);
      setOverview(results[2]);
      setQueue(results[3]);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [year, canApply, canManage]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const choices = useMemo(
    () =>
      holidays.filter(
        (h) =>
          h.status?.toUpperCase() === "ACTIVE" &&
          h.holidayType?.toUpperCase() === "OPTIONAL" &&
          h.holidayDate >= new Date().toISOString().slice(0, 10) &&
          !overview?.requests.some((r) => r.holidayId === h.id),
      ),
    [holidays, overview],
  );

  const execute = async (action: () => Promise<unknown>, message: string) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await action();
      setSuccess(message);
      await reload();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Optional holidays"
        description="Choose restricted holidays from the company calendar. Your balance is separate from casual and earned leave."
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 items-center">
          <CalendarDays size={17} />
          <span className="text-sm font-semibold">Holiday year</span>
          <select
            className="select"
            aria-label="Holiday year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <a className="btn-secondary" href="/holidays">
          View company holiday calendar
        </a>
      </div>
      <ErrorAlert message={error} />
      {success && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700"
        >
          {success}
        </div>
      )}
      {loading ? (
        <LoadingBlock label="Loading optional holidays…" />
      ) : (
        <>
          {canApply && overview && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    label: "Annual quota",
                    number: overview.policy.annualQuota,
                    icon: <Sparkles size={19} />,
                  },
                  {
                    label: "Approved / used",
                    number: overview.used,
                    icon: <CheckCircle2 size={19} />,
                  },
                  {
                    label: "Pending · Remaining",
                    number: `${overview.pending} · ${overview.remaining}`,
                    icon: <Clock3 size={19} />,
                  },
                ].map((c) => (
                  <div className="card p-5" key={c.label}>
                    <div className="flex items-center gap-2 text-slate-500">
                      {c.icon}
                      <span className="text-sm">{c.label}</span>
                    </div>
                    <div className="mt-2 text-3xl font-bold text-slate-900">
                      {c.number}
                    </div>
                  </div>
                ))}
              </div>
              <form
                className="card p-5 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (holidayId)
                    void execute(
                      () => optionalHolidayService.apply(holidayId, reason),
                      "Optional holiday request submitted",
                    ).then(() => {
                      setHolidayId(0);
                      setReason("");
                    });
                }}
              >
                <div>
                  <h2 className="font-bold text-lg">
                    Apply for an optional holiday
                  </h2>
                  <p className="text-sm text-slate-500">
                    {overview.policy.approvalRequired
                      ? "HR/Admin approval required"
                      : "Requests are approved automatically"}
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] items-end">
                  <label className="block text-sm font-medium">
                    Holiday
                    <select
                      required
                      className="select mt-1 w-full"
                      value={holidayId}
                      onChange={(e) => setHolidayId(Number(e.target.value))}
                    >
                      <option value={0}>Choose an optional date</option>
                      {choices.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} — {shortDate(h.holidayDate)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium">
                    Reason (optional)
                    <input
                      className="input mt-1 w-full"
                      maxLength={500}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Personal observance"
                    />
                  </label>
                  <button
                    className="btn-primary"
                    disabled={saving || !holidayId || overview.remaining <= 0}
                  >
                    {saving ? "Saving…" : "Apply"}
                  </button>
                </div>
                {!choices.length && (
                  <p className="text-sm text-slate-500">
                    No available optional holidays for {year}. Ask HR to add
                    OPTIONAL dates under Holidays.
                  </p>
                )}
              </form>
              <section className="card p-5 space-y-3">
                <h2 className="font-bold text-lg">
                  My optional holiday requests
                </h2>
                {!overview.requests.length ? (
                  <EmptyState
                    title="No requests"
                    description="Your requests will appear here."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-slate-500">
                          <th className="p-2">Holiday</th>
                          <th className="p-2">Date</th>
                          <th className="p-2">Status</th>
                          <th className="p-2">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.requests.map((r) => (
                          <tr key={r.id} className="border-b last:border-0">
                            <td className="p-2 font-medium">{r.holidayName}</td>
                            <td className="p-2">{shortDate(r.holidayDate)}</td>
                            <td className="p-2">
                              <span
                                className={`rounded-full px-2 py-1 text-xs font-semibold ${chip(r.status)}`}
                              >
                                {r.status}
                              </span>
                            </td>
                            <td className="p-2">
                              {["PENDING", "APPROVED"].includes(r.status) &&
                                r.holidayDate >=
                                  new Date().toISOString().slice(0, 10) && (
                                  <button
                                    disabled={saving}
                                    className="text-rose-600 underline"
                                    onClick={() =>
                                      void execute(
                                        () =>
                                          optionalHolidayService.cancel(r.id),
                                        "Optional holiday cancelled",
                                      )
                                    }
                                  >
                                    Cancel
                                  </button>
                                )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
          {canManage && (
            <>
              <section className="card p-5 space-y-4">
                <h2 className="font-bold text-lg">
                  Company optional-holiday policy
                </h2>
                <div className="flex flex-wrap items-end gap-4">
                  <label className="text-sm font-medium">
                    Days per employee / year
                    <input
                      type="number"
                      min="0"
                      max="30"
                      className="input mt-1 block w-36"
                      value={policy.annualQuota}
                      onChange={(e) =>
                        setPolicy((p) => ({
                          ...p,
                          annualQuota: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={policy.approvalRequired}
                      onChange={(e) =>
                        setPolicy((p) => ({
                          ...p,
                          approvalRequired: e.target.checked,
                        }))
                      }
                    />
                    Require approval
                  </label>
                  <button
                    disabled={saving}
                    className="btn-primary"
                    onClick={() =>
                      void execute(
                        () => optionalHolidayService.setPolicy(policy),
                        "Company policy saved",
                      )
                    }
                  >
                    Save policy
                  </button>
                </div>
              </section>
              <section className="card p-5 space-y-3">
                <h2 className="font-bold text-lg">Employee requests</h2>
                <label className="block text-sm">
                  Decision remarks (optional)
                  <input
                    className="input mt-1 w-full"
                    maxLength={500}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Message to employee"
                  />
                </label>
                {!queue.length ? (
                  <EmptyState
                    title="No requests for this year"
                    description="Employee applications will appear here."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-slate-500">
                          <th className="p-2">Employee</th>
                          <th className="p-2">Holiday</th>
                          <th className="p-2">Date</th>
                          <th className="p-2">Status</th>
                          <th className="p-2">Decision</th>
                        </tr>
                      </thead>
                      <tbody>
                        {queue.map((r) => (
                          <tr key={r.id} className="border-b last:border-0">
                            <td className="p-2 font-semibold">
                              {r.employeeName}
                            </td>
                            <td className="p-2">{r.holidayName}</td>
                            <td className="p-2">{shortDate(r.holidayDate)}</td>
                            <td className="p-2">
                              <span
                                className={`rounded-full px-2 py-1 text-xs font-semibold ${chip(r.status)}`}
                              >
                                {r.status}
                              </span>
                            </td>
                            <td className="p-2">
                              {r.status === "PENDING" && (
                                <div className="flex gap-2">
                                  <button
                                    disabled={
                                      saving ||
                                      r.employeeId === user?.employeeId
                                    }
                                    className="text-emerald-700 underline"
                                    onClick={() =>
                                      void execute(
                                        () =>
                                          optionalHolidayService.decide(
                                            r.id,
                                            "approve",
                                            remarks,
                                          ),
                                        "Request approved",
                                      ).then(() => setRemarks(""))
                                    }
                                  >
                                    <CheckCircle2
                                      size={16}
                                      className="inline"
                                    />{" "}
                                    Approve
                                  </button>
                                  <button
                                    disabled={
                                      saving ||
                                      r.employeeId === user?.employeeId
                                    }
                                    className="text-rose-700 underline"
                                    onClick={() =>
                                      void execute(
                                        () =>
                                          optionalHolidayService.decide(
                                            r.id,
                                            "reject",
                                            remarks,
                                          ),
                                        "Request rejected",
                                      ).then(() => setRemarks(""))
                                    }
                                  >
                                    <XCircle size={16} className="inline" />{" "}
                                    Reject
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
