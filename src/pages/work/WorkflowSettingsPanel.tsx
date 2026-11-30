import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  workflowService as service,
  type FieldRule,
  type Transition,
  type WorkflowMatrix,
  type WorkflowMetadata,
} from "../../services/workflowService";
import { message, PanelError } from "./workUi";
import "../../styles/workflow.css";

const empty = (): WorkflowMatrix => ({
  revision: 0,
  transitions: [],
  fields: [],
});
const fieldLabels: Record<string, string> = {
  subject: "Subject",
  description: "Description",
  priority: "Priority",
  assignee_employee_id: "Assigned to",
  version_id: "Target version",
  parent_issue_id: "Parent issue",
  start_date: "Start date",
  due_date: "Due date",
  estimated_hours: "Estimated hours",
  done_percent: "Progress (%)",
};
const label = (code: string) => fieldLabels[code] ?? code.replaceAll("_", " ");
const conditionLabels = {
  ANY: "General",
  AUTHOR: "Author",
  ASSIGNEE: "Assignee",
};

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
  const [tab, setTab] = useState<"transitions" | "fields" | "requirements">(
    "transitions",
  );
  const [fieldStatus, setFieldStatus] = useState<number>(0);
  const [usedOnly, setUsedOnly] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingMetadata, setLoadingMetadata] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [roleError, setRoleError] = useState("");
  const [roleCode, setRoleCode] = useState("");
  const [roleLabel, setRoleLabel] = useState("");
  const [createAllowed, setCreateAllowed] = useState(true);
  const [editAllowed, setEditAllowed] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);

  function applyMetadata(data: WorkflowMetadata) {
    setMetadata(data);
    setTracker((old) =>
      data.trackers.some((t) => t.id === old)
        ? old
        : (data.trackers[0]?.id ?? 0),
    );
    setRole((old) =>
      data.roles.some((r) => r.code === old)
        ? old
        : (data.roles[0]?.code ?? ""),
    );
    setFieldStatus((old) =>
      data.statuses.some((s) => s.id === old)
        ? old
        : (data.statuses[0]?.id ?? 0),
    );
  }
  useEffect(() => {
    let active = true;
    service
      .metadata()
      .then((data) => {
        if (active) applyMetadata(data);
      })
      .catch((err) => {
        if (active) setError(message(err));
      })
      .finally(() => {
        if (active) setLoadingMetadata(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function refreshMetadata() {
    if (busy || (dirty && !window.confirm("Discard unsaved workflow changes?")))
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      applyMetadata(await service.metadata());
      setLoaded(false);
      setDirty(false);
      setNotice(
        "Configuration refreshed. Select Edit workflow to load the rules.",
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  function select(nextRole: string, nextTracker: number) {
    if (nextRole === role && nextTracker === tracker) return;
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
    setNotice("");
    try {
      setMatrix(await service.load(tracker, role));
      setLoaded(true);
      setDirty(false);
      setUsedOnly(false);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!loaded || !dirty || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setMatrix(await service.save(tracker, role, matrix));
      setDirty(false);
      setNotice("Workflow saved successfully.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  function openRoleDialog() {
    setRoleCode("");
    setRoleLabel("");
    setCreateAllowed(true);
    setEditAllowed(true);
    setRoleError("");
    dialog.current?.showModal();
  }
  async function addRole(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const code = roleCode.trim().toUpperCase();
    const name = roleLabel.trim();
    if (!name || !/^[A-Z][A-Z0-9_]{1,49}$/.test(code)) {
      setRoleError("Enter a valid role code and name.");
      return;
    }
    setBusy(true);
    setRoleError("");
    setError("");
    setNotice("");
    try {
      await service.addRole({
        code,
        label: name,
        canCreate: createAllowed,
        canEdit: editAllowed,
      });
      dialog.current?.close();
      setNotice("Project role added.");
      try {
        // Preserve the current workflow draft and selection while adding a role.
        const data = await service.metadata();
        setMetadata(data);
      } catch (err) {
        setError(
          `Role saved, but configuration refresh failed: ${message(err)}. Refresh configuration before editing it.`,
        );
      }
    } catch (err) {
      setRoleError(message(err));
    } finally {
      setBusy(false);
    }
  }
  function markChanged() {
    setDirty(true);
    setNotice("");
  }
  function toggle(
    from: number,
    to: number,
    condition: Transition["condition"],
  ) {
    if (busy || from === to) return;
    setMatrix((current) => {
      const matches = (row: Transition) =>
        row.fromStatusId === from &&
        row.toStatusId === to &&
        row.condition === condition;
      return {
        ...current,
        transitions: current.transitions.some(matches)
          ? current.transitions.filter((row) => !matches(row))
          : [
              ...current.transitions,
              {
                fromStatusId: from,
                toStatusId: to,
                condition,
                noteRequired: false,
                assigneeRequired: false,
                assigneeRole: null,
              },
            ],
      };
    });
    markChanged();
  }
  function changeRequirement(index: number, changes: Partial<Transition>) {
    if (busy) return;
    setMatrix((current) => ({
      ...current,
      transitions: current.transitions.map((row, i) =>
        i === index ? { ...row, ...changes } : row,
      ),
    }));
    markChanged();
  }
  function changeField(
    field: string,
    statusId: number,
    permission: FieldRule["permission"],
    checked: boolean,
  ) {
    if (busy || !statusId) return;
    setMatrix((current) => {
      const fields = current.fields.filter(
        (row) => !(row.field === field && row.statusId === statusId),
      );
      if (checked) fields.push({ field, statusId, permission });
      return { ...current, fields };
    });
    markChanged();
  }
  const used = new Set(
    matrix.transitions.flatMap((row) => [row.fromStatusId, row.toStatusId]),
  );
  const statuses = usedOnly
    ? metadata.statuses.filter((status) => used.has(status.id))
    : metadata.statuses;
  const statusName = (id: number) =>
    id === 0
      ? "New issue"
      : (metadata.statuses.find((status) => status.id === id)?.label ??
        String(id));
  const selectedStatus = metadata.statuses.find((s) => s.id === fieldStatus);
  const fieldRules = matrix.fields.filter((f) => f.statusId === fieldStatus);
  const roleName = metadata.roles.find((r) => r.code === role)?.label ?? role;
  const trackerName =
    metadata.trackers.find((t) => t.id === tracker)?.label ?? "";

  function transitionTable(condition: Transition["condition"]) {
    const sources =
      condition === "ANY"
        ? [{ id: 0, label: "New issue" }, ...statuses]
        : statuses;
    if (!statuses.length)
      return (
        <p className="ph-wf-empty">
          No statuses to display. Turn off the used-status filter or configure
          issue statuses.
        </p>
      );
    return (
      <div
        className="ph-wf-table-scroll"
        tabIndex={0}
        aria-label={`${conditionLabels[condition]} transition matrix`}
      >
        <table className="ph-wf-table ph-wf-matrix">
          <thead>
            <tr>
              <th scope="col">Current status / next status</th>
              {statuses.map((s) => (
                <th scope="col" key={s.id}>
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sources.map((from) => (
              <tr key={from.id}>
                <th scope="row">{from.label}</th>
                {statuses.map((to) => {
                  const same = from.id === to.id;
                  const checked = matrix.transitions.some(
                    (row) =>
                      row.fromStatusId === from.id &&
                      row.toStatusId === to.id &&
                      row.condition === condition,
                  );
                  return (
                    <td
                      key={to.id}
                      className={
                        same ? "ph-wf-diagonal" : checked ? "ph-wf-cell-on" : ""
                      }
                    >
                      {same ? (
                        <span aria-label="Same status; no transition rule">
                          —
                        </span>
                      ) : (
                        <input
                          type="checkbox"
                          aria-label={`${conditionLabels[condition]}: ${from.label} to ${to.label}`}
                          checked={checked}
                          disabled={busy}
                          onChange={() => toggle(from.id, to.id, condition)}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section
      className="ph-wf"
      aria-label="Workflow settings"
      aria-busy={busy || loadingMetadata}
    >
      <header className="ph-wf-header">
        <div>
          <h2>Workflow</h2>
          <p>Configure issue transitions and field permissions.</p>
        </div>
        <button
          type="button"
          className="ph-wf-btn ph-wf-primary"
          disabled={busy || loadingMetadata}
          onClick={openRoleDialog}
        >
          + Add project role
        </button>
      </header>
      {error && <PanelError text={error} />}
      {notice && (
        <p role="status" className="ph-wf-notice">
          {notice}
        </p>
      )}
      <div className="ph-wf-toolbar">
        <label className="ph-wf-control">
          Project role
          <select
            value={role}
            disabled={busy || loadingMetadata}
            onChange={(e) => select(e.target.value, tracker)}
          >
            {!metadata.roles.length && (
              <option value="">No project roles</option>
            )}
            {metadata.roles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="ph-wf-control">
          Tracker
          <select
            value={tracker}
            disabled={busy || loadingMetadata}
            onChange={(e) => select(role, Number(e.target.value))}
          >
            {!metadata.trackers.length && (
              <option value={0}>No trackers</option>
            )}
            {metadata.trackers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <div className="ph-wf-actions">
          <button
            type="button"
            className="ph-wf-btn"
            disabled={busy || loadingMetadata}
            onClick={() => void refreshMetadata()}
          >
            Refresh
          </button>
          <button
            type="button"
            className="ph-wf-btn ph-wf-primary"
            disabled={busy || loadingMetadata || !role || !tracker}
            onClick={() => void load()}
          >
            {loaded ? "Reload workflow" : "Edit workflow"}
          </button>
        </div>
      </div>
      {loadingMetadata ? (
        <p className="ph-wf-empty">Loading workflow configuration…</p>
      ) : !loaded ? (
        <p className="ph-wf-empty">
          Select a project role and tracker, then choose Edit workflow.
        </p>
      ) : (
        <>
          <div className="ph-wf-context">
            <span>
              {roleName} / {trackerName}
            </span>
            <span>Revision {matrix.revision}</span>
          </div>
          <nav className="ph-wf-tabs" aria-label="Workflow sections">
            <button
              type="button"
              aria-pressed={tab === "transitions"}
              onClick={() => setTab("transitions")}
            >
              Status transitions <span>{matrix.transitions.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={tab === "fields"}
              onClick={() => setTab("fields")}
            >
              Field permissions <span>{matrix.fields.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={tab === "requirements"}
              onClick={() => setTab("requirements")}
            >
              Transition requirements <span>{matrix.transitions.length}</span>
            </button>
          </nav>
          {tab === "transitions" ? (
            <div className="ph-wf-content">
              <div className="ph-wf-section-head">
                <div>
                  <h3>Allowed transitions</h3>
                  <p>Choose which status changes this project role can make.</p>
                </div>
                <label className="ph-wf-check-label">
                  <input
                    type="checkbox"
                    checked={usedOnly}
                    onChange={(e) => setUsedOnly(e.target.checked)}
                  />{" "}
                  Used statuses only
                </label>
              </div>
              {transitionTable("ANY")}
              <p className="ph-wf-hint">
                Checked = allowed · Unchecked = no rule · Dash = same status
              </p>
              {(["AUTHOR", "ASSIGNEE"] as const).map((condition) => (
                <details key={condition} className="ph-wf-details">
                  <summary>
                    Additional transitions for{" "}
                    {conditionLabels[condition].toLowerCase()}{" "}
                    <span>
                      {
                        matrix.transitions.filter(
                          (t) => t.condition === condition,
                        ).length
                      }
                    </span>
                  </summary>
                  <div className="ph-wf-details-body">
                    {transitionTable(condition)}
                  </div>
                </details>
              ))}
            </div>
          ) : tab === "requirements" ? (
            <div className="ph-wf-content">
              <div className="ph-wf-section-head">
                <div>
                  <h3>Transition notes &amp; handoffs</h3>
                  <p>
                    Configure required notes, assignments and recipient roles
                    for allowed transitions.
                  </p>
                </div>
              </div>
              <div>
                {matrix.transitions.length === 0 ? (
                  <p className="ph-wf-empty">
                    Enable a transition to configure its requirements.
                  </p>
                ) : (
                  <div
                    className="ph-wf-table-scroll"
                    tabIndex={0}
                    aria-label="Transition requirements"
                  >
                    <table className="ph-wf-table ph-wf-handoffs">
                      <thead>
                        <tr>
                          <th scope="col">Transition</th>
                          <th scope="col">Require note</th>
                          <th scope="col">Require assignee</th>
                          <th scope="col">Recipient role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {matrix.transitions.map((row, index) => {
                          const transitionName = `${statusName(row.fromStatusId)} to ${statusName(row.toStatusId)} (${conditionLabels[row.condition]})`;
                          return (
                            <tr
                              key={`${row.condition}:${row.fromStatusId}:${row.toStatusId}`}
                            >
                              <th scope="row">
                                {statusName(row.fromStatusId)} →{" "}
                                {statusName(row.toStatusId)}
                                <small>{conditionLabels[row.condition]}</small>
                              </th>
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={`Require note: ${transitionName}`}
                                  disabled={busy}
                                  checked={row.noteRequired}
                                  onChange={(e) =>
                                    changeRequirement(index, {
                                      noteRequired: e.target.checked,
                                    })
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={`Require assignee: ${transitionName}`}
                                  disabled={busy}
                                  checked={row.assigneeRequired}
                                  onChange={(e) =>
                                    changeRequirement(index, {
                                      assigneeRequired: e.target.checked,
                                    })
                                  }
                                />
                              </td>
                              <td>
                                <select
                                  aria-label={`Recipient role: ${transitionName}`}
                                  disabled={busy}
                                  value={row.assigneeRole ?? ""}
                                  onChange={(e) =>
                                    changeRequirement(index, {
                                      assigneeRole: e.target.value || null,
                                    })
                                  }
                                >
                                  <option value="">Any project member</option>
                                  {metadata.roles.map((r) => (
                                    <option key={r.code} value={r.code}>
                                      {r.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="ph-wf-content">
              <div className="ph-wf-section-head">
                <div>
                  <h3>Field permissions</h3>
                  <p>Set field behavior for each issue status.</p>
                </div>
                <span className="ph-wf-muted">
                  {fieldRules.length} configured
                </span>
              </div>
              <div
                className="ph-wf-statuses"
                role="group"
                aria-label="Issue status"
              >
                {metadata.statuses.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={fieldStatus === s.id}
                    onClick={() => setFieldStatus(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              {selectedStatus ? (
                <>
                  <div className="ph-wf-field-head">
                    <strong>{selectedStatus.label}</strong>
                    <span>Both unchecked = default behavior</span>
                  </div>
                  <div
                    className="ph-wf-table-scroll"
                    tabIndex={0}
                    aria-label="Field permissions"
                  >
                    <table className="ph-wf-table ph-wf-fields">
                      <thead>
                        <tr>
                          <th scope="col">Field</th>
                          <th scope="col">Default</th>
                          <th scope="col">Required</th>
                          <th scope="col">Read-only</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metadata.fields.map((field) => {
                          const permission = fieldRules.find(
                            (f) => f.field === field,
                          )?.permission;
                          return (
                            <tr key={field}>
                              <th scope="row">{label(field)}</th>
                              <td
                                className={!permission ? "ph-wf-cell-on" : ""}
                              >
                                <input
                                  type="checkbox"
                                  checked={!permission}
                                  disabled={busy}
                                  aria-label={`${label(field)}: Default in ${selectedStatus.label}`}
                                  onChange={(e) => {
                                    if (e.target.checked && permission)
                                      changeField(
                                        field,
                                        fieldStatus,
                                        permission,
                                        false,
                                      );
                                  }}
                                />
                              </td>
                              {(["REQUIRED", "READ_ONLY"] as const).map(
                                (rule) => (
                                  <td
                                    key={rule}
                                    className={
                                      permission === rule ? "ph-wf-cell-on" : ""
                                    }
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={busy}
                                      checked={permission === rule}
                                      aria-label={`${label(field)}: ${rule === "REQUIRED" ? "Required" : "Read-only"} in ${selectedStatus.label}`}
                                      onChange={(e) =>
                                        changeField(
                                          field,
                                          fieldStatus,
                                          rule,
                                          e.target.checked,
                                        )
                                      }
                                    />
                                  </td>
                                ),
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="ph-wf-hint">
                    Required: a value must be provided. Read-only: the existing
                    value cannot be changed. Default removes the explicit rule.
                    Only one option can be active.
                  </p>
                  <div className="ph-wf-actions">
                    <button
                      type="button"
                      className="ph-wf-btn"
                      disabled={busy || !fieldRules.length}
                      onClick={() => {
                        setMatrix((current) => ({
                          ...current,
                          fields: current.fields.filter(
                            (f) => f.statusId !== fieldStatus,
                          ),
                        }));
                        markChanged();
                      }}
                    >
                      Clear rules for this status
                    </button>
                  </div>
                </>
              ) : (
                <p className="ph-wf-empty">No issue statuses configured.</p>
              )}
            </div>
          )}
          <footer className="ph-wf-footer">
            <span
              role="status"
              className={dirty ? "ph-wf-unsaved" : "ph-wf-muted"}
            >
              {dirty ? "Unsaved changes" : "No unsaved changes"}
            </span>
            <button
              type="button"
              className="ph-wf-btn ph-wf-primary"
              disabled={busy || !dirty}
              onClick={() => void save()}
            >
              {busy ? "Please wait…" : "Save workflow"}
            </button>
          </footer>
        </>
      )}
      <dialog
        ref={dialog}
        className="ph-wf-dialog"
        aria-labelledby="ph-wf-role-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={addRole}>
          <div className="ph-wf-dialog-head">
            <div>
              <h3 id="ph-wf-role-title">Add project role</h3>
              <p>Define a role for issue management.</p>
            </div>
            <button
              type="button"
              className="ph-wf-btn ph-wf-close"
              aria-label="Close dialog"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              ×
            </button>
          </div>
          <div className="ph-wf-dialog-body">
            {roleError && <PanelError text={roleError} />}
            <label className="ph-wf-control">
              Role name
              <input
                required
                maxLength={100}
                value={roleLabel}
                placeholder="e.g. Senior Developer"
                disabled={busy}
                onChange={(e) => setRoleLabel(e.target.value)}
              />
            </label>
            <label className="ph-wf-control">
              Role code
              <input
                required
                maxLength={50}
                pattern="[A-Z][A-Z0-9_]{1,49}"
                value={roleCode}
                placeholder="SENIOR_DEVELOPER"
                disabled={busy}
                onChange={(e) => setRoleCode(e.target.value.toUpperCase())}
              />
            </label>
            <div className="ph-wf-role-checks">
              <strong>Issue permissions</strong>
              <label className="ph-wf-check-label">
                <input
                  type="checkbox"
                  checked={createAllowed}
                  disabled={busy}
                  onChange={(e) => setCreateAllowed(e.target.checked)}
                />{" "}
                Create issues
              </label>
              <label className="ph-wf-check-label">
                <input
                  type="checkbox"
                  checked={editAllowed}
                  disabled={busy}
                  onChange={(e) => setEditAllowed(e.target.checked)}
                />{" "}
                Edit issues
              </label>
            </div>
          </div>
          <div className="ph-wf-dialog-footer">
            <button
              type="button"
              className="ph-wf-btn"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ph-wf-btn ph-wf-primary"
              disabled={busy}
            >
              {busy ? "Saving…" : "Add role"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
