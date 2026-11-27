import { CheckCircle2, ListTodo, Play, Plus, Search, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { projectService } from "../services/projectService";
import type { Project, ProjectTask } from "../types";
import { shortDate } from "../utils/format";

type TaskView = "MY" | "TEAM";

export default function TasksPage() {
  const { user } = useAuth();

  const canCreate =
    user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER";

  const canManage = canCreate;

  const [projects, setProjects] = useState<Project[]>([]);

  const [myTasks, setMyTasks] = useState<ProjectTask[]>([]);

  const [managedTasks, setManagedTasks] = useState<ProjectTask[]>([]);

  const [view, setView] = useState<TaskView>(canManage ? "TEAM" : "MY");

  const [form, setForm] = useState({
    projectId: "",
    assignedToId: "",
    title: "",
    description: "",
    priority: "MEDIUM",
    startDate: "",
    dueDate: "",
    estimatedHours: "",
  });

  const [search, setSearch] = useState("");

  const [filterProject, setFilterProject] = useState("");

  const [filterStatus, setFilterStatus] = useState("");

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [projectList, ownTaskList, managerTaskList] = await Promise.all([
        projectService.list(),
        projectService.myTasks(),
        canManage ? projectService.managedTasks() : Promise.resolve([]),
      ]);

      setProjects(projectList);
      setMyTasks(ownTaskList);
      setManagedTasks(managerTaskList);

      setForm((current) => ({
        ...current,
        projectId:
          current.projectId ||
          (projectList[0] ? String(projectList[0].id) : ""),
      }));
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedProject =
    projects.find((project) => project.id === Number(form.projectId)) ?? null;

  const assigneeOptions = useMemo(() => {
    if (!selectedProject) {
      return [];
    }

    const options = selectedProject.members.map((member) => ({
      id: member.employeeId,
      code: member.employeeCode,
      name: member.employeeName,
    }));

    if (
      selectedProject.managerId &&
      !options.some((item) => item.id === selectedProject.managerId)
    ) {
      options.unshift({
        id: selectedProject.managerId,
        code: "MANAGER",
        name: selectedProject.managerName ?? "Project manager",
      });
    }

    return options;
  }, [selectedProject]);

  const visibleTasks = useMemo(() => {
    const source = view === "TEAM" ? managedTasks : myTasks;

    const needle = search.trim().toLowerCase();

    return source.filter((task) => {
      if (
        needle &&
        !task.title.toLowerCase().includes(needle) &&
        !task.projectName.toLowerCase().includes(needle) &&
        !(task.assignedToName ?? "").toLowerCase().includes(needle)
      ) {
        return false;
      }

      if (filterProject && task.projectId !== Number(filterProject)) {
        return false;
      }

      if (filterStatus && task.status !== filterStatus) {
        return false;
      }

      return true;
    });
  }, [filterProject, filterStatus, managedTasks, myTasks, search, view]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!form.projectId || !form.assignedToId) {
      setError("Select a project and project member.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await projectService.createTask({
        projectId: Number(form.projectId),
        assignedToId: Number(form.assignedToId),
        title: form.title,
        description: form.description,
        priority: form.priority,
        startDate: form.startDate || undefined,
        dueDate: form.dueDate || undefined,
        estimatedHours: form.estimatedHours
          ? Number(form.estimatedHours)
          : undefined,
      });

      setForm((current) => ({
        ...current,
        assignedToId: "",
        title: "",
        description: "",
        startDate: "",
        dueDate: "",
        estimatedHours: "",
      }));

      await load();

      if (canManage) {
        setView("TEAM");
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const status = async (taskId: number, nextStatus: string) => {
    try {
      await projectService.updateTaskStatus(taskId, nextStatus);

      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Tasks"
        description="Managers assign project work; employees execute it and submit completed work for review."
      />

      <ErrorAlert message={error} />

      {canCreate && projects.length > 0 && (
        <form onSubmit={create} className="card mb-6 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="phase3-icon">
              <ListTodo size={19} />
            </div>

            <div>
              <h2 className="section-title">Create task</h2>

              <p className="text-sm text-slate-500">
                Assignee list is limited to members of the selected project.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label>
              <span className="label">Project</span>

              <select
                required
                className="select"
                value={form.projectId}
                onChange={(event) =>
                  setForm({
                    ...form,
                    projectId: event.target.value,
                    assignedToId: "",
                  })
                }
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.projectCode}
                    {" · "}
                    {project.projectName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="label">Assign to</span>

              <select
                required
                className="select"
                value={form.assignedToId}
                onChange={(event) =>
                  setForm({
                    ...form,
                    assignedToId: event.target.value,
                  })
                }
              >
                <option value="">Select project member</option>

                {assigneeOptions.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.code}
                    {" · "}
                    {employee.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="label">Title</span>

              <input
                required
                className="input"
                value={form.title}
                onChange={(event) =>
                  setForm({
                    ...form,
                    title: event.target.value,
                  })
                }
              />
            </label>

            <label>
              <span className="label">Priority</span>

              <select
                className="select"
                value={form.priority}
                onChange={(event) =>
                  setForm({
                    ...form,
                    priority: event.target.value,
                  })
                }
              >
                <option>LOW</option>
                <option>MEDIUM</option>
                <option>HIGH</option>
                <option>URGENT</option>
              </select>
            </label>

            <label>
              <span className="label">Start date</span>

              <input
                type="date"
                className="input"
                value={form.startDate}
                onChange={(event) =>
                  setForm({
                    ...form,
                    startDate: event.target.value,
                  })
                }
              />
            </label>

            <label>
              <span className="label">Due date</span>

              <input
                type="date"
                className="input"
                value={form.dueDate}
                onChange={(event) =>
                  setForm({
                    ...form,
                    dueDate: event.target.value,
                  })
                }
              />
            </label>

            <label>
              <span className="label">Estimated hours</span>

              <input
                type="number"
                min="0.25"
                step="0.25"
                className="input"
                value={form.estimatedHours}
                onChange={(event) =>
                  setForm({
                    ...form,
                    estimatedHours: event.target.value,
                  })
                }
              />
            </label>

            <label className="md:col-span-2 xl:col-span-4">
              <span className="label">Description</span>

              <input
                className="input"
                value={form.description}
                onChange={(event) =>
                  setForm({
                    ...form,
                    description: event.target.value,
                  })
                }
              />
            </label>
          </div>

          <button disabled={saving} className="btn-primary mt-5">
            <Plus size={16} />
            {saving ? "Creating…" : "Create task"}
          </button>
        </form>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        {canManage && (
          <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              className={
                view === "TEAM"
                  ? "btn-primary"
                  : "btn-secondary border-0 shadow-none"
              }
              onClick={() => setView("TEAM")}
            >
              Team tasks
            </button>

            <button
              type="button"
              className={
                view === "MY"
                  ? "btn-primary"
                  : "btn-secondary border-0 shadow-none"
              }
              onClick={() => setView("MY")}
            >
              My tasks
            </button>
          </div>
        )}

        <div className="flex min-h-11 min-w-[250px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
          <Search size={16} className="text-slate-400" />

          <input
            className="w-full bg-transparent text-sm outline-none"
            placeholder="Search tasks..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          className="select max-w-[260px]"
          value={filterProject}
          onChange={(event) => setFilterProject(event.target.value)}
        >
          <option value="">All projects</option>

          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.projectCode}
              {" · "}
              {project.projectName}
            </option>
          ))}
        </select>

        <select
          className="select max-w-[220px]"
          value={filterStatus}
          onChange={(event) => setFilterStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="TODO">TODO</option>
          <option value="IN_PROGRESS">IN PROGRESS</option>
          <option value="REVIEW">REVIEW</option>
          <option value="BLOCKED">BLOCKED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      {loading ? (
        <LoadingBlock label="Loading tasks…" />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          title={
            view === "TEAM" ? "No team tasks found" : "No tasks assigned to you"
          }
        />
      ) : (
        <div className="table-shell overflow-x-auto">
          <table className="w-full min-w-[1120px] text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-4 py-4">Task</th>
                <th className="px-4 py-4">Project</th>
                <th className="px-4 py-4">Assignee</th>
                <th className="px-4 py-4">Due</th>
                <th className="px-4 py-4">Hours</th>
                <th className="px-4 py-4">Priority</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">Actions</th>
              </tr>
            </thead>

            <tbody>
              {visibleTasks.map((task) => {
                const isMine = task.assignedToId === user?.employeeId;

                return (
                  <tr key={task.id} className="table-row">
                    <td className="px-4 py-4">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {task.title}
                      </p>

                      {task.description && (
                        <p className="mt-1 max-w-[280px] truncate text-xs text-slate-500">
                          {task.description}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-semibold">{task.projectName}</p>

                      <p className="text-xs text-slate-500">
                        {task.projectCode}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      {task.assignedToName || "Unassigned"}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={
                          task.overdue ? "font-bold text-rose-600" : ""
                        }
                      >
                        {shortDate(task.dueDate)}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <p>
                        {task.loggedHours}
                        {"h / "}
                        {task.estimatedHours ?? "—"}h
                      </p>

                      {task.estimatedHours != null &&
                        task.loggedHours > task.estimatedHours && (
                          <p className="text-xs font-bold text-amber-600">
                            Over estimate
                          </p>
                        )}
                    </td>

                    <td className="px-4 py-4">{task.priority}</td>

                    <td className="px-4 py-4">
                      <StatusBadge status={task.status} />
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        {isMine && task.status === "TODO" && (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => void status(task.id, "IN_PROGRESS")}
                          >
                            <Play size={14} />
                            Start
                          </button>
                        )}

                        {isMine &&
                          (task.status === "IN_PROGRESS" ||
                            task.status === "BLOCKED") && (
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() => void status(task.id, "REVIEW")}
                            >
                              <Send size={14} />
                              Submit review
                            </button>
                          )}

                        {canManage && task.status === "REVIEW" && (
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void status(task.id, "COMPLETED")}
                          >
                            <CheckCircle2 size={14} />
                            Complete
                          </button>
                        )}

                        {canManage && (
                          <select
                            className="select min-w-[145px]"
                            value={task.status}
                            onChange={(event) =>
                              void status(task.id, event.target.value)
                            }
                          >
                            <option value="TODO">TODO</option>
                            <option value="IN_PROGRESS">IN PROGRESS</option>
                            <option value="REVIEW">REVIEW</option>
                            <option value="BLOCKED">BLOCKED</option>
                            <option value="COMPLETED">COMPLETED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
