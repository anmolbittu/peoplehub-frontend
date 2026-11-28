import {
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  UserX,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Avatar } from "../components/Avatar";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { PersonalSummaryCards } from "../components/PersonalSummaryCards";
import { StatCard } from "../components/StatCard";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { attendanceService } from "../services/attendanceService";
import { employeeService } from "../services/employeeService";
import { leaveService } from "../services/leaveService";
import { projectService } from "../services/projectService";
import type { Attendance, Employee, LeaveRequest, ProjectTask } from "../types";

export default function ManagerDashboard() {
  const { user } = useAuth();
  const [managerProfile, setManagerProfile] = useState<Employee | null>(null);
  const [team, setTeam] = useState<Employee[]>([]);
  const [today, setToday] = useState<Attendance[]>([]);
  const [leavePending, setLeavePending] = useState<LeaveRequest[]>([]);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.allSettled([
          employeeService.me(),
          employeeService.list({ page: 0, size: 100, status: "ACTIVE" }),
          attendanceService.today(),
          leaveService.managerPending(),
          projectService.myTasks(),
        ]);

        if (results[0].status === "fulfilled")
          setManagerProfile(results[0].value);
        if (results[1].status === "fulfilled")
          setTeam(results[1].value.content);
        if (results[2].status === "fulfilled") setToday(results[2].value);
        if (results[3].status === "fulfilled")
          setLeavePending(results[3].value);
        if (results[4].status === "fulfilled") setTasks(results[4].value);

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

  const teamIds = useMemo(
    () => new Set(team.map((employee) => employee.id)),
    [team],
  );

  const teamAttendanceByEmployee = useMemo(() => {
    const map = new Map<number, Attendance>();
    today.forEach((entry) => {
      if (teamIds.has(entry.employeeId)) map.set(entry.employeeId, entry);
    });
    return map;
  }, [teamIds, today]);

  const presentToday = useMemo(
    () =>
      today.filter(
        (entry) =>
          teamIds.has(entry.employeeId) &&
          ["PRESENT", "LATE"].includes(entry.status),
      ).length,
    [teamIds, today],
  );

  const lateToday = useMemo(
    () =>
      today.filter(
        (entry) => teamIds.has(entry.employeeId) && entry.status === "LATE",
      ).length,
    [teamIds, today],
  );

  const notPresent = Math.max(0, team.length - presentToday);
  const openTasks = tasks.filter(
    (task) => !["DONE", "COMPLETED", "CANCELLED"].includes(task.status),
  );

  const roleLine = [
    managerProfile?.employment?.designationName ?? "Manager",
    managerProfile?.employment?.departmentName,
    managerProfile?.employment?.jobRoleName,
  ]
    .filter(Boolean)
    .join(" · ");

  if (loading) return <LoadingBlock label="Loading manager dashboard…" />;

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.fullName?.split(" ")[0] ?? "Manager"}`}
        description={
          roleLine || "Your personal summary and direct-team overview."
        }
        actions={
          <Link className="btn-secondary" to="/profile">
            View My Profile
          </Link>
        }
      />

      <ErrorAlert message={error} />

      <PersonalSummaryCards />

      <div className="mb-3">
        <h2 className="text-xl font-black text-slate-950 dark:text-white">
          My team today
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Only employees who report directly to you are included.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Team members"
          value={team.length}
          icon={UsersRound}
          helper="Direct reports"
        />
        <StatCard
          label="Present today"
          value={presentToday}
          icon={CheckCircle2}
          tone="emerald"
          helper="Present or late"
        />
        <StatCard
          label="Not present"
          value={notPresent}
          icon={UserX}
          tone="rose"
          helper="No present/late record"
        />
        <StatCard
          label="Late today"
          value={lateToday}
          icon={Clock3}
          tone="amber"
          helper="Team attendance"
        />
        <StatCard
          label="Leave approvals"
          value={leavePending.length}
          icon={CalendarCheck2}
          tone="violet"
          helper="Waiting for your action"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  My team
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Direct reports and today's attendance status.
                </p>
              </div>
              <Link
                to="/employees"
                className="text-sm font-bold text-violet-600 hover:text-violet-700"
              >
                View team
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="table min-w-[820px]">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Job Role</th>
                  <th>Today</th>
                </tr>
              </thead>
              <tbody>
                {team.map((employee) => {
                  const attendance = teamAttendanceByEmployee.get(employee.id);
                  return (
                    <tr key={employee.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={employee.fullName}
                            src={employee.profilePhoto}
                            size="sm"
                          />
                          <div>
                            <div className="font-bold">{employee.fullName}</div>
                            <div className="text-xs text-slate-500">
                              {employee.employeeCode}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{employee.employment?.departmentName ?? "—"}</td>
                      <td>{employee.employment?.designationName ?? "—"}</td>
                      <td>{employee.employment?.jobRoleName ?? "—"}</td>
                      <td>
                        <AttendanceBadge
                          status={attendance?.status ?? "NOT PRESENT"}
                        />
                      </td>
                    </tr>
                  );
                })}

                {team.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No direct reports assigned.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-6">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Needs my attention
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Team leave requests waiting for review.
                </p>
              </div>
              <Link
                to="/leave-approvals"
                className="text-sm font-bold text-violet-600 hover:text-violet-700"
              >
                View all
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {leavePending.slice(0, 5).map((request) => (
                <div
                  key={request.id}
                  className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
                >
                  <div className="font-bold text-slate-900 dark:text-white">
                    {request.employeeName}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {request.leaveType} · {request.startDate} to{" "}
                    {request.endDate}
                  </div>
                </div>
              ))}

              {leavePending.length === 0 && (
                <p className="text-sm text-slate-500">
                  No pending leave approvals.
                </p>
              )}
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  My work
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Your own assigned tasks.
                </p>
              </div>
              <Link
                to="/tasks"
                className="text-sm font-bold text-violet-600 hover:text-violet-700"
              >
                Tasks
              </Link>
            </div>

            <div className="mt-4">
              <div className="text-3xl font-black text-slate-950 dark:text-white">
                {openTasks.length}
              </div>
              <div className="mt-1 text-sm text-slate-500">
                Open tasks assigned to you
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

function AttendanceBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const className =
    normalized === "PRESENT"
      ? "bg-emerald-50 text-emerald-700"
      : normalized === "LATE"
        ? "bg-amber-50 text-amber-700"
        : "bg-slate-100 text-slate-600";

  return <span className={`badge ${className}`}>{status}</span>;
}
