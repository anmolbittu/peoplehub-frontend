import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import IssueCard from "./work/IssueCard";
import {
  Activity,
  BookOpen,
  FolderKanban,
  ListTodo,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { projectService } from "../services/projectService";
import { apiErrorMessage } from "../services/api";
import {
  workPortfolioApi,
  type PortfolioPage,
  type PortfolioIssue,
  type PortfolioActivity,
  type PortfolioTime,
  type PortfolioWiki,
} from "../services/workManagementApi";
import type { Project } from "../types";

type Section =
  | "overview"
  | "issues"
  | "my-work"
  | "activity"
  | "spent-time"
  | "gantt"
  | "calendar"
  | "knowledge";
const titles: Record<Section, string> = {
  overview: "Work Overview",
  issues: "Issues",
  "my-work": "My Work",
  activity: "Project Activity",
  "spent-time": "Spent Time",
  gantt: "Work Timeline",
  calendar: "Work Calendar",
  knowledge: "Wiki & Files",
};
const links = [
  { title: "Projects", path: "/projects", icon: FolderKanban },
  { title: "Issues", path: "/work/issues", icon: ListTodo },
];
const EMPTY_PAGE = { items: [], total: 0, page: 0, size: 25 };
function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return d.slice(0, 10);
}
function PageNav({
  page,
  total,
  size,
  change,
}: {
  page: number;
  total: number;
  size: number;
  change: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
      <span className="text-slate-500">
        {total} matching records · Page {page + 1} of {pages}
      </span>
      <div className="flex gap-2">
        <button
          className="btn btn-secondary"
          disabled={page <= 0}
          onClick={() => change(page - 1)}
        >
          Previous
        </button>
        <button
          className="btn btn-secondary"
          disabled={page + 1 >= pages}
          onClick={() => change(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
function Alert({ value, retry }: { value: string; retry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      {value}{" "}
      <button className="ml-3 font-semibold underline" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
function IssueTable({
  items,
  onDeleted,
}: {
  items: PortfolioIssue[];
  onDeleted: () => void;
}) {
  return (
    <div className="space-y-3 p-4">
      {items.map((issue) => (
        <IssueCard
          key={issue.id}
          id={issue.id}
          subject={issue.subject}
          to={`/projects/${issue.project_id}/issues/${issue.id}`}
          tracker={issue.tracker_name}
          status={issue.status_name}
          priority={issue.priority}
          project={issue.project_name}
          dueDate={issue.due_date}
          donePercent={issue.done_percent}
          inlineMenu={{
            projectId: issue.project_id,
            onChanged: onDeleted,
            onDeleted,
          }}
        />
      ))}
      {!items.length && (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
          <p className="font-semibold">No issues match these filters</p>
          <p className="mt-2 text-sm text-slate-500">
            For Admin accounts, try “All accessible issues”. Employees only see
            issues the API allows them to access.
          </p>
        </div>
      )}
    </div>
  );
}

function GanttPreview({ items }: { items: PortfolioIssue[] }) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const start = new Date(now);
  start.setDate(start.getDate() - 7);
  const end = new Date(now);
  end.setDate(end.getDate() + 35);
  const days = (end.getTime() - start.getTime()) / 86400000;
  const tasks = items.filter((x) => x.start_date || x.due_date);
  if (!tasks.length)
    return (
      <div className="p-6 text-sm text-slate-500">
        No scheduled issues on this page. Add start and due dates to issues.
      </div>
    );
  return (
    <div className="space-y-3 p-4">
      <p className="text-xs text-slate-500">
        Read-only 6-week window · Dates outside this window are clipped
      </p>
      {tasks.map((i) => {
        const s = new Date(i.start_date || i.due_date || "");
        const e = new Date(i.due_date || i.start_date || "");
        const from = Math.max(
          0,
          Math.min(days, (s.getTime() - start.getTime()) / 86400000),
        );
        const until = Math.max(
          from + 1,
          Math.min(days + 1, (e.getTime() - start.getTime()) / 86400000 + 1),
        );
        return (
          <div
            key={i.id}
            className="grid grid-cols-[minmax(130px,1fr)_2fr] items-center gap-3 text-sm"
          >
            <Link
              className="truncate text-violet-700 hover:underline"
              to={`/projects/${i.project_id}/issues/${i.id}`}
            >
              #{i.id} {i.subject}
            </Link>
            <div
              className="relative h-6 rounded bg-slate-100"
              title={`${fmtDate(i.start_date)} – ${fmtDate(i.due_date)}`}
            >
              <div
                className="absolute top-1 h-4 rounded bg-violet-500"
                style={{
                  left: `${(from / days) * 100}%`,
                  width: `${Math.max(1, ((until - from) / days) * 100)}%`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
export default function WorkHubPage() {
  const location = useLocation();
  const segment = location.pathname.replace(/^\/work\/?/, "").split("/")[0];
  const section: Section =
    segment in titles && !["gantt", "knowledge"].includes(segment)
      ? (segment as Section)
      : "issues";
  const { user, accountScope } = useAuth();
  const isCompanyAdmin =
    user?.role === "ADMIN" || accountScope?.platformAdmin === true;
  const [page, setPage] = useState(0),
    [q, setQ] = useState(""),
    [search, setSearch] = useState("");
  const [scope, setScope] = useState<"all" | "mine" | "reported">("mine");
  const [state, setState] = useState<"all" | "open" | "closed" | "overdue">(
    "all",
  );
  const [issueData, setIssueData] =
    useState<PortfolioPage<PortfolioIssue>>(EMPTY_PAGE);
  const [timeData, setTimeData] =
    useState<PortfolioPage<PortfolioTime>>(EMPTY_PAGE);
  const [activityData, setActivityData] =
    useState<PortfolioPage<PortfolioActivity>>(EMPTY_PAGE);
  const [wikiData, setWikiData] =
    useState<PortfolioPage<PortfolioWiki>>(EMPTY_PAGE);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    setPage(0);
    setQ("");
    setSearch("");
    setState("all");
    setScope(
      section === "my-work"
        ? "mine"
        : section === "issues" && isCompanyAdmin
          ? "all"
          : section === "issues"
            ? "mine"
            : "all",
    );
  }, [section, isCompanyAdmin]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(0);
      setSearch(q);
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const issuePage =
      section === "overview" ||
      section === "issues" ||
      section === "my-work" ||
      section === "gantt" ||
      section === "calendar";
    const work = async () => {
      try {
        if (issuePage) {
          const result = await workPortfolioApi.issues({
            page,
            size: 25,
            q: search,
            scope:
              section === "my-work" || section === "issues" ? scope : "all",
            state,
          });
          if (active) setIssueData(result);
        } else if (section === "spent-time") {
          const result = await workPortfolioApi.time(page);
          if (active) setTimeData(result);
        } else if (section === "activity") {
          const result = await workPortfolioApi.activity(page);
          if (active) setActivityData(result);
        } else if (section === "knowledge") {
          const result = await workPortfolioApi.wiki(page);
          if (active) setWikiData(result);
        }
        if (section === "overview") {
          const list = await projectService.list();
          if (active) setProjects(list);
        }
      } catch (e) {
        if (active) setError(apiErrorMessage(e));
      } finally {
        if (active) setLoading(false);
      }
    };
    void work();
    return () => {
      active = false;
    };
  }, [section, page, search, scope, state, refresh]);
  const issueList = issueData.items;
  const dueGroups = useMemo(() => {
    const result = new Map<string, PortfolioIssue[]>();
    issueList.forEach((i) => {
      if (i.due_date) {
        const date = i.due_date.slice(0, 10);
        result.set(date, [...(result.get(date) || []), i]);
      }
    });
    return Array.from(result.entries()).sort((a, b) =>
      a[0].localeCompare(b[0]),
    );
  }, [issueList]);
  const counts = [
    { label: "Accessible projects", value: projects.length },
    { label: "Issues on this page", value: issueList.length },
    {
      label: "Open issues on this page",
      value: issueList.filter((i) => !i.is_closed).length,
    },
  ];
  return (
    <main className="page-shell space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">
            PeopleHub / Work
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {titles[section]}
          </h1>
          <p className="text-sm text-slate-500">
            {section === "my-work"
              ? "Issues assigned to or reported by you across accessible projects"
              : "Issue workspace across projects you can access"}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="btn btn-secondary"
            aria-label="Refresh Work"
            onClick={() => setRefresh((x) => x + 1)}
          >
            <RefreshCw size={16} />
          </button>
          {section === "overview" && (
            <Link className="btn btn-primary" to="/projects/new">
              <Plus size={16} /> New Project
            </Link>
          )}
        </div>
      </header>
      {error && <Alert value={error} retry={() => setRefresh((x) => x + 1)} />}
      {section === "overview" && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {counts.map((x) => (
              <div key={x.label} className="card p-4">
                <p className="text-sm text-slate-500">{x.label}</p>
                <p className="mt-2 text-2xl font-bold">
                  {loading ? "…" : x.value}
                </p>
              </div>
            ))}
          </div>
          <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            {links.map((l) => (
              <Link
                key={l.path}
                to={l.path}
                className="flex items-center gap-2 rounded-lg border p-3 text-sm hover:bg-violet-50"
              >
                <l.icon size={17} />
                {l.title}
              </Link>
            ))}
          </div>
          <div className="card p-4">
            <h2 className="mb-3 font-semibold">Your accessible projects</h2>
            <div className="grid gap-2 md:grid-cols-2">
              {projects.slice(0, 12).map((p) => (
                <Link
                  key={p.id}
                  className="rounded-lg border p-3 hover:bg-violet-50"
                  to={`/projects/${p.id}`}
                >
                  <div className="font-semibold">{p.projectName}</div>
                  <div className="text-xs text-slate-500">
                    {p.projectCode} · {p.status}
                  </div>
                </Link>
              ))}
            </div>
            <Link
              to="/projects"
              className="mt-3 block text-sm font-medium text-violet-700"
            >
              View all projects
            </Link>
          </div>
        </>
      )}
      {(section === "overview" ||
        section === "issues" ||
        section === "my-work" ||
        section === "gantt" ||
        section === "calendar") && (
        <section className="card overflow-visible">
          <div className="flex flex-wrap items-center gap-2 border-b p-4">
            <h2 className="mr-auto font-semibold">
              {section === "gantt"
                ? "Issue timeline"
                : section === "calendar"
                  ? "Upcoming deadlines"
                  : "Issues"}
            </h2>
            {(section === "my-work" || section === "issues") && (
              <select
                aria-label="Issue visibility"
                className="input"
                value={scope}
                onChange={(e) => {
                  setPage(0);
                  setScope(e.target.value as typeof scope);
                }}
              >
                <option value="mine">Assigned to me</option>
                <option value="reported">Reported by me</option>
                <option value="all">All accessible issues</option>
              </select>
            )}
            <select
              aria-label="Issue state"
              className="input"
              value={state}
              onChange={(e) => {
                setPage(0);
                setState(e.target.value as typeof state);
              }}
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="overdue">Overdue</option>
            </select>
            <label className="relative">
              <Search
                size={15}
                className="absolute left-3 top-3 text-slate-400"
              />
              <input
                aria-label="Search issues"
                className="input pl-9"
                placeholder="Search issues or projects"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </div>
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading…</p>
          ) : section === "gantt" ? (
            <GanttPreview items={issueList} />
          ) : section === "calendar" ? (
            <div className="space-y-3 p-4">
              {dueGroups.map(([date, items]) => (
                <div key={date} className="rounded-lg border p-3">
                  <h3 className="mb-2 font-semibold">{date}</h3>
                  {items.map((i) => (
                    <Link
                      key={i.id}
                      className="block py-1 text-sm text-violet-700 hover:underline"
                      to={`/projects/${i.project_id}/issues/${i.id}`}
                    >
                      #{i.id} {i.subject} · {i.project_name}
                    </Link>
                  ))}
                </div>
              ))}
              {!dueGroups.length && (
                <p className="text-sm text-slate-500">
                  No due dates in matching issues.
                </p>
              )}
            </div>
          ) : (
            <IssueTable
              items={issueList}
              onDeleted={() => setRefresh((x) => x + 1)}
            />
          )}
          <PageNav
            page={issueData.page}
            total={issueData.total}
            size={issueData.size}
            change={setPage}
          />
          {section === "gantt" && (
            <p className="border-t px-4 py-2 text-xs text-slate-500">
              Timeline uses the currently displayed page of issues. For
              full-project planning open a project’s Gantt tab.
            </p>
          )}
        </section>
      )}
      {section === "activity" && (
        <section className="card overflow-hidden">
          <h2 className="border-b p-4 font-semibold">Recent activity</h2>
          {loading ? (
            <p className="p-5">Loading…</p>
          ) : (
            <div className="divide-y">
              {activityData.items.map((e, i) => (
                <Link
                  key={`${e.kind}-${e.issue_id}-${i}`}
                  to={`/projects/${e.project_id}/issues/${e.issue_id}`}
                  className="flex items-center gap-3 p-4 hover:bg-violet-50"
                >
                  <Activity size={16} />
                  <div className="flex-1 text-sm">
                    <span className="font-semibold">
                      {e.kind === "COMMENT" ? "Comment on" : "Issue created:"} #
                      {e.issue_id}
                    </span>{" "}
                    {e.subject}
                    <div className="text-xs text-slate-500">
                      {e.project_name} ·{" "}
                      {String(e.occurred_at || "").slice(0, 16)}
                    </div>
                  </div>
                </Link>
              ))}
              {!activityData.items.length && (
                <p className="p-6 text-sm text-slate-500">No activity found.</p>
              )}
            </div>
          )}
          <PageNav
            page={activityData.page}
            total={activityData.total}
            size={activityData.size}
            change={setPage}
          />
        </section>
      )}
      {section === "spent-time" && (
        <section className="card overflow-hidden">
          <h2 className="border-b p-4 font-semibold">Time logs</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {[
                    "Date",
                    "Project / Issue",
                    "Employee ID",
                    "Activity",
                    "Hours",
                  ].map((h) => (
                    <th key={h} className="p-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {timeData.items.map((x) => (
                  <tr key={x.id}>
                    <td className="p-3">{fmtDate(x.spent_on)}</td>
                    <td className="p-3">
                      <Link
                        className="text-violet-700 hover:underline"
                        to={`/projects/${x.project_id}/issues/${x.issue_id}`}
                      >
                        {x.project_name} · #{x.issue_id} {x.subject}
                      </Link>
                    </td>
                    <td className="p-3">{x.employee_id}</td>
                    <td className="p-3">{x.activity}</td>
                    <td className="p-3">{Number(x.hours).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && !timeData.items.length && (
              <p className="p-6 text-sm text-slate-500">
                No time entries found.
              </p>
            )}
          </div>
          <PageNav
            page={timeData.page}
            total={timeData.total}
            size={timeData.size}
            change={setPage}
          />
        </section>
      )}
      {section === "knowledge" && (
        <section className="card overflow-hidden">
          <h2 className="border-b p-4 font-semibold">Wiki pages</h2>
          {wikiData.items.map((p) => (
            <Link
              to={`/projects/${p.project_id}/wiki`}
              key={p.id}
              className="flex items-center gap-3 border-b p-4 hover:bg-violet-50"
            >
              <BookOpen size={17} />
              <div className="flex-1">
                <p className="font-medium text-violet-700">{p.title}</p>
                <p className="text-xs text-slate-500">
                  {p.project_name} · Revision {p.revision}
                </p>
              </div>
            </Link>
          ))}
          {!loading && !wikiData.items.length && (
            <p className="p-6 text-sm text-slate-500">
              No project wiki pages found. Project files can be opened in each
              project's Files tab.
            </p>
          )}
          <PageNav
            page={wikiData.page}
            total={wikiData.total}
            size={wikiData.size}
            change={setPage}
          />
        </section>
      )}
    </main>
  );
}
