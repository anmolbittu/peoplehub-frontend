import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  workManagementApi as work,
  type WorkIssue,
  type WorkOption,
} from "../services/workManagementApi";

type Tab =
  "issues" | "new" | "gantt" | "versions" | "wiki" | "time" | "workflow";
export default function ProjectWorkManagementPage() {
  const { id: routeProjectId } = useParams<{ id: string }>();
  const id = Number(routeProjectId);
  const [tab, setTab] = useState<Tab>("issues");
  const [issues, setIssues] = useState<WorkIssue[]>([]);
  const [trackers, setTrackers] = useState<WorkOption[]>([]);
  const [statuses, setStatuses] = useState<WorkOption[]>([]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [trackerId, setTrackerId] = useState(0);
  const [priority, setPriority] = useState("NORMAL");
  const [search, setSearch] = useState("");
  const [gantt, setGantt] = useState<any[]>([]);
  const [versions, setVersions] = useState<any[]>([]);
  const [versionName, setVersionName] = useState("");
  const [versionDate, setVersionDate] = useState("");
  const [wiki, setWiki] = useState<any[]>([]);
  const [wikiSlug, setWikiSlug] = useState("home");
  const [wikiTitle, setWikiTitle] = useState("Home");
  const [wikiContent, setWikiContent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [timeEntries, setTimeEntries] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState("");
  const [hours, setHours] = useState("1");
  const [activity, setActivity] = useState("Development");
  const [timeList, setTimeList] = useState<any[]>([]);
  const [dependencies, setDependencies] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [roleCode, setRoleCode] = useState("DEVELOPER");
  const [ruleTracker, setRuleTracker] = useState(0);
  const [fromStatus, setFromStatus] = useState(0);
  const [toStatus, setToStatus] = useState(0);
  const [newTrackerCode, setNewTrackerCode] = useState("");
  const [newStatusCode, setNewStatusCode] = useState("");
  const [newStatusClosed, setNewStatusClosed] = useState(false);
  const [blockerId, setBlockerId] = useState("");
  const [edit, setEdit] = useState<any>(null);

  const refresh = useCallback(async () => {
    if (!Number.isInteger(id) || id < 1) return;
    try {
      const [list, ts, ss] = await Promise.all([
        work.issues(id),
        work.trackers(id),
        work.statuses(id),
      ]);
      setIssues(list);
      setTrackers(ts);
      setStatuses(ss);
      if (ts.length) setTrackerId((old) => old || ts[0].id);
      setError("");
    } catch (e: any) {
      setError(e?.response?.data?.message || "Unable to load project work");
    }
  }, [id]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (id > 0)
      work
        .versions(id)
        .then(setVersions)
        .catch(() => {});
  }, [id]);
  useEffect(() => {
    if (tab === "gantt") {
      work
        .gantt(id)
        .then(setGantt)
        .catch(() => setError("Unable to load Gantt"));
      work
        .dependencies(id)
        .then(setDependencies)
        .catch(() => {});
    }
    if (tab === "time")
      work
        .projectTime(id)
        .then(setTimeList)
        .catch(() => setError("Unable to load time entries"));
    if (tab === "workflow")
      work
        .workflowRules()
        .then(setRules)
        .catch(() =>
          setError("Workflow administration requires company admin access"),
        );
    if (tab === "versions")
      work
        .versions(id)
        .then(setVersions)
        .catch(() => setError("Unable to load versions"));
    if (tab === "wiki")
      work
        .wiki(id)
        .then(setWiki)
        .catch(() => setError("Unable to load wiki"));
  }, [tab, id]);
  async function createIssue(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await work.createIssue(id, { trackerId, subject, description, priority });
      setSubject("");
      setDescription("");
      setTab("issues");
      await refresh();
    } catch (e: any) {
      setError(e?.response?.data?.message || "Could not create issue");
    } finally {
      setBusy(false);
    }
  }
  async function changeStatus(issue: WorkIssue, statusId: number) {
    try {
      await work.changeStatus(issue.id, statusId);
      await refresh();
    } catch (e: any) {
      setError(e?.response?.data?.message || "Status transition not permitted");
    }
  }
  async function createVersion(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await work.createVersion(id, versionName, versionDate);
      setVersionName("");
      setVersions(await work.versions(id));
    } catch (e: any) {
      setError(e?.response?.data?.message || "Version creation failed");
    } finally {
      setBusy(false);
    }
  }
  async function loadWiki(slug: string) {
    setWikiSlug(slug);
    try {
      const page = await work.wikiPage(id, slug);
      setWikiTitle(page.title);
      setWikiContent(page.content);
    } catch {
      setWikiTitle(slug);
      setWikiContent("");
    }
  }
  async function saveWiki(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await work.saveWiki(id, wikiSlug, wikiTitle, wikiContent);
      setWiki(await work.wiki(id));
    } catch (e: any) {
      setError(e?.response?.data?.message || "Unable to save wiki");
    } finally {
      setBusy(false);
    }
  }
  async function openIssue(issueId: number) {
    try {
      const x = await work.issue(issueId);
      setSelectedIssue(x);
      setEdit({ ...x });
      const [c, t, f] = await Promise.all([
        work.comments(issueId),
        work.timeEntries(issueId),
        work.attachments(issueId),
      ]);
      setComments(c);
      setTimeEntries(t);
      setAttachments(f);
      setError("");
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to open issue");
    }
  }
  async function saveIssue() {
    if (!selectedIssue || !edit) return;
    try {
      await work.updateIssue(selectedIssue.id, {
        subject: edit.subject,
        description: edit.description,
        priority: edit.priority,
        assigneeEmployeeId: edit.assignee_employee_id || null,
        versionId: edit.version_id || null,
        parentIssueId: edit.parent_issue_id || null,
        startDate: edit.start_date || null,
        dueDate: edit.due_date || null,
        estimatedHours: edit.estimated_hours || null,
        donePercent: Number(edit.done_percent || 0),
      });
      await openIssue(selectedIssue.id);
      await refresh();
    } catch (e: any) {
      setError(e?.response?.data?.message || "Issue save failed");
    }
  }
  async function addComment() {
    if (!selectedIssue || !commentText.trim()) return;
    try {
      await work.comment(selectedIssue.id, commentText);
      setCommentText("");
      await openIssue(selectedIssue.id);
    } catch (e: any) {
      setError(e?.response?.data?.message || "Comment failed");
    }
  }
  async function logHours() {
    if (!selectedIssue) return;
    try {
      await work.logTime(
        selectedIssue.id,
        new Date().toLocaleDateString("en-CA"),
        Number(hours),
        activity,
        "",
      );
      await openIssue(selectedIssue.id);
    } catch (e: any) {
      setError(e?.response?.data?.message || "Time entry failed");
    }
  }
  async function upload(file: File) {
    if (!selectedIssue) return;
    try {
      await work.uploadAttachment(selectedIssue.id, file);
      await openIssue(selectedIssue.id);
    } catch (e: any) {
      setError(e?.response?.data?.message || "Upload failed");
    }
  }
  async function download(attachment: any) {
    if (!selectedIssue) return;
    try {
      const blob = await work.downloadAttachment(
        selectedIssue.id,
        attachment.id,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = attachment.file_name;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Download failed");
    }
  }
  const ganttDates = gantt
    .flatMap((g) => [g.start_date, g.due_date])
    .filter(Boolean)
    .map((x: string) => new Date(x + "T00:00:00").getTime());
  const timelineStart = ganttDates.length
    ? Math.min(...ganttDates)
    : Date.now();
  const timelineEnd = ganttDates.length
    ? Math.max(...ganttDates)
    : timelineStart + 86400000;
  const timelineSpan = Math.max(86400000, timelineEnd - timelineStart);
  return (
    <main style={{ padding: 24, maxWidth: 1150, margin: "auto" }}>
      <header>
        <h1>Project Work — #{id}</h1>
        <p>Issues, Gantt, versions and wiki</p>
      </header>
      <nav
        style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}
      >
        {(
          [
            "issues",
            "new",
            "gantt",
            "versions",
            "wiki",
            "time",
            "workflow",
          ] as Tab[]
        ).map((t) => (
          <button
            key={t}
            type="button"
            aria-current={tab === t ? "page" : undefined}
            onClick={() => setTab(t)}
          >
            {t.toUpperCase()}
          </button>
        ))}
      </nav>
      {error && (
        <div role="alert" style={{ color: "#b91c1c", marginBottom: 16 }}>
          {error}
        </div>
      )}
      {tab === "issues" && (
        <section>
          <h2>Issues</h2>
          <input
            aria-label="Search issues"
            placeholder="Search subject"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", textAlign: "left" }}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tracker</th>
                  <th>Subject</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {issues
                  .filter((x) =>
                    x.subject.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((i) => (
                    <tr key={i.id}>
                      <td>#{i.id}</td>
                      <td>{i.tracker_name}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => void openIssue(i.id)}
                        >
                          {i.subject}
                        </button>
                      </td>
                      <td>{i.priority}</td>
                      <td>
                        <select
                          aria-label={`Status for issue ${i.id}`}
                          value={i.status_id}
                          onChange={(e) =>
                            void changeStatus(i, Number(e.target.value))
                          }
                        >
                          {statuses.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {tab === "issues" && selectedIssue && edit && (
        <section
          style={{
            marginTop: 24,
            padding: 20,
            border: "1px solid #d1d5db",
            borderRadius: 10,
          }}
        >
          <h2>Issue #{selectedIssue.id} — Details</h2>
          <label>
            Subject{" "}
            <input
              value={edit.subject || ""}
              onChange={(e) => setEdit({ ...edit, subject: e.target.value })}
            />
          </label>
          <label>
            Description{" "}
            <textarea
              rows={4}
              value={edit.description || ""}
              onChange={(e) =>
                setEdit({ ...edit, description: e.target.value })
              }
            />
          </label>
          <label>
            Priority{" "}
            <select
              value={edit.priority || "NORMAL"}
              onChange={(e) => setEdit({ ...edit, priority: e.target.value })}
            >
              {["LOW", "NORMAL", "HIGH", "URGENT"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Start{" "}
            <input
              type="date"
              value={edit.start_date || ""}
              onChange={(e) => setEdit({ ...edit, start_date: e.target.value })}
            />
          </label>
          <label>
            Due{" "}
            <input
              type="date"
              value={edit.due_date || ""}
              onChange={(e) => setEdit({ ...edit, due_date: e.target.value })}
            />
          </label>
          <label>
            Done %{" "}
            <input
              type="number"
              min="0"
              max="100"
              value={edit.done_percent ?? 0}
              onChange={(e) =>
                setEdit({ ...edit, done_percent: Number(e.target.value) })
              }
            />
          </label>
          <label>
            Assignee Employee ID{" "}
            <input
              type="number"
              value={edit.assignee_employee_id || ""}
              onChange={(e) =>
                setEdit({
                  ...edit,
                  assignee_employee_id: e.target.value
                    ? Number(e.target.value)
                    : null,
                })
              }
            />
          </label>
          <label>
            Version{" "}
            <select
              value={edit.version_id || ""}
              onChange={(e) =>
                setEdit({
                  ...edit,
                  version_id: e.target.value ? Number(e.target.value) : null,
                })
              }
            >
              <option value="">None</option>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void saveIssue()}>
            Save issue changes
          </button>
          <hr />
          <h3>Comments</h3>
          {comments.map((c) => (
            <p key={c.id}>
              <small>
                Employee #{c.author_employee_id} · {String(c.created_at)}
              </small>
              <br />
              {c.body}
            </p>
          ))}
          <textarea
            aria-label="New comment"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
          />
          <button onClick={() => void addComment()}>Post comment</button>
          <h3>Time entries</h3>
          {timeEntries.map((t) => (
            <p key={t.id}>
              {t.spent_on}: {t.hours}h — {t.activity}
            </p>
          ))}
          <input
            type="number"
            min="0.25"
            step="0.25"
            aria-label="Hours"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <input
            aria-label="Activity"
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
          />
          <button onClick={() => void logHours()}>Log hours</button>
          <h3>Attachments</h3>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.txt"
            aria-label="Upload attachment"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
            }}
          />
          {attachments.map((f) => (
            <p key={f.id}>
              <button onClick={() => void download(f)}>{f.file_name}</button> (
              {f.file_size} bytes)
              <button
                onClick={() => {
                  void work
                    .deleteAttachment(selectedIssue.id, f.id)
                    .then(() => openIssue(selectedIssue.id))
                    .catch(() => setError("Delete not permitted"));
                }}
              >
                Delete
              </button>
            </p>
          ))}
          <h3>Dependencies</h3>
          <input
            type="number"
            placeholder="Blocking issue ID"
            value={blockerId}
            onChange={(e) => setBlockerId(e.target.value)}
          />
          <button
            onClick={() => {
              void work
                .addDependency(selectedIssue.id, Number(blockerId))
                .then(() => setBlockerId(""))
                .catch(() => setError("Dependency not permitted"));
            }}
          >
            Add blocker
          </button>
          <p>
            <button onClick={() => setSelectedIssue(null)}>
              Close details
            </button>
          </p>
        </section>
      )}
      {tab === "new" && (
        <form onSubmit={createIssue}>
          <h2>New Issue</h2>
          <label>
            Tracker{" "}
            <select
              value={trackerId}
              onChange={(e) => setTrackerId(Number(e.target.value))}
              required
            >
              {trackers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Subject{" "}
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={240}
              required
            />
          </label>
          <label>
            Description{" "}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
            />
          </label>
          <label>
            Priority{" "}
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {["LOW", "NORMAL", "HIGH", "URGENT"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button disabled={busy || !trackerId}>Create Issue</button>
        </form>
      )}
      {tab === "gantt" && (
        <section>
          <h2>Gantt — Schedule</h2>
          <p>
            Scheduled issues, relative progress and dependencies. Dates can be
            edited from issue details.
          </p>
          <div style={{ overflowX: "auto" }}>
            <div style={{ minWidth: 650 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginLeft: 190,
                  fontSize: 12,
                }}
              >
                <span>{new Date(timelineStart).toLocaleDateString()}</span>
                <span>{new Date(timelineEnd).toLocaleDateString()}</span>
              </div>
              {gantt.map((g) => {
                const left =
                  ((new Date(g.start_date + "T00:00:00").getTime() -
                    timelineStart) /
                    timelineSpan) *
                  100;
                const width = Math.max(
                  1,
                  ((new Date(g.due_date + "T00:00:00").getTime() -
                    new Date(g.start_date + "T00:00:00").getTime() +
                    86400000) /
                    timelineSpan) *
                    100,
                );
                return (
                  <div
                    key={g.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      height: 38,
                      borderBottom: "1px solid #ddd",
                    }}
                  >
                    <button
                      style={{ width: 185, textAlign: "left", flexShrink: 0 }}
                      onClick={() => {
                        setTab("issues");
                        void openIssue(g.id);
                      }}
                    >
                      #{g.id} {g.subject}
                    </button>
                    <div
                      style={{
                        position: "relative",
                        height: 24,
                        flex: 1,
                        background:
                          "repeating-linear-gradient(to right,#f4f4f5 0,#f4f4f5 1px,transparent 1px,transparent 10%)",
                      }}
                    >
                      <div
                        title={`${g.start_date} → ${g.due_date} (${g.done_percent}%)`}
                        style={{
                          position: "absolute",
                          left: `${left}%`,
                          width: `${Math.min(width, 100 - left)}%`,
                          height: 18,
                          top: 3,
                          background: "#bfdbfe",
                          borderRadius: 4,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${g.done_percent}%`,
                            height: "100%",
                            background: "#2563eb",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <h3>Dependencies</h3>
          {dependencies.map((d, i) => (
            <p key={i}>
              Issue #{d.blocker_issue_id} blocks issue #{d.blocked_issue_id}
            </p>
          ))}
        </section>
      )}
      {tab === "time" && (
        <section>
          <h2>Project Time Entries</h2>
          <table>
            <thead>
              <tr>
                <th>Issue</th>
                <th>Employee</th>
                <th>Date</th>
                <th>Activity</th>
                <th>Hours</th>
              </tr>
            </thead>
            <tbody>
              {timeList.map((t) => (
                <tr key={t.id}>
                  <td>#{t.issue_id}</td>
                  <td>#{t.employee_id}</td>
                  <td>{t.spent_on}</td>
                  <td>{t.activity}</td>
                  <td>{t.hours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {tab === "workflow" && (
        <section>
          <h2>Workflow Administration</h2>
          <p>
            Company Admin only. Define allowed tracker/role/status transitions.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await work.addWorkflow({
                  trackerId: ruleTracker,
                  roleCode,
                  fromStatusId: fromStatus,
                  toStatusId: toStatus,
                });
                setRules(await work.workflowRules());
              } catch {
                setError("Cannot save transition");
              }
            }}
          >
            <select
              aria-label="Tracker"
              value={ruleTracker}
              onChange={(e) => setRuleTracker(Number(e.target.value))}
            >
              <option value={0}>Choose tracker</option>
              {trackers.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <input
              aria-label="Project role code"
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value.toUpperCase())}
            />
            <select
              aria-label="From status"
              value={fromStatus}
              onChange={(e) => setFromStatus(Number(e.target.value))}
            >
              <option value={0}>From</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              aria-label="To status"
              value={toStatus}
              onChange={(e) => setToStatus(Number(e.target.value))}
            >
              <option value={0}>To</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <button disabled={!ruleTracker || !fromStatus || !toStatus}>
              Add transition
            </button>
          </form>
          {rules.map((r) => (
            <p key={r.id}>
              Tracker #{r.tracker_id} · {r.role_code} ·{" "}
              {statuses.find((s) => s.id === r.from_status_id)?.label} →{" "}
              {statuses.find((s) => s.id === r.to_status_id)?.label}{" "}
              <button
                onClick={() => {
                  void work
                    .removeWorkflow(r.id)
                    .then(async () => setRules(await work.workflowRules()))
                    .catch(() => setError("Delete failed"));
                }}
              >
                Remove
              </button>
            </p>
          ))}
          <h3>Create Tracker</h3>
          <input
            placeholder="SECURITY_REVIEW"
            value={newTrackerCode}
            onChange={(e) => setNewTrackerCode(e.target.value.toUpperCase())}
          />
          <button
            onClick={() => {
              void work
                .addTracker(newTrackerCode, newTrackerCode.replaceAll("_", " "))
                .then(refresh)
                .catch(() => setError("Cannot create tracker"));
            }}
          >
            Add Tracker
          </button>
          <h3>Create Status</h3>
          <input
            placeholder="BLOCKED"
            value={newStatusCode}
            onChange={(e) => setNewStatusCode(e.target.value.toUpperCase())}
          />
          <label>
            <input
              type="checkbox"
              checked={newStatusClosed}
              onChange={(e) => setNewStatusClosed(e.target.checked)}
            />{" "}
            Closed
          </label>
          <button
            onClick={() => {
              void work
                .addStatus(
                  newStatusCode,
                  newStatusCode.replaceAll("_", " "),
                  newStatusClosed,
                )
                .then(refresh)
                .catch(() => setError("Cannot create status"));
            }}
          >
            Add Status
          </button>
        </section>
      )}
      {tab === "versions" && (
        <section>
          <h2>Versions</h2>
          <form onSubmit={createVersion}>
            <input
              aria-label="Version name"
              placeholder="v1.0"
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              required
            />
            <input
              aria-label="Target date"
              type="date"
              value={versionDate}
              onChange={(e) => setVersionDate(e.target.value)}
              required
            />
            <button disabled={busy}>Add Version</button>
          </form>
          {versions.map((v) => (
            <div key={v.id} style={{ padding: 8 }}>
              <strong>{v.name}</strong> — {v.target_date || "Unscheduled"} —{" "}
              {v.status}
            </div>
          ))}
        </section>
      )}
      {tab === "wiki" && (
        <section>
          <h2>Wiki</h2>
          <aside>
            {wiki.map((w) => (
              <button
                type="button"
                key={w.id}
                onClick={() => void loadWiki(w.slug)}
              >
                {w.title}
              </button>
            ))}
          </aside>
          <form onSubmit={saveWiki}>
            <label>
              Page slug{" "}
              <input
                value={wikiSlug}
                onChange={(e) => setWikiSlug(e.target.value)}
                pattern="[a-z0-9][a-z0-9_-]*"
                required
              />
            </label>
            <label>
              Title{" "}
              <input
                value={wikiTitle}
                onChange={(e) => setWikiTitle(e.target.value)}
                required
              />
            </label>
            <label>
              Markdown content{" "}
              <textarea
                rows={14}
                value={wikiContent}
                onChange={(e) => setWikiContent(e.target.value)}
              />
            </label>
            <button disabled={busy}>Save Wiki Page</button>
          </form>
        </section>
      )}
    </main>
  );
}
