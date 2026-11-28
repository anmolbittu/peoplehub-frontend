import {
  CalendarDays,
  FileText,
  Laptop,
  ListTodo,
  Megaphone,
  WalletCards,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { PersonalSummaryCards } from "../components/PersonalSummaryCards";
import { useAuth } from "../context/AuthContext";
import { announcementService } from "../services/announcementService";
import { apiErrorMessage } from "../services/api";
import { assetService } from "../services/assetService";
import { employeeService } from "../services/employeeService";
import { holidayService } from "../services/holidayService";
import { leaveService } from "../services/leaveService";
import { payrollService } from "../services/payrollService";
import { projectService } from "../services/projectService";
import type {
  Announcement,
  AssetAssignment,
  Employee,
  Holiday,
  LeaveOverview,
  PayrollRecord,
  ProjectTask,
} from "../types";
import { money, shortDate } from "../utils/format";

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Employee | null>(null);
  const [leave, setLeave] = useState<LeaveOverview | null>(null);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [payslips, setPayslips] = useState<PayrollRecord[]>([]);
  const [assets, setAssets] = useState<AssetAssignment[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.allSettled([
          employeeService.me(),
          leaveService.mine(),
          projectService.myTasks(),
          payrollService.mine(),
          assetService.mine(),
          announcementService.visible(),
          holidayService.list(new Date().getFullYear()),
        ]);

        if (results[0].status === "fulfilled") setProfile(results[0].value);
        if (results[1].status === "fulfilled") setLeave(results[1].value);
        if (results[2].status === "fulfilled") setTasks(results[2].value);
        if (results[3].status === "fulfilled") setPayslips(results[3].value);
        if (results[4].status === "fulfilled") setAssets(results[4].value);
        if (results[5].status === "fulfilled")
          setAnnouncements(results[5].value);
        if (results[6].status === "fulfilled") setHolidays(results[6].value);

        if (results.every((result) => result.status === "rejected")) {
          const rejected = results[0] as PromiseRejectedResult;
          setError(apiErrorMessage(rejected.reason));
        }
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const openTasks = tasks.filter(
    (task) => !["DONE", "COMPLETED", "CANCELLED"].includes(task.status),
  );

  const activeAssets = assets.filter((asset) => asset.active);

  const latestPayslip = [...payslips].sort((a, b) =>
    b.payMonth.localeCompare(a.payMonth),
  )[0];

  const recentLeaveRequests = useMemo(
    () => [...(leave?.requests ?? [])].sort((a, b) => b.id - a.id).slice(0, 4),
    [leave],
  );

  const upcomingHolidays = useMemo(
    () =>
      holidays
        .filter(
          (holiday) =>
            holiday.status === "ACTIVE" &&
            new Date(`${holiday.holidayDate}T00:00:00`) >=
              new Date(new Date().toDateString()),
        )
        .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))
        .slice(0, 4),
    [holidays],
  );

  const roleLine = [
    profile?.employment?.designationName ?? "Employee",
    profile?.employment?.departmentName,
    profile?.employment?.jobRoleName,
  ]
    .filter(Boolean)
    .join(" · ");

  if (loading) return <LoadingBlock label="Loading your dashboard…" />;

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.fullName?.split(" ")[0] ?? "Employee"}`}
        description={
          roleLine ||
          "Your work, leave, payroll and company updates in one place."
        }
        actions={
          <Link className="btn-secondary" to="/profile">
            View My Profile
          </Link>
        }
      />

      <ErrorAlert message={error} />

      <PersonalSummaryCards />

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-3">
                <CalendarDays size={20} className="text-violet-600" />
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Leave balance
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Available days by leave type.
              </p>
            </div>
            <Link
              to="/leave"
              className="text-sm font-bold text-violet-600 hover:text-violet-700"
            >
              View leave
            </Link>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {(leave?.balances ?? []).map((balance) => (
              <div
                key={balance.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {balance.leaveType}
                </div>
                <div className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                  {balance.remaining}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  of {balance.totalAllocated} days available
                </div>
              </div>
            ))}

            {!leave?.balances.length && (
              <p className="text-sm text-slate-500">
                No leave balances available.
              </p>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Recent leave requests
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Your latest leave activity.
                </p>
              </div>
              <Link
                to="/leave"
                className="text-sm font-bold text-violet-600 hover:text-violet-700"
              >
                View all
              </Link>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentLeaveRequests.map((request) => (
              <div key={request.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {request.leaveType}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {shortDate(request.startDate)} to{" "}
                      {shortDate(request.endDate)}
                    </div>
                  </div>
                  <span className="badge bg-slate-100 text-slate-600">
                    {request.status}
                  </span>
                </div>
              </div>
            ))}

            {recentLeaveRequests.length === 0 && (
              <p className="p-5 text-sm text-slate-500">
                No recent leave requests.
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <ListTodo size={20} className="text-violet-600" />
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                My work
              </h2>
            </div>
            <Link
              to="/tasks"
              className="text-sm font-bold text-violet-600 hover:text-violet-700"
            >
              View tasks
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {openTasks.slice(0, 5).map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900 dark:text-white">
                    {task.title}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {task.projectName} · Due {shortDate(task.dueDate)}
                  </div>
                </div>
                <span className="badge bg-violet-50 text-violet-700">
                  {task.status}
                </span>
              </div>
            ))}

            {openTasks.length === 0 && (
              <p className="text-sm text-slate-500">No pending tasks.</p>
            )}
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <WalletCards size={20} className="text-violet-600" />
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Latest payslip
              </h2>
            </div>
            <Link
              to="/payroll"
              className="text-sm font-bold text-violet-600 hover:text-violet-700"
            >
              View payslips
            </Link>
          </div>

          {latestPayslip ? (
            <div className="mt-5 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900">
              <div className="text-sm font-bold text-slate-500">
                {latestPayslip.payMonth}
              </div>
              <div className="mt-2 text-3xl font-black text-slate-950 dark:text-white">
                {money(latestPayslip.netSalary)}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Gross
                  </div>
                  <div className="mt-1 font-bold">
                    {money(latestPayslip.grossSalary)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Deductions
                  </div>
                  <div className="mt-1 font-bold">
                    {money(latestPayslip.totalDeductions)}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              No payslip available yet.
            </p>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <Laptop size={20} className="text-violet-600" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              My assets
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            {activeAssets.slice(0, 4).map((asset) => (
              <div
                key={asset.id}
                className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <div className="font-bold text-slate-900 dark:text-white">
                  {asset.assetName}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {asset.assetCode}
                </div>
              </div>
            ))}
            {activeAssets.length === 0 && (
              <p className="text-sm text-slate-500">
                No active assets assigned.
              </p>
            )}
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Megaphone size={20} className="text-violet-600" />
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Announcements
              </h2>
            </div>
            <Link
              to="/announcements"
              className="text-sm font-bold text-violet-600 hover:text-violet-700"
            >
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {announcements.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <div className="font-bold text-slate-900 dark:text-white">
                  {item.title}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                  {item.message}
                </p>
              </div>
            ))}
            {announcements.length === 0 && (
              <p className="text-sm text-slate-500">No active announcements.</p>
            )}
          </div>
        </section>

        <section className="card p-5 sm:p-6 xl:col-span-2">
          <div className="flex items-center gap-3">
            <FileText size={20} className="text-violet-600" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Upcoming holidays
            </h2>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {upcomingHolidays.map((holiday) => (
              <div
                key={holiday.id}
                className="flex items-center justify-between rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <span className="font-bold text-slate-900 dark:text-white">
                  {holiday.name}
                </span>
                <span className="text-sm text-slate-500">
                  {shortDate(holiday.holidayDate)}
                </span>
              </div>
            ))}
            {upcomingHolidays.length === 0 && (
              <p className="text-sm text-slate-500">
                No upcoming holidays found.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
