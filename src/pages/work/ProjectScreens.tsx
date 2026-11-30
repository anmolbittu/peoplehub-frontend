import { ActionDialog } from "../../components/ActionDialog";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  FileSpreadsheet,
  FileText,
  FileUp,
  Image,
  Plus,
  RefreshCcw,
  Search,
} from "lucide-react";
import {
  workManagementApi as work,
  type WorkIssue,
  type WorkVersion,
  type WorkTimeEntry,
  type WorkActivity,
  type ProjectFile,
  type ProjectNote,
} from "../../services/workManagementApi";
import { projectService } from "../../services/projectService";
import { useProjectWorkspace } from "./ProjectWorkspaceLayout";
import {
  Empty,
  PanelError,
  dateText,
  isClosed,
  message,
  plainLabel,
  toNumber,
} from "./workUi";
import IssueCard from "./IssueCard";

const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"];
export function ProjectOverviewPage() {
  const { project, projectId } = useProjectWorkspace();
  const [issues, setIssues] = useState<WorkIssue[]>([]);
  const [time, setTime] = useState<WorkTimeEntry[]>([]);
  const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      work.issues(projectId),
      work.projectTime(projectId),
    ]).then(([a, b]) => {
      if (!alive) return;
      if (a.status === "fulfilled") setIssues(a.value);
      else setErr(message(a.reason));
      if (b.status === "fulfilled") setTime(b.value);
    });
    return () => {
      alive = false;
    };
  }, [projectId]);
  const total = issues.length,
    closed = issues.filter(isClosed).length,
    spent = time.reduce((n, x) => n + toNumber(x.hours), 0);
  const byTracker = Object.entries(
    issues.reduce<Record<string, { all: number; open: number }>>((acc, i) => {
      const v = (acc[i.tracker_name] ||= { all: 0, open: 0 });
      v.all++;
      if (!isClosed(i)) v.open++;
      return acc;
    }, {}),
  );
  return (
    <div className="ph-work-overview space-y-3">
      {err && (
        <PanelError
          text={`Project details loaded, but issues could not be loaded: ${err}`}
        />
      )}
      <div className="ph-work-metrics">
        {[
          ["Total issues", total],
          ["Open issues", total - closed],
          ["Closed issues", closed],
          ["Hours logged", spent.toFixed(1)],
        ].map(([label, value]) => (
          <div className="ph-work-metric" key={label}>
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
              {value}
            </p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 items-start xl:grid-cols-2">
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">About the project</h2>
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">
            {project.description || "No project description yet."}
          </p>
          {project.progress?.completionPercentage != null && (
            <div className="ph-work-progress">
              <span>
                Task completion ·{" "}
                {Math.round(project.progress.completionPercentage)}%
              </span>
              <div>
                <i
                  style={{
                    width: `${Math.max(0, Math.min(100, project.progress.completionPercentage))}%`,
                  }}
                />
              </div>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["Status", plainLabel(project.status)],
              ["Priority", plainLabel(project.priority)],
              ["Planned start", dateText(project.startDate)],
              ["Planned end", dateText(project.endDate)],
              ["Members", String(project.members?.length || 0)],
              ["Customer", project.clientName || "Internal"],
            ].map(([key, value]) => (
              <div key={key}>
                <dt className="text-slate-500">{key}</dt>
                <dd className="font-semibold text-slate-800 dark:text-white">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex gap-3">
            <Link className="btn btn-secondary" to="members">
              Manage members
            </Link>
            <Link className="btn btn-secondary" to="settings">
              Edit project
            </Link>
          </div>
        </section>
        <section className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Issue tracking</h2>
            <Link to="issues" className="text-sm font-semibold text-violet-700">
              All issues
            </Link>
          </div>
          {byTracker.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {byTracker.map(([name, v]) => (
                <Link
                  key={name}
                  to={`issues?tracker=${encodeURIComponent(name)}`}
                  className="group rounded-lg border border-slate-200 bg-slate-50 p-3 transition hover:border-violet-300 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {name}
                    </span>
                    <span className="text-xs text-violet-700 group-hover:underline">
                      View issues →
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-extrabold">{v.all}</div>
                  <p className="mt-1 text-xs text-slate-500">
                    {v.open} open · {v.all - v.open} completed/closed
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <Empty
              title="No issues yet"
              description="Use New Issue to create a Bug, Feature, or Task."
            />
          )}
          <Link to="issues/new" className="btn btn-primary">
            <Plus size={16} /> New issue
          </Link>
        </section>
      </div>
      <section className="card p-5">
        <h2 className="mb-4 text-lg font-bold">Recent issues</h2>
        <div className="space-y-2">
          {issues.slice(0, 7).map((i) => (
            <Link
              key={i.id}
              to={`issues/${i.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 hover:bg-slate-50 dark:border-slate-700"
            >
              <span className="text-sm font-semibold">
                #{i.id} · {i.subject}
              </span>
              <span className="text-xs text-slate-500">{i.status_name}</span>
            </Link>
          ))}
          {!issues.length && (
            <p className="text-sm text-slate-500">
              There are no issues for this project.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export function ProjectIssuesPage() {
  const { projectId } = useProjectWorkspace();
  const [issues, setIssues] = useState<WorkIssue[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [tracker, setTracker] = useState("ALL");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    setLoading(true);
    work
      .issues(projectId)
      .then((x) => {
        setIssues(x);
        setError("");
      })
      .catch((e) => setError(message(e)))
      .finally(() => setLoading(false));
  }, [projectId]);
  useEffect(() => {
    reload();
  }, [reload]);
  const visible = issues.filter(
    (x) =>
      (status === "ALL" || (status === "OPEN" ? !isClosed(x) : isClosed(x))) &&
      (tracker === "ALL" || x.tracker_name === tracker) &&
      `${x.id} ${x.subject} ${x.description || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const trackers = [...new Set(issues.map((i) => i.tracker_name))];
  return (
    <section className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Issues</h2>
          <p className="text-sm text-slate-500">
            Bug, Feature, Task and other configured trackers
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary" onClick={reload}>
            <RefreshCcw size={15} /> Refresh
          </button>
          <Link to="new" className="btn btn-primary">
            <Plus size={15} /> New issue
          </Link>
        </div>
      </div>
      {error && <PanelError text={error} retry={reload} />}
      <div className="grid gap-2 md:grid-cols-3">
        <label className="relative">
          <Search className="absolute left-3 top-3 text-slate-400" size={16} />
          <input
            aria-label="Search issues"
            className="w-full rounded-lg border px-9 py-2.5"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID or subject"
          />
        </label>
        <select
          aria-label="Issue status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border px-3 py-2.5"
        >
          <option value="ALL">Any status</option>
          <option value="OPEN">Open</option>
          <option value="CLOSED">Closed / Resolved</option>
        </select>
        <select
          aria-label="Issue tracker"
          value={tracker}
          onChange={(e) => setTracker(e.target.value)}
          className="rounded-lg border px-3 py-2.5"
        >
          <option value="ALL">All trackers</option>
          {trackers.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {loading ? (
        <p>Loading issues…</p>
      ) : visible.length === 0 ? (
        <Empty
          title="No matching issues"
          description="Try clearing your filters or create a new issue."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((i) => (
            <IssueCard
              key={i.id}
              id={i.id}
              subject={i.subject}
              to={String(i.id)}
              tracker={i.tracker_name}
              status={i.status_name}
              priority={i.priority}
              dueDate={i.due_date}
              donePercent={i.done_percent}
            />
          ))}
        </div>
      )}
      <p className="text-xs text-slate-500">
        Showing {visible.length} issues. API currently returns up to 500 issues
        per project; server-side pagination can be added later.
      </p>
    </section>
  );
}

export function ProjectActivityPage() {
  const { projectId } = useProjectWorkspace();
  const [events, setEvents] = useState<WorkActivity[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    work
      .activity(projectId)
      .then((x) => {
        if (active) setEvents(x);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [projectId]);
  return (
    <section className="card space-y-4 p-5">
      <h2 className="text-xl font-bold">Project activity</h2>
      <p className="text-sm text-slate-500">
        Recent issues, comments and logged work
      </p>
      {error && <PanelError text={error} />}{" "}
      {!error && !events.length && <Empty title="No activity yet" />}
      <ol className="space-y-3">
        {events.map((e, i) => (
          <li
            className="rounded-xl border border-slate-200 p-4"
            key={`${e.kind}-${e.record_id}-${i}`}
          >
            <div className="flex justify-between gap-2">
              <span className="font-semibold text-slate-800">
                {e.kind} · {e.subject}
              </span>
              <span className="text-xs text-slate-500">
                {e.occurred_at
                  ? String(e.occurred_at).replace("T", " ").slice(0, 19)
                  : ""}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
              {e.description || ""}
            </p>
            {e.issue_id && (
              <Link
                className="mt-2 inline-block text-sm text-violet-700"
                to={`../issues/${e.issue_id}`}
              >
                Open issue #{e.issue_id}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ProjectTimePage() {
  const { projectId } = useProjectWorkspace();
  const [rows, setRows] = useState<WorkTimeEntry[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let ok = true;
    work
      .projectTime(projectId)
      .then((x) => {
        if (ok) setRows(x);
      })
      .catch((e) => {
        if (ok) setError(message(e));
      });
    return () => {
      ok = false;
    };
  }, [projectId]);
  return (
    <section className="card space-y-4 p-5">
      <div>
        <h2 className="text-xl font-bold">Spent time</h2>
        <p className="text-sm text-slate-500">
          Time recorded against project issues · Total{" "}
          {rows.reduce((v, r) => v + toNumber(r.hours), 0).toFixed(2)} hours
        </p>
      </div>
      {error && <PanelError text={error} />}
      {!rows.length && !error ? (
        <Empty
          title="No time entries yet"
          description="Open an issue and choose Log time."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b bg-slate-50">
                <th className="p-3">Date</th>
                <th>Issue</th>
                <th>Employee ID</th>
                <th>Activity</th>
                <th>Hours</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} className="border-b">
                  <td className="p-3">{dateText(x.spent_on)}</td>
                  <td>
                    <Link
                      className="text-violet-700"
                      to={`../issues/${x.issue_id}`}
                    >
                      #{x.issue_id}
                    </Link>
                  </td>
                  <td>{x.employee_id}</td>
                  <td>{x.activity}</td>
                  <td>{x.hours}</td>
                  <td>{x.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ProjectGanttPage() {
  const { projectId } = useProjectWorkspace();
  const [issues, setIssues] = useState<WorkIssue[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let ok = true;
    work
      .issues(projectId)
      .then((x) => {
        if (ok) setIssues(x.filter((y) => y.start_date && y.due_date));
      })
      .catch((e) => {
        if (ok) setError(message(e));
      });
    return () => {
      ok = false;
    };
  }, [projectId]);
  const dates = issues
    .flatMap((i) => [
      new Date(String(i.start_date).slice(0, 10) + "T00:00:00").getTime(),
      new Date(String(i.due_date).slice(0, 10) + "T00:00:00").getTime(),
    ])
    .filter(Number.isFinite);
  const from = dates.length ? Math.min(...dates) : Date.now(),
    to = dates.length ? Math.max(...dates) : from + 86400000;
  const total = Math.max(86400000, to - from + 86400000);
  const days = Math.min(365, Math.max(1, Math.ceil(total / 86400000)));
  return (
    <section className="card space-y-4 p-5">
      <h2 className="text-xl font-bold">Gantt chart</h2>
      <p className="text-sm text-slate-500">
        Issue schedule and completion (read-only). Edit dates from the Issue
        Detail page.
      </p>
      {error && <PanelError text={error} />}{" "}
      {!issues.length && !error ? (
        <Empty
          title="No scheduled issues"
          description="Add start and due dates to issues to display them here."
        />
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[760px] space-y-2">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="w-56 shrink-0">Issue</span>
              <span className="flex-1">
                {dateText(new Date(from).toISOString())} –{" "}
                {dateText(new Date(to).toISOString())} · {days} days
              </span>
            </div>
            {issues.map((i) => {
              const left = Math.max(
                0,
                ((new Date(
                  String(i.start_date).slice(0, 10) + "T00:00:00",
                ).getTime() -
                  from) /
                  total) *
                  100,
              );
              const width = Math.max(
                1.5,
                ((new Date(
                  String(i.due_date).slice(0, 10) + "T00:00:00",
                ).getTime() -
                  new Date(
                    String(i.start_date).slice(0, 10) + "T00:00:00",
                  ).getTime() +
                  86400000) /
                  total) *
                  100,
              );
              return (
                <div key={i.id} className="flex items-center gap-3">
                  <Link
                    to={`../issues/${i.id}`}
                    className="w-56 shrink-0 truncate text-sm font-semibold text-violet-700"
                    title={i.subject}
                  >
                    #{i.id} {i.subject}
                  </Link>
                  <div className="relative h-8 flex-1 overflow-hidden rounded-md bg-slate-100">
                    <div
                      className="absolute inset-y-1 rounded bg-violet-200"
                      style={{
                        left: `${left}%`,
                        width: `${Math.min(100 - left, width)}%`,
                      }}
                    />
                    <div
                      className="absolute inset-y-1 rounded bg-violet-600"
                      style={{
                        left: `${left}%`,
                        width: `${(Math.max(0, Math.min(100 - left, width)) * Math.min(100, i.done_percent || 0)) / 100}%`,
                      }}
                    />
                  </div>
                  <span className="w-11 text-right text-xs text-slate-500">
                    {i.done_percent || 0}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export function ProjectCalendarPage() {
  const { projectId } = useProjectWorkspace();
  const [issues, setIssues] = useState<WorkIssue[]>([]);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [error, setError] = useState("");
  useEffect(() => {
    work
      .issues(projectId)
      .then(setIssues)
      .catch((e) => setError(message(e)));
  }, [projectId]);
  const year = month.getFullYear(),
    m = month.getMonth();
  const offset = new Date(year, m, 1).getDay(),
    length = new Date(year, m + 1, 0).getDate();
  const boxes = Array.from(
    { length: Math.ceil((offset + length) / 7) * 7 },
    (_, i) => {
      const day = i - offset + 1;
      return day > 0 && day <= length ? day : null;
    },
  );
  return (
    <section className="card space-y-4 p-5">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="text-xl font-bold">Calendar</h2>
        <div className="flex items-center gap-2">
          <button
            className="btn btn-secondary"
            onClick={() => setMonth(new Date(year, m - 1, 1))}
          >
            Previous
          </button>
          <strong>
            {month.toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </strong>
          <button
            className="btn btn-secondary"
            onClick={() => setMonth(new Date(year, m + 1, 1))}
          >
            Next
          </button>
        </div>
      </div>
      {error && <PanelError text={error} />}
      <div className="grid grid-cols-7 gap-1">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((x) => (
          <div
            key={x}
            className="p-2 text-center text-xs font-semibold text-slate-500"
          >
            {x}
          </div>
        ))}
        {boxes.map((d, i) => {
          const iso = d
            ? `${year}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
            : "";
          const due = issues.filter((x) => dateText(x.due_date) === iso);
          return (
            <div
              key={i}
              className="min-h-28 rounded-lg border border-slate-200 p-2 text-sm"
            >
              <span className="text-slate-500">{d || ""}</span>
              {due.slice(0, 3).map((x) => (
                <Link
                  key={x.id}
                  to={`../issues/${x.id}`}
                  title={x.subject}
                  className="mt-1 block truncate rounded bg-violet-50 p-1 text-xs text-violet-800"
                >
                  #{x.id} {x.subject}
                </Link>
              ))}
              {due.length > 3 && (
                <span className="text-xs text-slate-500">
                  +{due.length - 3} more
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ProjectVersionsPage() {
  const { projectId } = useProjectWorkspace();
  const [rows, setRows] = useState<WorkVersion[]>([]);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const refresh = useCallback(
    () =>
      work
        .versions(projectId)
        .then(setRows)
        .catch((e) => setError(message(e))),
    [projectId],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await work.createVersion(projectId, name, date);
      setName("");
      setDate("");
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <section className="card space-y-4 p-5">
        <h2 className="text-xl font-bold">Versions & releases</h2>
        {error && <PanelError text={error} />}{" "}
        {!rows.length ? (
          <Empty title="No releases yet" />
        ) : (
          <div className="space-y-3">
            {rows.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex justify-between">
                  <strong>{r.name}</strong>
                  <span className="text-xs text-slate-500">
                    {r.status || "OPEN"}
                  </span>
                </div>
                <p className="text-sm text-slate-500">
                  Target: {dateText(r.target_date)}
                </p>
                <p className="mt-1 text-sm">{r.description || ""}</p>
              </div>
            ))}
          </div>
        )}
      </section>
      <form className="card space-y-3 p-5" onSubmit={submit}>
        <h3 className="font-bold">Add release</h3>
        <label className="block text-sm">
          Version name{" "}
          <input
            required
            maxLength={100}
            className="mt-1 w-full rounded-lg border p-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="v1.0.0"
          />
        </label>
        <label className="block text-sm">
          Target date{" "}
          <input
            type="date"
            className="mt-1 w-full rounded-lg border p-2"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button disabled={saving} className="btn btn-primary">
          {saving ? "Saving…" : "Create version"}
        </button>
      </form>
    </div>
  );
}

export function ProjectWikiPage() {
  const { projectId } = useProjectWorkspace();
  const [pages, setPages] = useState<
    { slug: string; title: string; revision: number }[]
  >([]);
  const [slug, setSlug] = useState("home");
  const [title, setTitle] = useState("Home");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const refresh = useCallback(
    () =>
      work
        .wiki(projectId)
        .then(setPages)
        .catch((e) => setError(message(e))),
    [projectId],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  async function openPage(next: string) {
    setSlug(next);
    setError("");
    try {
      const x = await work.wikiPage(projectId, next);
      setTitle(x.title);
      setContent(x.content);
    } catch (e) {
      setError(message(e));
    }
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await work.saveWiki(projectId, slug, title, content);
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="grid gap-4 xl:grid-cols-[250px_1fr]">
      <aside className="card space-y-3 p-4">
        <h2 className="font-bold">Wiki pages</h2>
        <button
          className="btn btn-secondary"
          onClick={() => {
            setSlug("new-page");
            setTitle("");
            setContent("");
            setError("");
          }}
        >
          <Plus size={15} /> New page
        </button>
        {pages.map((p) => (
          <button
            className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100"
            key={p.slug}
            onClick={() => void openPage(p.slug)}
          >
            {p.title}{" "}
            <span className="text-xs text-slate-500">v{p.revision}</span>
          </button>
        ))}
      </aside>
      <form onSubmit={save} className="card space-y-4 p-5">
        <h2 className="text-xl font-bold">Project Wiki</h2>
        {error && <PanelError text={error} />}
        <label className="block text-sm">
          Page ID{" "}
          <input
            required
            pattern="[a-z0-9][a-z0-9_-]*"
            maxLength={140}
            className="mt-1 w-full rounded-lg border p-2"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          Title{" "}
          <input
            required
            maxLength={200}
            className="mt-1 w-full rounded-lg border p-2"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          Content (Markdown){" "}
          <textarea
            className="mt-1 min-h-72 w-full rounded-lg border p-3 font-mono text-sm"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </label>
        <button disabled={saving} className="btn btn-primary">
          {saving ? "Saving…" : "Save page"}
        </button>
        <p className="text-xs text-slate-500">
          Previous page revisions remain stored on the server. Only project
          owners or company admins can edit.
        </p>
      </form>
    </div>
  );
}

export function ProjectFilesPage() {
  const { projectId } = useProjectWorkspace();
  return <ProjectNotesAndFiles key={projectId} projectId={projectId} />;
}

function ProjectNotesAndFiles({ projectId }: { projectId: number }) {
  const [notes, setNotes] = useState<ProjectNote[]>([]);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [deletion, setDeletion] = useState<{
    id: number;
    kind: "note" | "file";
    name?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [notesError, setNotesError] = useState("");
  const [filesError, setFilesError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      work.projectNotes(projectId),
      work.projectFiles(projectId),
    ]).then(([n, f]) => {
      if (!active) return;
      if (n.status === "fulfilled") setNotes(n.value);
      if (f.status === "fulfilled") setFiles(f.value);
      setNotesError(n.status === "rejected" ? message(n.reason) : "");
      setFilesError(f.status === "rejected" ? message(f.reason) : "");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [projectId, reload]);

  async function postNote(event: FormEvent) {
    event.preventDefault();
    if (busy || !note.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (editing === null) await work.postProjectNote(projectId, note.trim());
      else await work.editProjectNote(projectId, editing, note.trim());
      setEditing(null);
      setNote("");
      setNotes(await work.projectNotes(projectId));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File, replaceId?: number) {
    setBusy(true);
    setError("");
    try {
      if (replaceId === undefined)
        await work.uploadProjectFile(projectId, file);
      else await work.replaceProjectFile(projectId, replaceId, file);
      setFiles(await work.projectFiles(projectId));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number, kind: "note" | "file") {
    if (busy) return;
    setDeletion(null);
    setBusy(true);
    setError("");
    try {
      if (kind === "note") {
        await work.deleteProjectNote(projectId, id);
        setNotes((current) => current.filter((item) => item.id !== id));
        if (editing === id) {
          setEditing(null);
          setNote("");
        }
      } else {
        await work.deleteProjectFile(projectId, id);
        setFiles((current) =>
          current.filter((item) => item.issue_id != null || item.id !== id),
        );
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function download(file: ProjectFile) {
    try {
      const blob =
        file.issue_id == null
          ? await work.downloadProjectFile(projectId, file.id)
          : await work.downloadAttachment(file.issue_id, file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.file_name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(message(err));
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Notes and Files</h2>
      <ActionDialog
        open={deletion !== null}
        title={
          deletion?.kind === "file"
            ? "Delete project file?"
            : "Delete project note?"
        }
        description={
          deletion?.name
            ? `“${deletion.name}” will be permanently deleted.`
            : "This note will be permanently deleted."
        }
        confirmLabel={deletion?.kind === "file" ? "Delete file" : "Delete note"}
        tone="danger"
        busy={busy}
        onCancel={() => setDeletion(null)}
        onConfirm={() => {
          if (deletion) void remove(deletion.id, deletion.kind);
        }}
      />
      {error && <PanelError text={error} />}
      {loading && <p role="status">Loading project notes and files…</p>}
      <section className="card space-y-4 p-5">
        <h3 className="font-bold">Notes ({notes.length})</h3>
        <form className="space-y-2" onSubmit={postNote}>
          <label className="block text-sm">
            {editing === null ? "Add a project note" : "Edit project note"}
            <textarea
              required
              maxLength={5000}
              rows={3}
              className="mt-1 w-full rounded-lg border p-2"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={busy}
            />
          </label>
          <button
            className="btn btn-primary"
            disabled={loading || busy || !!notesError || !note.trim()}
          >
            {editing === null ? "Post note" : "Save edit"}
          </button>
          {editing !== null && (
            <button
              type="button"
              className="btn btn-secondary ml-2"
              disabled={busy}
              onClick={() => {
                setEditing(null);
                setNote("");
              }}
            >
              Cancel
            </button>
          )}
        </form>
        {notes.map((entry) => (
          <article key={entry.id} className="rounded-lg border p-3">
            <p className="text-xs text-slate-500">
              {entry.author_name} ·{" "}
              {entry.created_at.replace("T", " ").slice(0, 19)}
            </p>
            {entry.edited_at && (
              <p className="text-xs text-slate-500">
                Edited by {entry.editor_name} ·{" "}
                {entry.edited_at.replace("T", " ").slice(0, 19)}
              </p>
            )}
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">
              {entry.body}
            </p>
            {!!entry.can_manage && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={(event) => {
                    setEditing(entry.id);
                    setNote(entry.body);
                    event.currentTarget
                      .closest("section")
                      ?.querySelector("textarea")
                      ?.focus();
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-secondary text-red-700"
                  disabled={busy}
                  onClick={() => setDeletion({ id: entry.id, kind: "note" })}
                >
                  Delete
                </button>
              </div>
            )}
          </article>
        ))}
        {notesError && (
          <PanelError
            text={`Could not load project notes: ${notesError}`}
            retry={
              loading || busy
                ? undefined
                : () => setReload((value) => value + 1)
            }
          />
        )}
        {!loading && !notesError && !notes.length && (
          <p className="text-sm text-slate-500">No project notes yet.</p>
        )}
      </section>
      <section className="card space-y-4 p-5">
        <h3 className="flex items-center gap-2 font-bold">
          <FileText size={18} aria-hidden="true" />
          Files ({files.length})
        </h3>
        <ProjectFilePicker
          label="Upload file"
          disabled={loading || busy || !!filesError}
          onPick={(file) => void upload(file)}
        />
        <p className="text-xs text-slate-500">
          PDF, PNG, JPEG, Word and Excel up to 5 MB.
        </p>
        {files.map((file) => (
          <div
            key={`${file.issue_id ?? "project"}:${file.id}`}
            className="flex flex-wrap justify-between gap-2 rounded-lg border p-3"
          >
            <div>
              <p className="flex items-center gap-2 break-all font-medium">
                <ProjectFileIcon name={file.file_name} />
                {file.file_name}
              </p>
              <p className="text-xs text-slate-500">
                {file.uploader_name} ·{" "}
                {file.created_at.replace("T", " ").slice(0, 19)} ·{" "}
                {Math.ceil(file.file_size / 1024)} KB
                {file.issue_id != null && (
                  <>
                    {" "}
                    ·{" "}
                    <Link to={`../issues/${file.issue_id}`}>
                      Issue #{file.issue_id}
                    </Link>
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void download(file)}
              >
                Download
              </button>
              {file.issue_id == null && !!file.can_manage && (
                <>
                  <ProjectFilePicker
                    label="Replace"
                    disabled={busy}
                    onPick={(replacement) => void upload(replacement, file.id)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary text-red-700"
                    disabled={busy}
                    onClick={() =>
                      setDeletion({
                        id: file.id,
                        kind: "file",
                        name: file.file_name,
                      })
                    }
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
            {file.replaced_at && (
              <p className="w-full text-xs text-slate-500">
                Replaced by {file.replacer_name} ·{" "}
                {file.replaced_at.replace("T", " ").slice(0, 19)}
              </p>
            )}
          </div>
        ))}
        {filesError && (
          <PanelError
            text={`Could not load project files: ${filesError}`}
            retry={
              loading || busy
                ? undefined
                : () => setReload((value) => value + 1)
            }
          />
        )}
        {!loading && !filesError && !files.length && (
          <p className="text-sm text-slate-500">No files yet.</p>
        )}
      </section>
    </div>
  );
}

function ProjectFilePicker({
  label,
  disabled,
  onPick,
}: {
  label: string;
  disabled: boolean;
  onPick: (file: File) => void;
}) {
  return (
    <label
      className={`btn btn-secondary ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer focus-within:ring-2"}`}
    >
      <FileUp size={16} aria-hidden="true" /> {label}
      <input
        className="sr-only"
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPick(file);
        }}
      />
    </label>
  );
}

function ProjectFileIcon({ name }: { name: string }) {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const icon = ["png", "jpg", "jpeg"].includes(extension)
    ? Image
    : ["xls", "xlsx"].includes(extension)
      ? FileSpreadsheet
      : FileText;
  const Icon = icon;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-violet-50 px-2 py-1 text-xs uppercase text-violet-800">
      <Icon size={16} aria-hidden="true" />
      {extension || "File"}
    </span>
  );
}

export function ProjectSettingsPage() {
  const { project, projectId, reloadProject } = useProjectWorkspace();
  const [name, setName] = useState(project.projectName);
  const [description, setDescription] = useState(project.description || "");
  const [start, setStart] = useState(
    dateText(project.startDate) === "—" ? "" : dateText(project.startDate),
  );
  const [end, setEnd] = useState(
    dateText(project.endDate) === "—" ? "" : dateText(project.endDate),
  );
  const [priority, setPriority] = useState(project.priority);
  const [status, setStatus] = useState(project.status);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await projectService.update(projectId, {
        projectName: name,
        projectCode: project.projectCode,
        description,
        clientName: project.clientName || "",
        teamId: project.teamId ?? undefined,
        managerId: project.managerId ?? null,
        startDate: start,
        endDate: end || undefined,
        priority,
      });
      if (status !== project.status)
        await projectService.updateStatus(projectId, status);
      await reloadProject();
      setNotice("Project updated successfully.");
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="card max-w-3xl space-y-4 p-5">
      <h2 className="text-xl font-bold">Project settings</h2>
      <p className="text-sm text-slate-500">
        Changes require project owner or company administration permissions.
      </p>
      {error && <PanelError text={error} />}{" "}
      {notice && (
        <p
          role="status"
          className="rounded-lg bg-green-50 p-3 text-sm text-green-700"
        >
          {notice}
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm">
          Project name{" "}
          <input
            required
            className="mt-1 w-full rounded-lg border p-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          Project code{" "}
          <input
            disabled
            className="mt-1 w-full rounded-lg border bg-slate-100 p-2"
            value={project.projectCode}
          />
        </label>
        <label className="block text-sm">
          Description{" "}
          <textarea
            rows={5}
            className="mt-1 w-full rounded-lg border p-2"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm">
            Start date{" "}
            <input
              required
              type="date"
              className="mt-1 w-full rounded-lg border p-2"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label className="text-sm">
            End date{" "}
            <input
              type="date"
              min={start}
              className="mt-1 w-full rounded-lg border p-2"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <label className="text-sm">
            Priority{" "}
            <select
              className="mt-1 w-full rounded-lg border p-2"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {[...new Set([...PRIORITIES, project.priority])].map((v) => (
                <option key={v} value={v}>
                  {plainLabel(v)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Status{" "}
            <select
              className="mt-1 w-full rounded-lg border p-2"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {[
                ...new Set([
                  "PLANNED",
                  "ACTIVE",
                  "ON_HOLD",
                  "COMPLETED",
                  "CANCELLED",
                  project.status,
                ]),
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
        <button disabled={saving} className="btn btn-primary">
          {saving ? "Saving…" : "Save project"}
        </button>
      </form>
    </section>
  );
}
