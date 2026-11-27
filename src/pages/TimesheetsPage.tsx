import { Check, Clock3, Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActionDialog } from "../components/ActionDialog";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { projectService } from "../services/projectService";
import type { Project, ProjectTask, Timesheet } from "../types";
import { dateTime, shortDate } from "../utils/format";

const today = new Date().toISOString().slice(0, 10);

type TimesheetTab = "MY" | "APPROVALS";

export default function TimesheetsPage() {
  const { user } = useAuth();

  const canApprove =
    user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER";

  const [projects, setProjects] = useState<Project[]>([]);

  const [tasks, setTasks] = useState<ProjectTask[]>([]);

  const [mine, setMine] = useState<Timesheet[]>([]);

  const [pending, setPending] = useState<Timesheet[]>([]);

  const [tab, setTab] = useState<TimesheetTab>("MY");

  const [form, setForm] = useState({
    projectId: "",
    taskId: "",
    workDate: today,
    hours: "8",
    description: "",
  });

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  const [rejectTarget, setRejectTarget] = useState<Timesheet | null>(null);

  const [rejectRemarks, setRejectRemarks] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [projectList, taskList, ownSheets, pendingSheets] =
        await Promise.all([
          projectService.list(),
          projectService.myTasks(),
          projectService.myTimesheets(),
          canApprove ? projectService.pendingTimesheets() : Promise.resolve([]),
        ]);

      setProjects(projectList);
      setTasks(taskList);
      setMine(ownSheets);
      setPending(pendingSheets);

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
  }, [canApprove]);

  useEffect(() => {
    void load();
  }, [load]);

  const availableTasks = useMemo(
    () =>
      tasks.filter(
        (task) => !form.projectId || task.projectId === Number(form.projectId),
      ),
    [form.projectId, tasks],
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!form.projectId) {
      setError("Select a project.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await projectService.submitTimesheet({
        projectId: Number(form.projectId),
        taskId: form.taskId ? Number(form.taskId) : null,
        workDate: form.workDate,
        hours: Number(form.hours),
        description: form.description,
      });

      setForm((current) => ({
        ...current,
        taskId: "",
        workDate: today,
        hours: "8",
        description: "",
      }));

      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const approve = async (id: number) => {
    try {
      await projectService.approveTimesheet(id);

      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const reject = async () => {
    if (!rejectTarget) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await projectService.rejectTimesheet(rejectTarget.id, rejectRemarks);

      setRejectTarget(null);
      setRejectRemarks("");

      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Timesheets"
        description="Log time against project work and route submitted hours to managers for approval."
      />

      <ErrorAlert message={error} />

      {user?.employeeId && (
        <form onSubmit={submit} className="card mb-6 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="phase3-icon">
              <Clock3 size={19} />
            </div>

            <div>
              <h2 className="section-title">Log work</h2>

              <p className="text-sm text-slate-500">
                Choose one of your projects and, when applicable, one of your
                assigned tasks.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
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
                    taskId: "",
                  })
                }
              >
                <option value="">Select project</option>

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
              <span className="label">Task</span>

              <select
                className="select"
                value={form.taskId}
                onChange={(event) =>
                  setForm({
                    ...form,
                    taskId: event.target.value,
                  })
                }
              >
                <option value="">General project work</option>

                {availableTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="label">Work date</span>

              <input
                required
                type="date"
                max={today}
                className="input"
                value={form.workDate}
                onChange={(event) =>
                  setForm({
                    ...form,
                    workDate: event.target.value,
                  })
                }
              />
            </label>

            <label>
              <span className="label">Hours</span>

              <input
                required
                type="number"
                min="0.25"
                max="24"
                step="0.25"
                className="input"
                value={form.hours}
                onChange={(event) =>
                  setForm({
                    ...form,
                    hours: event.target.value,
                  })
                }
              />
            </label>

            <label>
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
                placeholder="What did you work on?"
              />
            </label>
          </div>

          <button disabled={saving} className="btn-primary mt-5">
            <Plus size={16} />
            Submit timesheet
          </button>
        </form>
      )}

      {canApprove && (
        <div className="mb-5 inline-flex rounded-2xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            className={
              tab === "MY"
                ? "btn-primary"
                : "btn-secondary border-0 shadow-none"
            }
            onClick={() => setTab("MY")}
          >
            My timesheets
          </button>

          <button
            type="button"
            className={
              tab === "APPROVALS"
                ? "btn-primary"
                : "btn-secondary border-0 shadow-none"
            }
            onClick={() => setTab("APPROVALS")}
          >
            Team approvals
            {pending.length > 0 ? ` (${pending.length})` : ""}
          </button>
        </div>
      )}

      {loading ? (
        <LoadingBlock />
      ) : tab === "APPROVALS" && canApprove ? (
        pending.length === 0 ? (
          <EmptyState title="No timesheets pending approval" />
        ) : (
          <div className="table-shell overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-4">Employee</th>
                  <th className="px-4 py-4">Date</th>
                  <th className="px-4 py-4">Project</th>
                  <th className="px-4 py-4">Task / Work</th>
                  <th className="px-4 py-4">Hours</th>
                  <th className="px-4 py-4">Actions</th>
                </tr>
              </thead>

              <tbody>
                {pending.map((sheet) => (
                  <tr key={sheet.id} className="table-row">
                    <td className="px-4 py-4">
                      <p className="font-bold">{sheet.employeeName}</p>
                      <p className="text-xs text-slate-500">
                        {sheet.employeeCode}
                      </p>
                    </td>

                    <td className="px-4 py-4">{shortDate(sheet.workDate)}</td>

                    <td className="px-4 py-4">{sheet.projectName}</td>

                    <td className="px-4 py-4">
                      {sheet.taskTitle ||
                        sheet.description ||
                        "General project work"}
                    </td>

                    <td className="px-4 py-4 font-bold">{sheet.hours}h</td>

                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => void approve(sheet.id)}
                        >
                          <Check size={15} />
                          Approve
                        </button>

                        <button
                          type="button"
                          className="btn-danger"
                          onClick={() => {
                            setRejectTarget(sheet);
                            setRejectRemarks("");
                          }}
                        >
                          <X size={15} />
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : mine.length === 0 ? (
        <EmptyState title="No timesheets submitted" />
      ) : (
        <div className="table-shell overflow-x-auto">
          <table className="w-full min-w-[950px] text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-4">Date</th>
                <th className="px-5 py-4">Project / Task</th>
                <th className="px-5 py-4">Hours</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Approved</th>
                <th className="px-5 py-4">Remarks</th>
              </tr>
            </thead>

            <tbody>
              {mine.map((sheet) => (
                <tr key={sheet.id} className="table-row">
                  <td className="px-5 py-4">{shortDate(sheet.workDate)}</td>

                  <td className="px-5 py-4">
                    <p className="font-bold text-slate-800 dark:text-white">
                      {sheet.projectName}
                    </p>

                    <p className="text-xs text-slate-500">
                      {sheet.taskTitle ||
                        sheet.description ||
                        "General project work"}
                    </p>
                  </td>

                  <td className="px-5 py-4 font-bold">{sheet.hours}h</td>

                  <td className="px-5 py-4">
                    <StatusBadge status={sheet.status} />
                  </td>

                  <td className="px-5 py-4 text-slate-500">
                    {sheet.approvedAt ? dateTime(sheet.approvedAt) : "—"}
                  </td>

                  <td className="px-5 py-4 text-slate-500">
                    {sheet.rejectionReason || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ActionDialog
        open={rejectTarget != null}
        title="Reject timesheet?"
        description={
          rejectTarget
            ? `${rejectTarget.employeeName} · ${rejectTarget.projectName} · ${rejectTarget.hours}h`
            : undefined
        }
        confirmLabel="Reject timesheet"
        tone="danger"
        busy={saving}
        inputLabel="Rejection remarks"
        inputPlaceholder="Explain what the employee should correct"
        inputValue={rejectRemarks}
        inputRequired
        multiline
        onInputChange={setRejectRemarks}
        onCancel={() => {
          setRejectTarget(null);
          setRejectRemarks("");
        }}
        onConfirm={() => void reject()}
      />
    </div>
  );
}
