import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Filter,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useProjectWorkspace } from "./ProjectWorkspaceLayout";
import {
  workManagementApi as work,
  type WorkOption,
} from "../../services/workManagementApi";
import {
  projectAdvancedApi as advanced,
  type IssueFilters,
  type IssueRow,
  type Member,
  type SavedQuery,
} from "../../services/projectAdvancedApi";
import { apiErrorMessage } from "../../services/api";
import IssueCard from "./IssueCard";
import IssueQuickMenu from "./IssueQuickMenu";
import "../../styles/work-management.css";

const field =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const priorities = ["LOW", "NORMAL", "MEDIUM", "HIGH", "URGENT", "IMMEDIATE"];
const defaultFilters: IssueFilters = {
  search: "",
  includeClosed: true,
  sort: "updated",
  page: 0,
  size: 12,
};
export default function ProjectIssuesAdvancedPage() {
  const { project, projectId } = useProjectWorkspace();
  const [urlParams] = useSearchParams();
  const [view, setView] = useState<"list" | "board">("list");
  const trackerFromSummary = urlParams.get("tracker");
  const [draft, setDraft] = useState<IssueFilters>({ ...defaultFilters });
  const [applied, setApplied] = useState<IssueFilters>({ ...defaultFilters });
  const [rows, setRows] = useState<IssueRow[]>([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(true);
  const [trackers, setTrackers] = useState<WorkOption[]>([]),
    [statuses, setStatuses] = useState<WorkOption[]>([]);
  const [members, setMembers] = useState<Member[]>([]),
    [saved, setSaved] = useState<SavedQuery[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false),
    [savedOpen, setSavedOpen] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [refresh, setRefresh] = useState(0);
  const [queryName, setQueryName] = useState(""),
    [queryPublic, setQueryPublic] = useState(false),
    [canManage, setCanManage] = useState(false);
  const pages = Math.max(1, Math.ceil(total / (applied.size || 12)));
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await advanced.issues(projectId, applied);
      setRows(r.items);
      setTotal(r.total);
    } catch (e) {
      setError(apiErrorMessage(e));
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [projectId, applied]);
  useEffect(() => {
    void load();
  }, [load, refresh]);
  useEffect(() => {
    let live = true;
    void Promise.allSettled([
      work.trackers(projectId),
      work.statuses(projectId),
      advanced.members(projectId),
      advanced.queries(projectId),
      advanced.settings(projectId),
    ]).then(([t, s, m, q, c]) => {
      if (!live) return;
      if (t.status === "fulfilled") setTrackers(t.value);
      if (s.status === "fulfilled") setStatuses(s.value);
      if (m.status === "fulfilled") setMembers(m.value);
      if (q.status === "fulfilled") setSaved(q.value);
      setCanManage(c.status === "fulfilled" && c.value.canManage === true);
    });
    return () => {
      live = false;
    };
  }, [projectId, refresh]);
  // Tracker summary cards link here with a readable tracker name.
  useEffect(() => {
    if (!trackerFromSummary || !trackers.length) return;
    const t = trackers.find(
      (x) => x.label.toLowerCase() === trackerFromSummary.toLowerCase(),
    );
    if (t) {
      setDraft((old) => ({ ...old, trackerId: t.id, page: 0 }));
      setApplied((old) => ({ ...old, trackerId: t.id, page: 0 }));
    }
  }, [trackerFromSummary, trackers]);
  function reset() {
    setDraft({ ...defaultFilters });
    setApplied({ ...defaultFilters });
  }
  function apply(e: FormEvent) {
    e.preventDefault();
    setApplied({ ...draft, page: 0 });
  }
  async function saveQuery() {
    if (!queryName.trim()) return;
    try {
      await advanced.saveQuery(projectId, {
        title: queryName.trim(),
        filtersJson: JSON.stringify({ ...draft, page: 0 }),
        isPublic: queryPublic,
      });
      setQueryName("");
      setNotice("Saved query created");
      setRefresh((x) => x + 1);
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  }
  function useQuery(q: SavedQuery) {
    try {
      const f = JSON.parse(q.filters_json) as IssueFilters;
      delete f.versionId;
      setDraft({ ...defaultFilters, ...f, page: 0 });
      setApplied({ ...defaultFilters, ...f, page: 0 });
      setNotice(`Applied ${q.title}`);
    } catch {
      setError("Saved query cannot be loaded");
    }
  }
  return (
    <div className="ph-work ph-work-issues space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Project Issues
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {project.projectName} · Search, review, and update issues in one
            place
          </p>
        </div>
        <Link className="btn btn-primary" to="new">
          <Plus size={16} /> New Issue
        </Link>
      </header>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </div>
      )}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <form className="flex flex-wrap items-center gap-2" onSubmit={apply}>
          <label className="relative min-w-[190px] flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={17}
            />
            <input
              type="search"
              aria-label="Search project issues"
              className={`${field} pl-10`}
              placeholder="Search issue ID or subject..."
              value={draft.search || ""}
              onChange={(e) =>
                setDraft((f) => ({ ...f, search: e.target.value }))
              }
            />
          </label>
          <div className="ph-work-switch" aria-label="Issue view">
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              List
            </button>
            <button
              type="button"
              aria-pressed={view === "board"}
              onClick={() => setView("board")}
            >
              Board
            </button>
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            <Filter size={16} /> Filters
          </button>
          <button type="button" className="btn btn-secondary" onClick={reset}>
            <RefreshCw size={15} /> Reset
          </button>
        </form>
        {filtersOpen && (
          <form
            onSubmit={apply}
            className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <label className="text-xs font-semibold">
              Tracker
              <select
                className={`${field} mt-1`}
                value={draft.trackerId ?? ""}
                onChange={(e) =>
                  setDraft((f) => ({
                    ...f,
                    trackerId: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  }))
                }
              >
                <option value="">All trackers</option>
                {trackers.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              Status
              <select
                className={`${field} mt-1`}
                value={draft.statusId ?? ""}
                onChange={(e) =>
                  setDraft((f) => ({
                    ...f,
                    statusId: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  }))
                }
              >
                <option value="">All statuses</option>
                {statuses.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              Priority
              <select
                className={`${field} mt-1`}
                value={draft.priority ?? ""}
                onChange={(e) =>
                  setDraft((f) => ({
                    ...f,
                    priority: e.target.value || undefined,
                  }))
                }
              >
                <option value="">All priorities</option>
                {priorities.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              Assignee
              <select
                className={`${field} mt-1`}
                value={draft.assigneeId ?? ""}
                onChange={(e) =>
                  setDraft((f) => ({
                    ...f,
                    assigneeId: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  }))
                }
              >
                <option value="">Everyone</option>
                {members.map((x) => (
                  <option key={x.employee_id} value={x.employee_id}>
                    {x.employee_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              Sort
              <select
                className={`${field} mt-1`}
                value={draft.sort || "updated"}
                onChange={(e) =>
                  setDraft((f) => ({ ...f, sort: e.target.value }))
                }
              >
                {[
                  ["updated", "Recently updated"],
                  ["id", "Issue ID"],
                  ["due", "Due date"],
                  ["priority", "Priority"],
                  ["subject", "Subject"],
                ].map(([v, k]) => (
                  <option key={v} value={v}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 self-end py-2 text-sm">
              <input
                type="checkbox"
                checked={!!draft.includeClosed}
                onChange={(e) =>
                  setDraft((f) => ({ ...f, includeClosed: e.target.checked }))
                }
              />{" "}
              Include closed
            </label>
            <div className="flex items-end">
              <button className="btn btn-primary w-full" type="submit">
                Apply filters
              </button>
            </div>
          </form>
        )}
        <button
          type="button"
          className="flex items-center gap-2 text-xs font-semibold text-violet-700"
          onClick={() => setSavedOpen((v) => !v)}
          aria-expanded={savedOpen}
        >
          <SlidersHorizontal size={15} /> Saved queries {savedOpen ? "−" : "+"}
        </button>
        {savedOpen && (
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap gap-2">
              {saved.map((x) => (
                <button
                  type="button"
                  key={x.id}
                  className="rounded-xl border border-violet-200 px-3 py-2 text-sm text-violet-700"
                  onClick={() => useQuery(x)}
                >
                  {x.title}
                </button>
              ))}
              {saved.length === 0 && (
                <span className="text-sm text-slate-500">
                  No saved queries.
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                className={`${field} max-w-60`}
                placeholder="Query name"
                value={queryName}
                onChange={(e) => setQueryName(e.target.value)}
              />
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={queryPublic}
                  disabled={!canManage}
                  onChange={(e) => setQueryPublic(e.target.checked)}
                />{" "}
                Share with project
              </label>
              <button
                className="btn btn-secondary"
                disabled={!queryName.trim()}
                type="button"
                onClick={saveQuery}
              >
                <BookmarkPlus size={15} /> Save query
              </button>
            </div>
          </div>
        )}
      </section>
      <div className="space-y-3" aria-live="polite">
        {loading ? (
          <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
            Loading project issues…
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border bg-white p-8 text-center">
            <h3 className="font-bold">No issues match the filters</h3>
            <p className="mt-2 text-sm text-slate-500">
              Try Reset or choose a different status, tracker or assignee.
            </p>
          </div>
        ) : view === "list" ? (
          <div
            className="ph-work-issue-table"
            role="table"
            aria-label="Project issues"
          >
            <div className="ph-work-issue-row ph-work-issue-head" role="row">
              {[
                "Issue",
                "Tracker",
                "Status",
                "Assignee",
                "Priority",
                "Due / progress",
                "Actions",
              ].map((h) => (
                <span key={h} role="columnheader">
                  {h}
                </span>
              ))}
            </div>
            {rows.map((row) => (
              <div className="ph-work-issue-row" role="row" key={row.id}>
                <div role="cell" data-label="Issue">
                  <Link className="ph-work-link font-semibold" to={`${row.id}`}>
                    {row.subject}
                  </Link>
                  <p className="text-xs text-slate-500">#{row.id}</p>
                </div>
                <div role="cell" data-label="Tracker">
                  {row.tracker_name}
                </div>
                <div role="cell" data-label="Status">
                  <span
                    className="ph-work-status"
                    data-status={
                      row.closed
                        ? "completed"
                        : row.status_name.toLowerCase().replaceAll("_", " ")
                    }
                  >
                    {row.status_name}
                  </span>
                </div>
                <div role="cell" data-label="Assignee">
                  {row.assignee_name || "Unassigned"}
                </div>
                <div
                  role="cell"
                  data-label="Priority"
                  className={
                    /HIGH|URGENT|IMMEDIATE/i.test(row.priority)
                      ? "text-red-600 dark:text-red-400"
                      : ""
                  }
                >
                  {row.priority.replaceAll("_", " ")}
                </div>
                <div role="cell" data-label="Due / progress">
                  <span>{row.due_date?.slice(0, 10) || "—"}</span>
                  <div className="ph-work-progress">
                    <span>
                      {Math.max(
                        0,
                        Math.min(100, Number(row.done_percent) || 0),
                      )}
                      %
                    </span>
                    <div>
                      <i
                        style={{
                          width: `${Math.max(0, Math.min(100, Number(row.done_percent) || 0))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div role="cell" data-label="Actions">
                  <IssueQuickMenu
                    issueId={row.id}
                    projectId={projectId}
                    canEdit={row.can_edit !== false}
                    onChanged={() => setRefresh((x) => x + 1)}
                    onDeleted={() => setRefresh((x) => x + 1)}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="ph-work-board" aria-label="Issues grouped by status">
            {[
              ...new Map([
                ...statuses.map((s) => [s.id, s.label] as const),
                ...rows.map((r) => [r.status_id, r.status_name] as const),
              ]).entries(),
            ].map(([id, label]) => {
              const group = rows.filter((r) => r.status_id === id);
              return (
                <section key={id} className="ph-work-board-column">
                  <header>
                    <strong>{label}</strong>
                    <span>{group.length}</span>
                  </header>
                  {group.length ? (
                    group.map((row) => (
                      <IssueCard
                        key={row.id}
                        id={row.id}
                        subject={row.subject}
                        to={`${row.id}`}
                        tracker={row.tracker_name}
                        status={row.status_name}
                        priority={row.priority}
                        assignee={row.assignee_name}
                        dueDate={row.due_date}
                        donePercent={row.done_percent}
                        inlineMenu={{
                          projectId,
                          canEdit: row.can_edit !== false,
                          onChanged: () => setRefresh((x) => x + 1),
                          onDeleted: () => setRefresh((x) => x + 1),
                        }}
                      />
                    ))
                  ) : (
                    <p className="ph-work-empty">No issues on this page</p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <span>
          {total} matching issues · Page {(applied.page || 0) + 1} of {pages}
          {view === "board" && " · Board shows this page only"}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!applied.page}
            onClick={() =>
              setApplied((f) => ({
                ...f,
                page: Math.max(0, (f.page || 0) - 1),
              }))
            }
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={(applied.page || 0) + 1 >= pages}
            onClick={() =>
              setApplied((f) => ({ ...f, page: (f.page || 0) + 1 }))
            }
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      </footer>
    </div>
  );
}
