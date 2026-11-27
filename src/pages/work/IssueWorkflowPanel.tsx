import { useEffect, useState } from "react";
import type { WorkFullIssue } from "../../services/workManagementApi";
import { workManagementApi as work } from "../../services/workManagementApi";
import {
  workflowService,
  type IssueWorkflowContext,
  type IssueHistory,
} from "../../services/workflowService";
import { message, PanelError } from "./workUi";

export default function IssueWorkflowPanel({
  issue,
  onSaved,
}: {
  issue: WorkFullIssue;
  onSaved: () => Promise<void>;
}) {
  const [statusId, setStatusId] = useState(issue.status_id);
  const [assignee, setAssignee] = useState(
    String(issue.assignee_employee_id ?? ""),
  );
  const [note, setNote] = useState("");
  const [context, setContext] = useState<IssueWorkflowContext | null>(null);
  const [history, setHistory] = useState<IssueHistory[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setStatusId(issue.status_id);
    setAssignee(String(issue.assignee_employee_id ?? ""));
  }, [issue]);
  useEffect(() => {
    let active = true;
    setContext(null);
    workflowService
      .issue(issue.id, statusId)
      .then((value) => {
        if (active) setContext(value);
      })
      .catch((err) => {
        if (active) setError(message(err));
      });
    return () => {
      active = false;
    };
  }, [issue, statusId]);
  useEffect(() => {
    let active = true;
    workflowService
      .history(issue.id)
      .then((value) => {
        if (active) setHistory(value);
      })
      .catch((err) => {
        if (active) setError(message(err));
      });
    return () => {
      active = false;
    };
  }, [issue]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !context) return;
    setBusy(true);
    setError("");
    try {
      await work.changeStatus(
        issue.id,
        statusId,
        note,
        assignee ? Number(assignee) : undefined,
      );
      setNote("");
      await onSaved();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="issue-status" className="card space-y-4 p-5">
      <h3 className="font-bold">Change status</h3>
      {error && <PanelError text={error} />}
      <form className="space-y-3" onSubmit={(event) => void submit(event)}>
        <label className="block text-sm">
          Next status
          <select
            className="mt-1 w-full rounded border p-2"
            disabled={busy || !context || !issue.can_edit}
            value={statusId}
            onChange={(event) => setStatusId(Number(event.target.value))}
          >
            <option value={issue.status_id}>
              {issue.status_name || "Current status"}
            </option>
            {context?.statuses
              .filter((status) => status.id !== issue.status_id)
              .map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
          </select>
        </label>
        <label className="block text-sm">
          Assignee
          <select
            className="mt-1 w-full rounded border p-2"
            value={assignee}
            disabled={
              busy ||
              !context ||
              context.fields.assignee_employee_id === "READ_ONLY"
            }
            required={context?.assigneeRequired}
            onChange={(event) => setAssignee(event.target.value)}
          >
            <option value="">Keep current assignment</option>
            {context?.assignees.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Transition note
          <textarea
            className="mt-1 w-full rounded border p-2"
            rows={3}
            maxLength={5000}
            value={note}
            required={context?.noteRequired}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <button
          className="btn btn-primary"
          disabled={
            busy || !context || statusId === issue.status_id || !issue.can_edit
          }
        >
          {busy ? "Saving…" : "Apply transition"}
        </button>
      </form>
      <h3 className="border-t pt-3 font-bold">Change history</h3>
      {history.map((entry) => (
        <article key={entry.id} className="rounded border p-3 text-sm">
          <p className="font-semibold">
            {entry.actor_name} ·{" "}
            {String(entry.created_at).replace("T", " ").slice(0, 19)}
          </p>
          <dl className="mt-2 space-y-1">
            {Object.entries(
              typeof entry.changes_json === "string"
                ? (JSON.parse(entry.changes_json) as Record<string, unknown>)
                : entry.changes_json,
            ).map(([field, change]) => {
              const value = change as { from: unknown; to: unknown };
              return (
                <div key={field}>
                  <dt className="inline font-medium">
                    {field.replaceAll("_", " ")}
                  </dt>
                  <dd className="inline">
                    {" "}
                    · {String(value.from ?? "Empty")} →{" "}
                    {String(value.to ?? "Empty")}
                  </dd>
                </div>
              );
            })}
          </dl>
          {entry.note && (
            <p className="mt-2 whitespace-pre-wrap">{entry.note}</p>
          )}
        </article>
      ))}
      {!history.length && (
        <p className="text-sm text-slate-500">No recorded changes yet.</p>
      )}
    </section>
  );
}
