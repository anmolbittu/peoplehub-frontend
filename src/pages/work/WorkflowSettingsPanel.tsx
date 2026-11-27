import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  workflowService as service,
  type Transition,
  type WorkflowMatrix,
  type WorkflowMetadata,
} from "../../services/workflowService";
import { message, PanelError } from "./workUi";

const input =
  "rounded-lg border border-slate-300 bg-white p-2 text-sm dark:bg-slate-900";
const label = (code: string) => code.replaceAll("_", " ");
const empty = (): WorkflowMatrix => ({
  revision: 0,
  transitions: [],
  fields: [],
});
const conditions = ["ANY", "AUTHOR", "ASSIGNEE"] as const;

export default function WorkflowSettingsPanel() {
  const [metadata, setMetadata] = useState<WorkflowMetadata>({
    roles: [],
    trackers: [],
    statuses: [],
    fields: [],
  });
  const [tracker, setTracker] = useState(0);
  const [role, setRole] = useState("");
  const [matrix, setMatrix] = useState<WorkflowMatrix>(empty);
  const [tab, setTab] = useState<"transitions" | "fields">("transitions");
  const [usedOnly, setUsedOnly] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [roleCode, setRoleCode] = useState("");
  const [roleLabel, setRoleLabel] = useState("");
  const [createAllowed, setCreateAllowed] = useState(true);
  const [editAllowed, setEditAllowed] = useState(true);

  useEffect(() => {
    let active = true;
    service
      .metadata()
      .then((data) => {
        if (!active) return;
        setMetadata(data);
        setTracker(data.trackers[0]?.id ?? 0);
        setRole(data.roles[0]?.code ?? "");
      })
      .catch((err) => {
        if (active) setError(message(err));
      });
    return () => {
      active = false;
    };
  }, []);

  function select(nextRole: string, nextTracker: number) {
    if (dirty && !window.confirm("Discard unsaved workflow changes?")) return;
    setRole(nextRole);
    setTracker(nextTracker);
    setLoaded(false);
    setDirty(false);
    setNotice("");
    setError("");
  }
  async function load() {
    if (!tracker || !role || busy) return;
    if (dirty && !window.confirm("Discard unsaved workflow changes?")) return;
    setBusy(true);
    setError("");
    setLoaded(false);
    try {
      setMatrix(await service.load(tracker, role));
      setLoaded(true);
      setDirty(false);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setMatrix(await service.save(tracker, role, matrix));
      setDirty(false);
      setNotice("Workflow saved.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  async function addRole(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await service.addRole({
        code: roleCode.trim().toUpperCase(),
        label: roleLabel.trim(),
        canCreate: createAllowed,
        canEdit: editAllowed,
      });
      setMetadata(await service.metadata());
      setRoleCode("");
      setRoleLabel("");
      setNotice("Project role added.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  function toggle(
    from: number,
    to: number,
    condition: Transition["condition"],
  ) {
    const exists = matrix.transitions.some(
      (row) =>
        row.fromStatusId === from &&
        row.toStatusId === to &&
        row.condition === condition,
    );
    const transitions = exists
      ? matrix.transitions.filter(
          (row) =>
            !(
              row.fromStatusId === from &&
              row.toStatusId === to &&
              row.condition === condition
            ),
        )
      : [
          ...matrix.transitions,
          {
            fromStatusId: from,
            toStatusId: to,
            condition,
            noteRequired: false,
            assigneeRequired: false,
            assigneeRole: null,
          },
        ];
    setMatrix({ ...matrix, transitions });
    setDirty(true);
  }
  function changeRequirement(index: number, changes: Partial<Transition>) {
    setMatrix((current) => ({
      ...current,
      transitions: current.transitions.map((row, i) =>
        i === index ? { ...row, ...changes } : row,
      ),
    }));
    setDirty(true);
  }
  const used = new Set(
    matrix.transitions.flatMap((row) => [row.fromStatusId, row.toStatusId]),
  );
  const statuses = usedOnly
    ? metadata.statuses.filter((status) => used.has(status.id))
    : metadata.statuses;
  const name = (id: number) =>
    id === 0
      ? "New issue"
      : (metadata.statuses.find((status) => status.id === id)?.label ??
        String(id));
  function transitionTable(condition: Transition["condition"]) {
    const sources =
      condition === "ANY"
        ? [{ id: 0, label: "New issue" }, ...statuses]
        : statuses;
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="p-2 text-left">Current status</th>
              {statuses.map((status) => (
                <th key={status.id} className="p-2">
                  {status.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sources.map((from) => (
              <tr key={from.id} className="border-t">
                <th className="p-2 text-left font-medium">{from.label}</th>
                {statuses.map((to) => (
                  <td key={to.id} className="p-2 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${condition} ${from.label} to ${to.label}`}
                      disabled={busy || from.id === to.id}
                      checked={
                        from.id === to.id ||
                        matrix.transitions.some(
                          (row) =>
                            row.fromStatusId === from.id &&
                            row.toStatusId === to.id &&
                            row.condition === condition,
                        )
                      }
                      onChange={() => toggle(from.id, to.id, condition)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="card space-y-4 p-5">
      <h2 className="text-xl font-bold">Workflow</h2>
      {error && <PanelError text={error} />}
      {notice && (
        <p role="status" className="text-green-700">
          {notice}
        </p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Project role
          <select
            className={`${input} ml-2`}
            value={role}
            disabled={busy}
            onChange={(event) => select(event.target.value, tracker)}
          >
            {metadata.roles.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Tracker
          <select
            className={`${input} ml-2`}
            value={tracker}
            disabled={busy}
            onChange={(event) => select(role, Number(event.target.value))}
          >
            {metadata.trackers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || !tracker || !role}
          onClick={() => void load()}
        >
          Edit
        </button>
      </div>
      {loaded && (
        <>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary"
              aria-pressed={tab === "transitions"}
              onClick={() => setTab("transitions")}
            >
              Status transitions
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              aria-pressed={tab === "fields"}
              onClick={() => setTab("fields")}
            >
              Field permissions
            </button>
          </div>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={usedOnly}
              onChange={(event) => setUsedOnly(event.target.checked)}
            />
            Only show statuses used in this role and tracker workflow
          </label>
          {tab === "transitions" ? (
            <>
              {transitionTable("ANY")}
              {conditions
                .filter((condition) => condition !== "ANY")
                .map((condition) => (
                  <details key={condition} className="rounded border p-3">
                    <summary className="cursor-pointer text-sm">
                      Additional transitions when the user is the{" "}
                      {condition === "AUTHOR" ? "author" : "assignee"}
                    </summary>
                    {transitionTable(condition)}
                  </details>
                ))}
              <details className="rounded border p-3">
                <summary className="cursor-pointer text-sm">
                  Transition notes and handoffs
                </summary>
                <div className="mt-3 space-y-3">
                  {matrix.transitions.map((row, index) => (
                    <div
                      key={`${row.condition}:${row.fromStatusId}:${row.toStatusId}`}
                      className="flex flex-wrap items-center gap-3 border-b pb-3 text-sm"
                    >
                      <span>
                        {name(row.fromStatusId)} → {name(row.toStatusId)} ·{" "}
                        {row.condition}
                      </span>
                      <label>
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={row.noteRequired}
                          onChange={(event) =>
                            changeRequirement(index, {
                              noteRequired: event.target.checked,
                            })
                          }
                        />{" "}
                        Require note
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={row.assigneeRequired}
                          onChange={(event) =>
                            changeRequirement(index, {
                              assigneeRequired: event.target.checked,
                            })
                          }
                        />{" "}
                        Require assignee
                      </label>
                      <label>
                        Recipient role
                        <select
                          className={`${input} ml-2`}
                          disabled={busy}
                          value={row.assigneeRole ?? ""}
                          onChange={(event) =>
                            changeRequirement(index, {
                              assigneeRole: event.target.value || null,
                            })
                          }
                        >
                          <option value="">Any project member</option>
                          {metadata.roles.map((item) => (
                            <option key={item.code} value={item.code}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ))}
                </div>
              </details>
            </>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="p-2 text-left">Field</th>
                    {statuses.map((status) => (
                      <th key={status.id} className="p-2">
                        {status.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {metadata.fields.map((field) => (
                    <tr key={field} className="border-t">
                      <th className="p-2 text-left font-medium">
                        {label(field)}
                      </th>
                      {statuses.map((status) => (
                        <td key={status.id} className="p-2">
                          <select
                            aria-label={`${label(field)} in ${status.label}`}
                            className={input}
                            disabled={busy}
                            value={
                              matrix.fields.find(
                                (row) =>
                                  row.field === field &&
                                  row.statusId === status.id,
                              )?.permission ?? "DEFAULT"
                            }
                            onChange={(event) => {
                              const fields = matrix.fields.filter(
                                (row) =>
                                  !(
                                    row.field === field &&
                                    row.statusId === status.id
                                  ),
                              );
                              if (event.target.value !== "DEFAULT")
                                fields.push({
                                  field,
                                  statusId: status.id,
                                  permission: event.target.value as
                                    "REQUIRED" | "READ_ONLY",
                                });
                              setMatrix({ ...matrix, fields });
                              setDirty(true);
                            }}
                          >
                            <option value="DEFAULT">Default</option>
                            <option value="REQUIRED">Required</option>
                            <option value="READ_ONLY">Read-only</option>
                          </select>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <button
            type="button"
            disabled={busy || !dirty}
            className="btn btn-primary"
            onClick={() => void save()}
          >
            {busy ? "Saving…" : "Save workflow"}
          </button>
        </>
      )}
      <details className="rounded border p-3">
        <summary className="cursor-pointer font-semibold">
          Add project role
        </summary>
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={addRole}
        >
          <label className="text-sm">
            Code
            <input
              className={`${input} block`}
              required
              maxLength={50}
              pattern="[A-Z][A-Z0-9_]{1,49}"
              value={roleCode}
              onChange={(event) =>
                setRoleCode(event.target.value.toUpperCase())
              }
            />
          </label>
          <label className="text-sm">
            Name
            <input
              className={`${input} block`}
              required
              maxLength={100}
              value={roleLabel}
              onChange={(event) => setRoleLabel(event.target.value)}
            />
          </label>
          <label className="text-sm">
            <input
              type="checkbox"
              checked={createAllowed}
              onChange={(event) => setCreateAllowed(event.target.checked)}
            />{" "}
            Create issues
          </label>
          <label className="text-sm">
            <input
              type="checkbox"
              checked={editAllowed}
              onChange={(event) => setEditAllowed(event.target.checked)}
            />{" "}
            Edit issues
          </label>
          <button className="btn btn-primary" disabled={busy}>
            Add role
          </button>
        </form>
      </details>
    </section>
  );
}
