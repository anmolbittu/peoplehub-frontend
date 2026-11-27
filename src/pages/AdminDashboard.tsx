import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatCard } from "../components/StatCard";
import { apiErrorMessage } from "../services/api";
import { dashboardService } from "../services/dashboardService";
import { useSelectedCompany } from "../context/SelectedCompany";
import type { DashboardData } from "../types";
import { CompanyDashboardWidgets } from "../components/CompanyDashboardWidgets";

export default function AdminDashboard() {
  const company = useSelectedCompany();
  return <AdminWorkspace key={company?.slug || "own-company"} />;
}
function AdminWorkspace() {
  const company = useSelectedCompany();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // Prevent an old Iiiqbets response from arriving after a switch to ABC/BBC.
    let cancelled = false;
    setData(null);
    setLoading(true);
    setError("");

    const load = async () => {
      try {
        const result = await dashboardService.get();
        if (!cancelled) setData(result);
      } catch (exception) {
        if (!cancelled) setError(apiErrorMessage(exception));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [company?.slug]);

  const attendanceRate = data?.totalEmployees
    ? Math.round((data.presentToday / data.totalEmployees) * 100)
    : 0;

  if (loading) return <LoadingBlock label="Loading admin dashboard…" />;

  // Do not display fabricated zero statistics when even the scoped endpoint fails.
  if (error && !data)
    return (
      <>
        <PageHeader
          title="Admin Dashboard"
          description="Company workforce dashboard"
        />
        <ErrorAlert message={error} />
        <p className="mt-4 text-sm text-slate-600">
          Dashboard data could not be verified for your company. No company
          records have been changed.
        </p>
      </>
    );

  return (
    <>
      <PageHeader
        title="Admin Dashboard"
        description="Company health, workforce operations, payroll and governance overview."
      />

      <ErrorAlert message={error} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active employees"
          value={data?.totalEmployees ?? 0}
          icon={UsersRound}
          helper="Current workforce"
        />
        <StatCard
          label="Present today"
          value={data?.presentToday ?? 0}
          icon={CheckCircle2}
          tone="emerald"
          helper={`${attendanceRate}% attendance`}
        />
        <StatCard
          label="On leave today"
          value={data?.onLeave ?? 0}
          icon={CalendarDays}
          tone="cyan"
          helper="Approved leave"
        />
        <StatCard
          label="Pending actions"
          value={data?.pendingApprovals ?? 0}
          icon={Clock3}
          tone="amber"
          helper="Requires review"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Organization health
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                High-level signals across your workforce.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            <ProgressRow
              label="Attendance today"
              value={attendanceRate}
              helper={`${data?.presentToday ?? 0} present`}
            />
            <ProgressRow
              label="Leave coverage"
              value={
                data?.totalEmployees
                  ? Math.max(
                      0,
                      100 -
                        Math.round(
                          ((data.onLeave ?? 0) / data.totalEmployees) * 100,
                        ),
                    )
                  : 100
              }
              helper={`${data?.onLeave ?? 0} on leave`}
            />
            <ProgressRow
              label="Approval health"
              value={Math.max(
                0,
                100 - Math.min(100, (data?.pendingApprovals ?? 0) * 5),
              )}
              helper={`${data?.pendingApprovals ?? 0} pending`}
            />
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Executive alerts
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Items that deserve admin attention.
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <AlertRow
              icon={CalendarDays}
              label="Employees on leave"
              value={data?.onLeave ?? 0}
            />
            <AlertRow
              icon={Clock3}
              label="Pending approvals"
              value={data?.pendingApprovals ?? 0}
            />
            <AlertRow
              icon={Bell}
              label="Unread notifications"
              value={data?.unreadNotifications ?? 0}
            />
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Recent employees
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Recently added active employees.
                </p>
              </div>
              <Link
                to="/employees"
                className="text-sm font-bold text-violet-600 hover:text-violet-700"
              >
                Employees
              </Link>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(data?.recentEmployees ?? []).slice(0, 5).map((employee) => (
              <div
                key={employee.id}
                className="flex items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900 dark:text-white">
                    {employee.fullName}
                  </div>
                  <div className="mt-1 truncate text-xs text-slate-500">
                    {employee.department ?? "Unassigned"} ·{" "}
                    {employee.designation ?? "No designation"}
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-400">
                  {employee.employeeCode}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <CompanyDashboardWidgets />
    </>
  );
}

function ProgressRow({
  label,
  value,
  helper,
}: {
  label: string;
  value: number;
  helper: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4 text-sm">
        <span className="font-bold text-slate-700 dark:text-slate-200">
          {label}
        </span>
        <span className="text-slate-500">{helper}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-violet-500"
          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

function AlertRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Bell;
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/30">
          <Icon size={17} />
        </span>
        <span className="font-bold text-slate-700 dark:text-slate-200">
          {label}
        </span>
      </div>
      <span className="font-black text-slate-950 dark:text-white">{value}</span>
    </div>
  );
}
