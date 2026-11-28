import { useSelectedCompany } from "../context/SelectedCompany";
import { CompanyDashboardWidgets } from "../components/CompanyDashboardWidgets";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  UserRoundPlus,
  UserX,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { PersonalSummaryCards } from "../components/PersonalSummaryCards";
import { StatCard } from "../components/StatCard";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { dashboardService } from "../services/dashboardService";
import { employeeService } from "../services/employeeService";
import type { DashboardData, Employee } from "../types";

export default function HrDashboard() {
  const company = useSelectedCompany();
  return <HrWorkspace key={company?.slug || "own-company"} />;
}
function HrWorkspace() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [profile, setProfile] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.allSettled([
          dashboardService.get(),
          employeeService.me(),
        ]);

        if (results[0].status === "fulfilled") setData(results[0].value);
        if (results[1].status === "fulfilled") setProfile(results[1].value);

        if (results[0].status === "rejected") {
          const rejected = results[0] as PromiseRejectedResult;
          setError(apiErrorMessage(rejected.reason));
        }
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const notPresent = useMemo(() => {
    if (!data) return 0;
    return Math.max(0, data.totalEmployees - data.presentToday - data.onLeave);
  }, [data]);

  const roleLine = [
    profile?.employment?.designationName ?? "HR",
    profile?.employment?.departmentName,
    profile?.employment?.jobRoleName,
  ]
    .filter(Boolean)
    .join(" · ");

  if (loading) return <LoadingBlock label="Loading HR dashboard…" />;
  if (!data)
    return (
      <>
        <PageHeader
          title="HR Dashboard"
          description="Company workforce overview"
        />
        <ErrorAlert message={error || "Unable to load workforce summary."} />
        <CompanyDashboardWidgets />
      </>
    );

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.fullName?.split(" ")[0] ?? "HR"}`}
        description={roleLine || "Workforce operations and employee activity."}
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
          Workforce today
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Company-wide people operations for HR.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total staff"
          value={data?.totalEmployees ?? 0}
          icon={UsersRound}
          helper="Active employees"
        />
        <StatCard
          label="Present today"
          value={data?.presentToday ?? 0}
          icon={CheckCircle2}
          tone="emerald"
          helper="Checked in"
        />
        <StatCard
          label="Not present"
          value={notPresent}
          icon={UserX}
          tone="rose"
          helper="Not checked in / absent"
        />
        <StatCard
          label="On leave"
          value={data?.onLeave ?? 0}
          icon={CalendarCheck2}
          tone="amber"
          helper="Approved leave today"
        />
        <StatCard
          label="Pending leave"
          value={data?.pendingApprovals ?? 0}
          icon={Clock3}
          tone="violet"
          helper="Awaiting manager or Admin"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Leave overview
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Read-only company leave summary.
                </p>
              </div>
              <Link
                to="/leave-types"
                className="text-sm font-bold text-violet-600 hover:text-violet-700"
              >
                Leave types
              </Link>
            </div>
          </div>
          <div className="p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <MiniAction
                label="On leave today"
                value={data?.onLeave ?? 0}
                icon={CalendarCheck2}
              />
              <MiniAction
                label="Pending leave"
                value={data?.pendingApprovals ?? 0}
                icon={Clock3}
              />
            </div>
            <p className="mt-5 text-sm text-slate-500">
              Leave decisions are handled by reporting managers or company
              Admin.
            </p>
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Recent active employees
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Recently created active employee records.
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

          <div className="grid gap-3 p-5 md:grid-cols-2">
            {data?.recentEmployees.map((employee) => (
              <div
                key={employee.id}
                className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/30">
                    <UserRoundPlus size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900 dark:text-white">
                      {employee.fullName}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {employee.employeeCode}
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-500">
                      {employee.department ?? "Unassigned"} ·{" "}
                      {employee.designation ?? "No designation"}
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {!data?.recentEmployees.length && (
              <p className="text-sm text-slate-500">
                No recent employees found.
              </p>
            )}
          </div>
        </section>
      </div>
      <CompanyDashboardWidgets />
    </>
  );
}

function MiniAction({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Clock3;
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
          {label}
        </span>
        <Icon size={17} className="text-violet-600" />
      </div>
      <div className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
        {value}
      </div>
    </div>
  );
}
