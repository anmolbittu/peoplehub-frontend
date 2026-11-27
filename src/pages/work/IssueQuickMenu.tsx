import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import {
  workManagementApi as work,
  type WorkFullIssue,
  type WorkOption,
} from "../../services/workManagementApi";
import { apiErrorMessage } from "../../services/api";
import {
  projectAdvancedApi as advanced,
  type Member,
} from "../../services/projectAdvancedApi";
import type { WorkComment } from "../../services/workManagementApi";

/**
 * A nested, in-place issue action menu. The issue API remains responsible for
 * company isolation, workflow transitions and mutating-action permissions.
 */
type Action =
  | "view"
  | "comments"
  | "edit"
  | "status"
  | "feedback"
  | "subissue"
  | "priority"
  | "assignee"
  | "progress"
  | "delete";
type IssueWithPermissions = WorkFullIssue & {
  can_delete?: boolean;
  can_edit?: boolean;
};

export type IssueQuickMenuProps = {
  issueId: number;
  projectId: number;
  onChanged?: () => void;
  onDeleted?: () => void;
  /** Optional list-side hint. The server independently authorizes every action. */
  canEdit?: boolean;
};

const field =
  "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-600 dark:bg-slate-950 dark:text-white";
const button =
  "w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-violet-500 dark:hover:bg-slate-800";
const priorities = ["LOW", "NORMAL", "MEDIUM", "HIGH", "URGENT", "IMMEDIATE"];
const prettify = (value: string) => value.replaceAll("_", " ");

export default function IssueQuickMenu({
  issueId,
  projectId,
  onChanged,
  onDeleted,
  canEdit,
}: IssueQuickMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Action | null>(null);
  const [issue, setIssue] = useState<IssueWithPermissions | null>(null);
  const [statuses, setStatuses] = useState<WorkOption[]>([]);
  const [trackers, setTrackers] = useState<WorkOption[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [comments, setComments] = useState<WorkComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [statusId, setStatusId] = useState(0);
  const [note, setNote] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [assigneeId, setAssigneeId] = useState("");
  const [progress, setProgress] = useState(0);
  const [childSubject, setChildSubject] = useState("");
  const [childDescription, setChildDescription] = useState("");
  const [childTrackerId, setChildTrackerId] = useState(0);
  const [createdChildId, setCreatedChildId] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActive(null);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (active) setActive(null);
        else setOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, active]);

  async function refreshIssue() {
    const record = (await work.issue(issueId)) as IssueWithPermissions;
    if (Number(record.project_id) !== projectId)
      throw new Error("Issue does not belong to this project.");
    setIssue(record);
    setSubject(record.subject);
    setDescription(record.description || "");
    setStatusId(record.status_id);
    setPriority(record.priority);
    setAssigneeId(
      record.assignee_employee_id ? String(record.assignee_employee_id) : "",
    );
    setProgress(record.done_percent ?? 0);
    return record;
  }

  async function toggle() {
    if (open) {
      setOpen(false);
      setActive(null);
      return;
    }
    setOpen(true);
    setActive(null);
    setError("");
    setNotice("");
    setLoading(true);
    try {
      await Promise.all([
        refreshIssue(),
        work
          .statuses(projectId)
          .then(setStatuses)
          .catch(() => setStatuses([])),
        work
          .trackers(projectId)
          .then((items) => {
            setTrackers(items);
            setChildTrackerId(items[0]?.id ?? 0);
          })
          .catch(() => setTrackers([])),
        advanced
          .members(projectId)
          .then(setMembers)
          .catch(() => setMembers([])),
      ]);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  function choose(next: Action) {
    setActive(next);
    setError("");
    setNotice("");
    setNote("");
    setCreatedChildId(null);
    if (next === "comments") {
      void work
        .comments(issueId)
        .then(setComments)
        .catch((e) => setError(apiErrorMessage(e)));
    }
  }

  async function run(
    operation: () => Promise<unknown>,
    success: string,
    deleted = false,
  ) {
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await operation();
      if (deleted) {
        setOpen(false);
        setActive(null);
        onDeleted?.();
      } else {
        await refreshIssue();
        onChanged?.();
        setNotice(success);
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!issue || !active) return;
    if (active === "status") {
      const selected = statuses.find((s) => s.id === statusId);
      if (
        ["FEEDBACK", "REJECTED"].includes(selected?.code || "") &&
        !note.trim()
      ) {
        setError("Explain why this issue was sent for feedback or rejected.");
        return;
      }
      await run(
        () => work.changeStatus(issueId, statusId, note.trim()),
        "Status updated.",
      );
    } else if (active === "feedback") {
      if (!note.trim()) {
        setError("Feedback cannot be empty.");
        return;
      }
      await run(() => work.comment(issueId, note.trim()), "Feedback added.");
      setNote("");
    } else if (active === "priority") {
      // Editing the full issue preserves the hidden historical target version.
      await update({ priority });
    } else if (active === "assignee") {
      await update({
        assigneeEmployeeId: assigneeId ? Number(assigneeId) : null,
      });
    } else if (active === "progress") {
      await update({ donePercent: progress });
    } else if (active === "edit") {
      if (!subject.trim()) {
        setError("Subject is required.");
        return;
      }
      await update({ subject: subject.trim(), description });
    } else if (active === "subissue") {
      if (!childSubject.trim() || !childTrackerId) {
        setError("Tracker and subject are required.");
        return;
      }
      setSaving(true);
      setError("");
      setNotice("");
      try {
        const child = await work.createIssue(projectId, {
          subject: childSubject.trim(),
          description: childDescription,
          trackerId: childTrackerId,
          priority: issue.priority,
          parentIssueId: issueId,
          assigneeEmployeeId: null,
        });
        setCreatedChildId(child.id);
        setNotice(`Sub-issue #${child.id} created.`);
        setChildSubject("");
        setChildDescription("");
        onChanged?.();
      } catch (e) {
        setError(apiErrorMessage(e));
      } finally {
        setSaving(false);
      }
    } else if (active === "delete") {
      if (!issue.can_delete) {
        setError("You do not have permission to delete this issue.");
        return;
      }
      await run(() => work.deleteIssue(issueId), "Issue deleted.", true);
    }
  }

  async function update(changes: Record<string, unknown>) {
    if (!issue) return;
    await run(
      () =>
        work.updateIssue(issueId, {
          subject: issue.subject,
          description: issue.description || "",
          priority: issue.priority,
          assigneeEmployeeId: issue.assignee_employee_id ?? null,
          versionId: issue.version_id ?? null,
          parentIssueId: issue.parent_issue_id ?? null,
          startDate: issue.start_date ?? null,
          dueDate: issue.due_date ?? null,
          estimatedHours: issue.estimated_hours ?? null,
          donePercent: issue.done_percent ?? 0,
          ...changes,
        }),
      "Issue updated.",
    );
  }

  const canUpdate = canEdit !== false && issue?.can_edit !== false;
  const options: Array<{
    key: Action;
    label: string;
    restricted?: boolean;
    danger?: boolean;
  }> = [
    { key: "view", label: "View details" },
    { key: "comments", label: "Comment history" },
    { key: "edit", label: "Edit issue", restricted: true },
    { key: "status", label: "Change status" },
    { key: "priority", label: "Change priority", restricted: true },
    { key: "assignee", label: "Change assignee", restricted: true },
    { key: "progress", label: "Update progress", restricted: true },
    { key: "feedback", label: "Add feedback" },
    { key: "subissue", label: "Add sub-issue", restricted: true },
    ...(issue?.can_delete
      ? [{ key: "delete" as Action, label: "Delete issue", danger: true }]
      : []),
  ];
  const actions = options.filter((x) => !x.restricted || canUpdate);

  return (
    <div className="relative shrink-0" ref={rootRef}>
      <button
        type="button"
        aria-label={`More actions for issue #${issueId}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        onClick={() => void toggle()}
      >
        <Ellipsis size={20} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={`Issue #${issueId} actions`}
          className="absolute right-0 top-full z-50 mt-2 max-h-[min(75vh,620px)] w-[min(340px,90vw)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        >
          {loading ? (
            <p className="p-3 text-sm text-slate-500">Loading issue actions…</p>
          ) : (
            <>
              {active ? (
                <>
                  <button
                    type="button"
                    className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-violet-700"
                    onClick={() => {
                      setActive(null);
                      setError("");
                      setNotice("");
                    }}
                  >
                    <ChevronLeft size={16} /> Back to actions
                  </button>
                  <div className="border-t border-slate-200 pt-3 dark:border-slate-700">
                    <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
                      {actions.find((x) => x.key === active)?.label}
                    </h4>
                    {active === "view" && issue && (
                      <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">
                        <p className="font-bold">
                          #{issue.id} — {issue.subject}
                        </p>
                        <p>
                          <strong>Tracker:</strong> {issue.tracker_name}
                        </p>
                        <p>
                          <strong>Status:</strong> {issue.status_name}
                        </p>
                        <p>
                          <strong>Priority:</strong> {prettify(issue.priority)}
                        </p>
                        <p>
                          <strong>Progress:</strong> {issue.done_percent ?? 0}%
                        </p>
                        {issue.parent_issue_id != null && (
                          <p>
                            <strong>Parent:</strong> #{issue.parent_issue_id}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                          {issue.description || "No description"}
                        </p>
                      </div>
                    )}
                    {active === "comments" && (
                      <div className="max-h-64 space-y-2 overflow-y-auto">
                        {!comments.length && (
                          <p className="text-xs text-slate-500">
                            No comments yet, or still loading.
                          </p>
                        )}
                        {comments.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800"
                          >
                            <p className="font-semibold">
                              Employee #{c.author_employee_id} ·{" "}
                              {String(c.created_at || "").slice(0, 16)}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {active !== "view" && active !== "comments" && (
                      <form
                        onSubmit={(e) => void submit(e)}
                        className="space-y-3"
                      >
                        {active === "edit" && (
                          <>
                            <label className="block text-xs font-semibold">
                              Subject
                              <input
                                required
                                maxLength={240}
                                className={field}
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                              />
                            </label>
                            <label className="block text-xs font-semibold">
                              Description
                              <textarea
                                className={field}
                                rows={4}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                              />
                            </label>
                          </>
                        )}
                        {active === "status" && (
                          <>
                            <label className="block text-xs font-semibold">
                              Next status
                              <select
                                className={field}
                                value={statusId}
                                onChange={(e) =>
                                  setStatusId(Number(e.target.value))
                                }
                              >
                                {statuses
                                  .filter(
                                    (s) =>
                                      s.id === issue?.status_id ||
                                      issue?.allowed_statuses?.some(
                                        (x) => x.id === s.id,
                                      ),
                                  )
                                  .map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.label}
                                    </option>
                                  ))}
                              </select>
                            </label>
                            <label className="block text-xs font-semibold">
                              Note / reason
                              <textarea
                                className={field}
                                rows={3}
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="Required for Feedback or Rejected"
                              />
                            </label>
                            <p className="text-xs text-slate-500">
                              Only configured role-based transitions will be
                              accepted by the backend.
                            </p>
                          </>
                        )}
                        {active === "feedback" && (
                          <label className="block text-xs font-semibold">
                            Feedback
                            <textarea
                              required
                              className={field}
                              rows={4}
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              placeholder="Add a comment or request changes…"
                            />
                          </label>
                        )}
                        {active === "priority" && (
                          <label className="block text-xs font-semibold">
                            Priority
                            <select
                              className={field}
                              value={priority}
                              onChange={(e) => setPriority(e.target.value)}
                            >
                              {priorities.map((p) => (
                                <option key={p} value={p}>
                                  {prettify(p)}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        {active === "assignee" && (
                          <label className="block text-xs font-semibold">
                            Project member
                            <select
                              className={field}
                              value={assigneeId}
                              onChange={(e) => setAssigneeId(e.target.value)}
                            >
                              <option value="">Unassigned</option>
                              {assigneeId &&
                                !members.some(
                                  (m) => String(m.employee_id) === assigneeId,
                                ) && (
                                  <option value={assigneeId}>
                                    Current employee #{assigneeId}
                                  </option>
                                )}
                              {members
                                .filter((m) => !!m.is_active)
                                .map((m) => (
                                  <option
                                    key={m.employee_id}
                                    value={m.employee_id}
                                  >
                                    {m.employee_name} · {m.employee_code}
                                  </option>
                                ))}
                            </select>
                          </label>
                        )}
                        {active === "progress" && (
                          <label className="block text-xs font-semibold">
                            Progress
                            <select
                              className={field}
                              value={progress}
                              onChange={(e) =>
                                setProgress(Number(e.target.value))
                              }
                            >
                              {Array.from({ length: 11 }, (_, i) => i * 10).map(
                                (p) => (
                                  <option key={p} value={p}>
                                    {p}%
                                  </option>
                                ),
                              )}
                            </select>
                          </label>
                        )}
                        {active === "subissue" && (
                          <>
                            <p className="text-xs text-slate-500">
                              Parent issue: #{issueId}. The link is set
                              automatically.
                            </p>
                            <label className="block text-xs font-semibold">
                              Tracker
                              <select
                                className={field}
                                value={childTrackerId}
                                onChange={(e) =>
                                  setChildTrackerId(Number(e.target.value))
                                }
                              >
                                {trackers.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block text-xs font-semibold">
                              Subject
                              <input
                                required
                                maxLength={240}
                                className={field}
                                value={childSubject}
                                onChange={(e) =>
                                  setChildSubject(e.target.value)
                                }
                                placeholder="Sub-issue subject"
                              />
                            </label>
                            <label className="block text-xs font-semibold">
                              Description
                              <textarea
                                className={field}
                                rows={3}
                                value={childDescription}
                                onChange={(e) =>
                                  setChildDescription(e.target.value)
                                }
                              />
                            </label>
                            {createdChildId !== null && (
                              <p className="text-xs text-emerald-700">
                                Sub-issue #{createdChildId} is linked to #
                                {issueId}.
                              </p>
                            )}
                          </>
                        )}
                        {active === "delete" && (
                          <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                            <p className="font-bold">
                              Delete issue #{issueId}?
                            </p>
                            <p>
                              This soft-deletes the issue. Comments and time
                              entries are preserved. Existing active sub-issues
                              must be handled first.
                            </p>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="flex-1 rounded-lg border px-3 py-2 text-sm"
                            disabled={saving}
                            onClick={() => setActive(null)}
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={
                              saving ||
                              (active === "status" &&
                                statusId === issue?.status_id)
                            }
                            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 ${active === "delete" ? "bg-red-600" : "bg-violet-600"}`}
                          >
                            {saving
                              ? "Saving…"
                              : active === "delete"
                                ? "Confirm delete"
                                : active === "subissue"
                                  ? "Create"
                                  : "Save"}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Issue #{issueId}
                  </p>
                  {actions.map((option) => (
                    <button
                      key={option.key}
                      role="menuitem"
                      type="button"
                      className={`${button} flex items-center justify-between gap-2 ${option.danger ? "text-red-700" : "text-slate-800 dark:text-slate-100"}`}
                      onClick={() => choose(option.key)}
                    >
                      {option.label}
                      <ChevronRight size={15} className="text-slate-400" />
                    </button>
                  ))}
                </>
              )}
            </>
          )}
          {error && (
            <p
              role="alert"
              className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="mt-2 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-700"
            >
              {notice}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
