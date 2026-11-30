import IssueWorkflowPanel from "./IssueWorkflowPanel";
import {
  workflowService,
  type IssueWorkflowContext,
} from "../../services/workflowService";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "../../styles/work-management.css";
import type { FormEvent } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowLeft,
  Clock3,
  FileUp,
  GitBranch,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  workManagementApi as work,
  type WorkFullIssue,
  type WorkIssue,
  type WorkOption,
  type WorkVersion,
  type WorkAttachment,
  type WorkComment,
  type WorkTimeEntry,
} from "../../services/workManagementApi";
import { useProjectWorkspace } from "./ProjectWorkspaceLayout";
import { PanelError, dateText, message, plainLabel } from "./workUi";
import IssueQuickMenu from "./IssueQuickMenu";

const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT", "IMMEDIATE"];
const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:bg-slate-900 dark:text-white";
// Route-backed native dialog: browser focus trapping and keyboard dismissal.
function IssueFormDialog({
  children,
  title,
  busy,
  onClose,
}: {
  children: ReactNode;
  title: string;
  busy: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="ph-work ph-work-form-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <button
        type="button"
        aria-label="Close issue form"
        className="ph-work-dialog-close"
        disabled={busy}
        onClick={onClose}
      >
        <X size={18} />
      </button>
      {children}
    </dialog>
  );
}
export function IssueCreatePage() {
  const { project, projectId } = useProjectWorkspace();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [versions, setVersions] = useState<WorkVersion[]>([]);
  const [versionId, setVersionId] = useState("");
  useEffect(() => {
    work
      .versions(projectId)
      .then(setVersions)
      .catch(() => setVersions([]));
  }, [projectId]);
  const [trackers, setTrackers] = useState<WorkOption[]>([]);
  const [trackerId, setTrackerId] = useState(0);
  const [initialStatus, setInitialStatus] = useState(0);
  const [creation, setCreation] = useState<IssueWorkflowContext | null>(null);
  const [transitionNote, setTransitionNote] = useState("");
  useEffect(() => {
    setCreation(null);
    if (!trackerId) return;
    let active = true;
    workflowService
      .creation(projectId, trackerId, initialStatus || undefined)
      .then((data) => {
        if (!active) return;
        setCreation(data);
        if (!initialStatus && data.statuses.length)
          setInitialStatus(data.statuses[0].id);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [projectId, trackerId, initialStatus]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [assignee, setAssignee] = useState("");
  const [start, setStart] = useState("");
  const [due, setDue] = useState("");
  const [estimate, setEstimate] = useState("");
  const [parent, setParent] = useState(searchParams.get("parentIssueId") || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    work
      .trackers(projectId)
      .then((items) => {
        setTrackers(items);
        setTrackerId(items[0]?.id || 0);
      })
      .catch((error) => setError(message(error)));
  }, [projectId]);
  const creationRequired = (key: string) =>
    creation?.fields[key] === "REQUIRED";
  async function create(e: FormEvent) {
    e.preventDefault();
    if (saving || !creation || !initialStatus || !trackerId) return;
    setSaving(true);
    setError("");
    try {
      const result = await work.createIssue(projectId, {
        trackerId,
        statusId: initialStatus,
        transitionNote,
        subject,
        description,
        priority,
        versionId: versionId ? Number(versionId) : null,
        assigneeEmployeeId: assignee ? Number(assignee) : null,
        parentIssueId: parent ? Number(parent) : null,
        startDate: start || null,
        dueDate: due || null,
        estimatedHours: estimate ? Number(estimate) : null,
      });
      navigate(`../${result.id}`, { relative: "path" });
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <IssueFormDialog
      title="New issue"
      busy={saving}
      onClose={() => navigate(`/projects/${projectId}/issues`)}
    >
      <section className="ph-work-issue-form space-y-3">
        <div>
          <Link
            to="../"
            relative="path"
            className="inline-flex items-center gap-1 text-sm text-violet-700"
          >
            <ArrowLeft size={15} /> Back to issues
          </Link>
          <h2 className="mt-2 text-2xl font-bold">New issue</h2>
          <p className="text-sm text-slate-500">
            Project: {project.projectName}
          </p>
        </div>
        {error && <PanelError text={error} />}
        <form className="ph-work-form-grid" onSubmit={create}>
          <label className="block text-sm font-semibold">
            Target version
            <select
              className={input}
              value={versionId}
              required={creationRequired("version_id")}
              onChange={(e) => setVersionId(e.target.value)}
            >
              <option value="">No target version</option>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Initial status *
            <select
              className={input}
              required
              value={initialStatus || ""}
              onChange={(e) => {
                setCreation(null);
                setInitialStatus(Number(e.target.value));
              }}
            >
              <option value="">Select permitted status</option>
              {creation?.statuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
          {creation?.noteRequired && (
            <label className="block text-sm font-semibold">
              Workflow note *
              <textarea
                className={input}
                required
                maxLength={5000}
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
              />
            </label>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm font-semibold">
              Tracker *
              <select
                required
                className={input}
                value={trackerId || ""}
                onChange={(e) => {
                  setCreation(null);
                  setInitialStatus(0);
                  setTrackerId(Number(e.target.value));
                }}
              >
                <option value="">Select tracker</option>
                {trackers.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Priority *
              <select
                className={input}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm font-semibold">
            Subject *
            <input
              required
              maxLength={240}
              className={input}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe the issue"
            />
          </label>
          <label className="block text-sm font-semibold">
            Description
            <textarea
              rows={4}
              className={input}
              required={creationRequired("description")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Steps, expected result, acceptance criteria or notes"
            />
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm font-semibold">
              Assigned to
              <select
                className={input}
                required={
                  creation?.assigneeRequired ||
                  creationRequired("assignee_employee_id")
                }
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
              >
                <option value="">Unassigned</option>
                {(creation?.assignees || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name || `Employee #${m.id}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Start date
              <input
                type="date"
                className={input}
                required={creationRequired("start_date")}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label className="text-sm font-semibold">
              Due date
              <input
                type="date"
                min={start || undefined}
                className={input}
                required={creationRequired("due_date")}
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
            <label className="text-sm font-semibold">
              Estimated hours
              <input
                type="number"
                min="0"
                step="0.25"
                className={input}
                required={creationRequired("estimated_hours")}
                value={estimate}
                onChange={(e) => setEstimate(e.target.value)}
              />
            </label>
            <label className="text-sm font-semibold">
              Parent Issue ID (optional)
              <input
                type="number"
                min="1"
                className={input}
                required={creationRequired("parent_issue_id")}
                value={parent}
                readOnly={Boolean(searchParams.get("parentIssueId"))}
                onChange={(e) => setParent(e.target.value)}
              />
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Leave empty for a main issue. To create a sub-issue, enter the
                existing parent issue number, or open that issue and use Actions
                → Add Sub-Issue (the ID fills automatically).
              </span>
            </label>
          </div>
          <p className="text-xs text-slate-500">
            Available statuses and required fields follow the configured
            workflow. Add attachments and comments after creating the issue.
          </p>
          <div className="ph-work-form-actions">
            <button
              type="submit"
              disabled={
                saving ||
                !creation ||
                !initialStatus ||
                !trackerId ||
                !subject.trim()
              }
              className="btn btn-primary"
            >
              <Plus size={16} />
              {saving ? "Creating…" : "Create issue"}
            </button>
            <Link className="btn btn-secondary" to="../" relative="path">
              Cancel
            </Link>
          </div>
        </form>
      </section>
    </IssueFormDialog>
  );
}

export function IssueDetailPage() {
  const [activityTab, setActivityTab] = useState<"comments" | "time" | "files">(
    "comments",
  );
  const { project, projectId } = useProjectWorkspace();
  const navigate = useNavigate();
  const { issueId } = useParams<{ issueId: string }>();
  const id = Number(issueId);
  const [issue, setIssue] = useState<WorkFullIssue | null>(null);
  const [comments, setComments] = useState<WorkComment[]>([]);
  const [subissues, setSubissues] = useState<WorkIssue[]>([]);
  const [times, setTimes] = useState<WorkTimeEntry[]>([]);
  const [files, setFiles] = useState<WorkAttachment[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState("");
  const [spentOn, setSpentOn] = useState(
    new Date().toLocaleDateString("en-CA"),
  );
  const [hours, setHours] = useState("1");
  const [activity, setActivity] = useState("Development");
  const [notes, setNotes] = useState("");
  const [blocker, setBlocker] = useState("");
  const reload = useCallback(async () => {
    if (!Number.isSafeInteger(id) || id < 1) {
      setError("Invalid issue ID");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const record = await work.issue(id);
      if (Number(record.project_id) !== projectId)
        throw new Error("Issue does not belong to this project");
      setIssue(record);
      const all = await Promise.allSettled([
        work.comments(id),
        work.timeEntries(id),
        work.attachments(id),
        work.subissues(id),
      ]);
      if (all[0].status === "fulfilled") setComments(all[0].value);
      if (all[1].status === "fulfilled") setTimes(all[1].value);
      if (all[2].status === "fulfilled") setFiles(all[2].value);
      if (all[3].status === "fulfilled") setSubissues(all[3].value);
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, [id, projectId]);
  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => {
    if (!loading && issue && window.location.hash === "#issue-feedback") {
      document
        .getElementById("issue-feedback")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }, [loading, issue]);
  async function action(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await reload();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function download(file: WorkAttachment) {
    try {
      const data = await work.downloadAttachment(id, file.id);
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.file_name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(message(e));
    }
  }
  if (loading) return <p>Loading issue…</p>;
  if (!issue) return <PanelError text={error || "Issue not found"} />;
  const member = project.members?.find(
    (x) => x.employeeId === issue.assignee_employee_id,
  );
  return (
    <div className="ph-work ph-work-issue-detail space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <nav
            aria-label="Issue breadcrumb"
            className="flex flex-wrap items-center gap-1 text-xs text-slate-500"
          >
            <Link
              to="../"
              relative="path"
              className="text-violet-700 hover:underline"
            >
              Issues
            </Link>
            <span aria-hidden="true">/</span>
            <span>#{issue.id}</span>
          </nav>
          <p className="mt-3 text-sm font-semibold text-violet-700">
            {issue.tracker_name} #{issue.id}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold leading-tight text-slate-900 dark:text-white">
            {issue.subject}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {project.projectName} · Updated {dateText(issue.updated_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {issue.can_edit && (
            <Link className="btn btn-secondary" to="edit">
              Edit
            </Link>
          )}
          <IssueQuickMenu
            issueId={id}
            projectId={projectId}
            canEdit={issue.can_edit}
            onChanged={() => {
              void reload();
            }}
            onDeleted={() =>
              navigate("../", { relative: "path", replace: true })
            }
          />
        </div>
      </div>
      {error && <PanelError text={error} />}
      <section className="card space-y-4 p-5" aria-label="Issue summary">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {issue.tracker_name}
          </span>
          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
            {issue.status_name}
          </span>
          <span className="text-xs text-slate-500">
            {plainLabel(issue.priority)} priority
          </span>
        </div>
        <div className="grid gap-x-8 gap-y-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
          {[
            [
              "Assigned to",
              member?.employeeName ||
                (issue.assignee_employee_id
                  ? `Employee #${issue.assignee_employee_id}`
                  : "Unassigned"),
            ],
            ["Start date", dateText(issue.start_date)],
            ["Due date", dateText(issue.due_date)],
            [
              "Estimated time",
              issue.estimated_hours ? `${issue.estimated_hours} hours` : "—",
            ],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {value}
              </p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Progress
          </span>
          <div className="h-2 w-44 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-violet-600"
              style={{
                width: `${Math.max(0, Math.min(100, issue.done_percent || 0))}%`,
              }}
            />
          </div>
          <span className="text-slate-500">
            {issue.done_percent || 0}% complete
          </span>
          {issue.parent_issue_id && (
            <Link
              to={`../${issue.parent_issue_id}`}
              relative="path"
              className="ml-auto inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline"
            >
              <GitBranch size={14} /> Parent #{issue.parent_issue_id}
            </Link>
          )}
        </div>
      </section>
      <div className="grid gap-3 items-start xl:grid-cols-[minmax(0,1fr)_290px]">
        <div className="space-y-4">
          <section className="card space-y-3 p-5">
            <h3 className="text-lg font-bold">Description</h3>
            <p className="whitespace-pre-wrap text-sm leading-6">
              {issue.description || "No description provided."}
            </p>
          </section>
          <section className="card space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold">Sub-Issues ({subissues.length})</h3>
              <Link
                to={`../new?parentIssueId=${id}`}
                relative="path"
                className="inline-flex items-center gap-1 rounded-lg border border-violet-200 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-50"
              >
                <Plus size={14} /> Add Sub-Issue
              </Link>
            </div>
            {subissues.length ? (
              <ul className="space-y-2">
                {subissues.map((child) => (
                  <li
                    key={child.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                  >
                    <Link
                      className="text-sm font-semibold text-violet-700"
                      to={`../${child.id}`}
                      relative="path"
                    >
                      #{child.id} · {child.subject}
                    </Link>
                    <span className="text-xs text-slate-500">
                      {child.status_name}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No sub-issues yet.</p>
            )}
          </section>
          <div
            className="ph-work-switch ph-work-detail-tabs"
            aria-label="Issue activity"
          >
            {(
              [
                ["comments", "Comments"],
                ["time", "Time entries"],
                ["files", "Attachments"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={activityTab === key}
                onClick={() => setActivityTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <section
            hidden={activityTab !== "comments"}
            id="issue-feedback"
            className="card space-y-3 p-4"
          >
            <h3 className="flex items-center gap-2 text-lg font-bold">
              <MessageSquare size={18} /> Activity & Feedback ({comments.length}
              )
            </h3>
            <p className="text-xs text-slate-500">
              Discussion history on this issue, oldest first. All entries are
              saved against the same issue.
            </p>
            {comments.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border-l-4 border-l-violet-300 bg-slate-50 p-3 dark:bg-slate-800/40"
              >
                <p className="text-xs text-slate-500">
                  Employee #{c.author_employee_id} ·{" "}
                  {String(c.created_at || "").slice(0, 19)}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm">{c.body}</p>
              </div>
            ))}
            {!comments.length && (
              <p className="text-sm text-slate-500">No comments yet.</p>
            )}
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await work.comment(id, comment);
                  setComment("");
                });
              }}
            >
              <label className="block text-sm font-semibold">
                Add feedback / comment
                <textarea
                  required
                  className={input}
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </label>
              <button
                disabled={busy || !comment.trim()}
                className="btn btn-primary"
              >
                Post feedback / comment
              </button>
            </form>
          </section>
          <section
            hidden={activityTab !== "time"}
            className="card space-y-3 p-4"
          >
            <h3 className="flex items-center gap-2 text-lg font-bold">
              <Clock3 size={18} /> Spent time
            </h3>
            {times.map((t) => (
              <div
                key={t.id}
                className="flex justify-between border-b pb-2 text-sm"
              >
                <span>
                  {dateText(t.spent_on)} · {t.activity}
                </span>
                <strong>{t.hours} hours</strong>
              </div>
            ))}
            {!times.length && (
              <p className="text-sm text-slate-500">No hours logged yet.</p>
            )}
            <form
              className="grid gap-3 md:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await work.logTime(
                    id,
                    spentOn,
                    Number(hours),
                    activity,
                    notes,
                  );
                  setNotes("");
                });
              }}
            >
              <label className="text-sm">
                Date
                <input
                  required
                  type="date"
                  className={input}
                  value={spentOn}
                  onChange={(e) => setSpentOn(e.target.value)}
                />
              </label>
              <label className="text-sm">
                Hours
                <input
                  required
                  type="number"
                  step="0.25"
                  min="0.25"
                  className={input}
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </label>
              <label className="text-sm">
                Activity
                <input
                  required
                  className={input}
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                />
              </label>
              <label className="text-sm">
                Notes
                <input
                  className={input}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              <div>
                <button disabled={busy} className="btn btn-primary">
                  Log time
                </button>
              </div>
            </form>
          </section>
          <section
            hidden={activityTab !== "files"}
            className="card space-y-3 p-4"
          >
            <h3 className="text-lg font-bold">Attachments ({files.length})</h3>
            {files.map((f) => (
              <div
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <span>
                  {f.file_name} · {Math.ceil(f.file_size / 1024)} KB
                </span>
                <div className="flex gap-2">
                  <button
                    className="btn btn-secondary"
                    onClick={() => void download(f)}
                  >
                    Download
                  </button>
                  <button
                    className="btn btn-secondary"
                    aria-label={`Delete ${f.file_name}`}
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Delete this attachment?"))
                        void action(() => work.deleteAttachment(id, f.id));
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm">
              <FileUp size={16} /> Upload PDF / PNG / JPG / TXT (max 5 MB)
              <input
                type="file"
                className="sr-only"
                accept=".pdf,.png,.jpg,.jpeg,.txt"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void action(() => work.uploadAttachment(id, file));
                  e.target.value = "";
                }}
              />
            </label>
          </section>
        </div>
        <aside className="space-y-4">
          <IssueWorkflowPanel issue={issue} onSaved={reload} />
          <section className="card space-y-3 p-5">
            <h3 className="font-bold">Dependency</h3>
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await work.addDependency(id, Number(blocker));
                  setBlocker("");
                });
              }}
            >
              <label className="text-sm">
                Blocked by issue ID
                <input
                  required
                  min="1"
                  type="number"
                  className={input}
                  value={blocker}
                  onChange={(e) => setBlocker(e.target.value)}
                />
              </label>
              <button className="btn btn-secondary" disabled={!blocker || busy}>
                Add dependency
              </button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function IssueEditPage() {
  const { project, projectId } = useProjectWorkspace();
  const { issueId } = useParams<{ issueId: string }>();
  const id = Number(issueId);
  const navigate = useNavigate();
  const [versions, setVersions] = useState<WorkVersion[]>([]);
  useEffect(() => {
    work
      .versions(projectId)
      .then(setVersions)
      .catch(() => setVersions([]));
  }, [projectId]);
  const [issue, setIssue] = useState<WorkFullIssue | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    work
      .issue(id)
      .then((x) => {
        if (Number(x.project_id) !== projectId)
          throw new Error("Issue does not belong to this project");
        setIssue(x);
      })
      .catch((e) => setError(message(e)));
  }, [id, projectId]);
  const field = (key: keyof WorkFullIssue, value: unknown) =>
    setIssue((prev) => (prev ? { ...prev, [key]: value } : prev));
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!issue) return;
    setBusy(true);
    setError("");
    try {
      await work.updateIssue(id, {
        subject: issue.subject,
        description: issue.description,
        priority: issue.priority,
        assigneeEmployeeId: issue.assignee_employee_id || null,
        versionId: issue.version_id ?? null,
        parentIssueId: issue.parent_issue_id || null,
        startDate: issue.start_date || null,
        dueDate: issue.due_date || null,
        estimatedHours: issue.estimated_hours ?? null,
        donePercent: Number(issue.done_percent || 0),
      });
      navigate("../", { relative: "path" });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  if (!issue)
    return error ? <PanelError text={error} /> : <p>Loading issue…</p>;
  const permission = (key: string) => ({
    disabled:
      busy || !issue.can_edit || issue.field_rules?.[key] === "READ_ONLY",
    required: key === "subject" || issue.field_rules?.[key] === "REQUIRED",
  });
  return (
    <IssueFormDialog
      title={`Edit issue #${id}`}
      busy={busy}
      onClose={() => navigate(`/projects/${projectId}/issues/${id}`)}
    >
      <section className="ph-work-issue-form space-y-3">
        <Link to="../" relative="path" className="text-sm text-violet-700">
          ← Back to issue
        </Link>
        <h2 className="text-2xl font-bold">Edit issue #{id}</h2>
        {error && <PanelError text={error} />}
        <form className="ph-work-form-grid" onSubmit={submit}>
          <label className="block text-sm font-semibold">
            Target version
            <select
              className={input}
              {...permission("version_id")}
              value={issue.version_id ?? ""}
              onChange={(e) =>
                field(
                  "version_id",
                  e.target.value ? Number(e.target.value) : null,
                )
              }
            >
              <option value="">No target version</option>
              {issue.version_id &&
                !versions.some((v) => v.id === issue.version_id) && (
                  <option value={issue.version_id}>
                    Version #{issue.version_id}
                  </option>
                )}
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Subject *
            <input
              maxLength={240}
              className={input}
              {...permission("subject")}
              value={issue.subject}
              onChange={(e) => field("subject", e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Description
            <textarea
              rows={4}
              className={input}
              {...permission("description")}
              value={issue.description || ""}
              onChange={(e) => field("description", e.target.value)}
            />
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm">
              Priority
              <select
                className={input}
                {...permission("priority")}
                value={issue.priority}
                onChange={(e) => field("priority", e.target.value)}
              >
                {PRIORITIES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Assignee
              <select
                className={input}
                {...permission("assignee_employee_id")}
                value={issue.assignee_employee_id ?? ""}
                onChange={(e) =>
                  field(
                    "assignee_employee_id",
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
              >
                <option value="">Unassigned</option>
                {(project.members || []).map((m) => (
                  <option key={m.employeeId} value={m.employeeId}>
                    {m.employeeName || `Employee #${m.employeeId}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Parent Issue ID (optional)
              <input
                type="number"
                min="1"
                className={input}
                {...permission("parent_issue_id")}
                value={issue.parent_issue_id ?? ""}
                onChange={(e) =>
                  field(
                    "parent_issue_id",
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
              />
              <span className="mt-1 block text-xs text-slate-500">
                Enter an issue number from this same project, or leave empty for
                a main issue.
              </span>
            </label>
            <label className="text-sm">
              Start date
              <input
                {...permission("start_date")}
                type="date"
                className={input}
                value={
                  dateText(issue.start_date) === "—"
                    ? ""
                    : dateText(issue.start_date)
                }
                onChange={(e) => field("start_date", e.target.value || null)}
              />
            </label>
            <label className="text-sm">
              Due date
              <input
                {...permission("due_date")}
                type="date"
                className={input}
                value={
                  dateText(issue.due_date) === "—"
                    ? ""
                    : dateText(issue.due_date)
                }
                onChange={(e) => field("due_date", e.target.value || null)}
              />
            </label>
            <label className="text-sm">
              Estimated hours
              <input
                type="number"
                min="0"
                step="0.25"
                className={input}
                {...permission("estimated_hours")}
                value={issue.estimated_hours ?? ""}
                onChange={(e) =>
                  field(
                    "estimated_hours",
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
              />
            </label>
            <label className="text-sm">
              % completed
              <input
                type="number"
                min="0"
                max="100"
                className={input}
                {...permission("done_percent")}
                value={issue.done_percent || 0}
                onChange={(e) => field("done_percent", Number(e.target.value))}
              />
            </label>
          </div>
          <div className="ph-work-form-actions">
            <button
              className="btn btn-primary"
              disabled={busy || !issue.can_edit}
            >
              {busy ? "Saving…" : "Save changes"}
            </button>
            <Link className="btn btn-secondary" to="../" relative="path">
              Cancel
            </Link>
          </div>
        </form>
      </section>
    </IssueFormDialog>
  );
}
