import { ArrowLeft, Clock3, ListTodo, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { ProjectProgressBar } from "../components/ProjectProgressBar";
import { StatusBadge } from "../components/StatusBadge";
import { apiErrorMessage } from "../services/api";
import { projectService } from "../services/projectService";
import type { Project, ProjectTask, Timesheet } from "../types";
import { money, shortDate } from "../utils/format";

type DetailTab = "OVERVIEW" | "MEMBERS" | "TASKS" | "TIMESHEETS";

export default function ProjectDetailPage() {
  const { id } = useParams();

  const projectId = Number(id);

  const [project, setProject] = useState<Project | null>(null);

  const [tasks, setTasks] = useState<ProjectTask[]>([]);

  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);

  const [tab, setTab] = useState<DetailTab>("OVERVIEW");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!Number.isFinite(projectId)) {
      setError("Invalid project ID.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [projectData, taskData, timesheetData] = await Promise.all([
        projectService.get(projectId),
        projectService.projectTasks(projectId),
        projectService.projectTimesheets(projectId),
      ]);

      setProject(projectData);

      setTasks(taskData);

      setTimesheets(timesheetData);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="page-shell">
        <LoadingBlock label="Loading project…" />
      </div>
    );
  }

  if (!project || error) {
    return (
      <div className="page-shell">
        <ErrorAlert message={error || "Project not found."} />
      </div>
    );
  }

  const p = project.progress;

  return (
    <div className="page-shell">
      <div className="mb-5">
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-sm font-bold text-violet-700"
        >
          <ArrowLeft size={15} />
          Back to projects
        </Link>
      </div>

      <nav
        aria-label="Project sections"
        className="mb-5 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2"
      >
        <Link to={`/projects/${projectId}`} className="btn btn-secondary">
          Overview
        </Link>
        <Link to={`/projects/${projectId}/work`} className="btn btn-secondary">
          Issues · Gantt · Wiki · Versions
        </Link>
        <Link
          to={`/projects/${projectId}/members`}
          className="btn btn-secondary"
        >
          Members & Roles
        </Link>
      </nav>
      <section className="card mb-6 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-violet-600">
                {project.projectCode}
              </p>

              <StatusBadge status={project.status} />

              <span className="badge bg-slate-100 text-slate-700">
                {project.priority}
              </span>
            </div>

            <h1 className="mt-2 text-3xl font-black text-slate-950 dark:text-white">
              {project.projectName}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {project.teamName || "No team"}
              {" · Manager: "}
              {project.managerName || "Unassigned"}
              {" · "}
              {project.clientName || "Internal project"}
            </p>

            {project.description && (
              <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                {project.description}
              </p>
            )}
          </div>

          <div className="min-w-[280px] rounded-3xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <ProjectProgressBar
              value={p.completionPercentage}
              timeValue={p.timeProgressPercentage}
              behindSchedule={p.behindSchedule}
            />
          </div>
        </div>
      </section>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <Metric
          label="Total tasks"
          value={p.totalTasks}
          icon={<ListTodo size={18} />}
        />

        <Metric label="Completed" value={p.completedTasks} />

        <Metric label="In progress" value={p.inProgressTasks} />

        <Metric label="Review" value={p.reviewTasks} />

        <Metric
          label="Logged hours"
          value={`${p.loggedHours}h`}
          icon={<Clock3 size={18} />}
        />

        <Metric
          label="Members"
          value={project.members.length}
          icon={<UsersRound size={18} />}
        />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <TabButton
          active={tab === "OVERVIEW"}
          onClick={() => setTab("OVERVIEW")}
        >
          Overview
        </TabButton>

        <TabButton active={tab === "MEMBERS"} onClick={() => setTab("MEMBERS")}>
          Members
        </TabButton>

        <TabButton active={tab === "TASKS"} onClick={() => setTab("TASKS")}>
          Tasks
        </TabButton>

        <TabButton
          active={tab === "TIMESHEETS"}
          onClick={() => setTab("TIMESHEETS")}
        >
          Timesheets
        </TabButton>
      </div>

      {tab === "OVERVIEW" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card p-5">
            <h2 className="section-title">Project health</h2>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Info label="Start date" value={shortDate(project.startDate)} />

              <Info label="End date" value={shortDate(project.endDate)} />

              <Info
                label="Budget"
                value={project.budget != null ? money(project.budget) : "—"}
              />

              <Info label="Overdue tasks" value={String(p.overdueTasks)} />

              <Info label="Estimated hours" value={`${p.estimatedHours}h`} />

              <Info label="Remaining hours" value={`${p.remainingHours}h`} />
            </div>
          </section>

          <section className="card p-5">
            <h2 className="section-title">Task status</h2>

            <div className="mt-5 space-y-4">
              <StatusRow
                label="Completed"
                value={p.completedTasks}
                total={p.totalTasks}
              />

              <StatusRow
                label="In progress"
                value={p.inProgressTasks}
                total={p.totalTasks}
              />

              <StatusRow
                label="In review"
                value={p.reviewTasks}
                total={p.totalTasks}
              />

              <StatusRow
                label="Blocked"
                value={p.blockedTasks}
                total={p.totalTasks}
              />
            </div>
          </section>
        </div>
      )}

      {tab === "MEMBERS" &&
        (project.members.length === 0 ? (
          <EmptyState title="No project members" />
        ) : (
          <div className="table-shell overflow-x-auto">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-4">Employee</th>
                  <th className="px-5 py-4">Project role</th>
                  <th className="px-5 py-4">Allocation</th>
                  <th className="px-5 py-4">Start</th>
                  <th className="px-5 py-4">End</th>
                </tr>
              </thead>

              <tbody>
                {project.members.map((member) => (
                  <tr key={member.id} className="table-row">
                    <td className="px-5 py-4">
                      <p className="font-bold">{member.employeeName}</p>

                      <p className="text-xs text-slate-500">
                        {member.employeeCode}
                      </p>
                    </td>

                    <td className="px-5 py-4">{member.projectRole}</td>

                    <td className="px-5 py-4">
                      {member.allocationPercentage}%
                    </td>

                    <td className="px-5 py-4">{shortDate(member.startDate)}</td>

                    <td className="px-5 py-4">{shortDate(member.endDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {tab === "TASKS" &&
        (tasks.length === 0 ? (
          <EmptyState title="No project tasks" />
        ) : (
          <div className="table-shell overflow-x-auto">
            <table className="w-full min-w-[1050px] text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-4">Task</th>
                  <th className="px-4 py-4">Assignee</th>
                  <th className="px-4 py-4">Due</th>
                  <th className="px-4 py-4">Hours</th>
                  <th className="px-4 py-4">Priority</th>
                  <th className="px-4 py-4">Status</th>
                </tr>
              </thead>

              <tbody>
                {tasks.map((task) => (
                  <tr key={task.id} className="table-row">
                    <td className="px-4 py-4 font-bold">{task.title}</td>

                    <td className="px-4 py-4">
                      {task.assignedToName || "Unassigned"}
                    </td>

                    <td className="px-4 py-4">{shortDate(task.dueDate)}</td>

                    <td className="px-4 py-4">
                      {task.loggedHours}
                      {"h / "}
                      {task.estimatedHours ?? "—"}h
                    </td>

                    <td className="px-4 py-4">{task.priority}</td>

                    <td className="px-4 py-4">
                      <StatusBadge status={task.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {tab === "TIMESHEETS" &&
        (timesheets.length === 0 ? (
          <EmptyState title="No project timesheets" />
        ) : (
          <div className="table-shell overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-4">Employee</th>
                  <th className="px-4 py-4">Date</th>
                  <th className="px-4 py-4">Task</th>
                  <th className="px-4 py-4">Hours</th>
                  <th className="px-4 py-4">Status</th>
                </tr>
              </thead>

              <tbody>
                {timesheets.map((sheet) => (
                  <tr key={sheet.id} className="table-row">
                    <td className="px-4 py-4">
                      <p className="font-bold">{sheet.employeeName}</p>

                      <p className="text-xs text-slate-500">
                        {sheet.employeeCode}
                      </p>
                    </td>

                    <td className="px-4 py-4">{shortDate(sheet.workDate)}</td>

                    <td className="px-4 py-4">
                      {sheet.taskTitle ||
                        sheet.description ||
                        "General project work"}
                    </td>

                    <td className="px-4 py-4 font-bold">{sheet.hours}h</td>

                    <td className="px-4 py-4">
                      <StatusBadge status={sheet.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </div>
  );
}

function Metric({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            {label}
          </p>

          <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
            {value}
          </p>
        </div>

        {icon && <div className="phase3-icon">{icon}</div>}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-2 font-bold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

function StatusRow({
  label,
  value,
  total,
}: {
  label: string;
  value: number;
  total: number;
}) {
  const percent = total === 0 ? 0 : Math.round((value * 100) / total);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="font-semibold">{label}</span>

        <span className="text-slate-500">
          {value} / {total}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-violet-500"
          style={{
            width: `${percent}%`,
          }}
        />
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={active ? "btn-primary" : "btn-secondary"}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
