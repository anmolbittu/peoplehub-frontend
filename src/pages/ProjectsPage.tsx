import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  FolderKanban,
  Plus,
  RefreshCcw,
  Search,
  Settings2,
} from "lucide-react";
import { projectService } from "../services/projectService";
import { apiErrorMessage } from "../services/api";
import type { Project } from "../types";
import { shortDate } from "../utils/format";

type Filter = "ALL" | "ACTIVE" | "PLANNED" | "COMPLETED" | "ON_HOLD";
const priorityText: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Normal",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};
const clean = (value: unknown) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[_-]/g, " ");

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [hierarchy, setHierarchy] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [showOptions, setShowOptions] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [columns, setColumns] = useState({
    client: true,
    team: true,
    lead: true,
    priority: true,
    dates: true,
    members: true,
  });
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setProjects(await projectService.list());
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const filtered = useMemo(
    () =>
      projects.filter((p) => {
        const term = search.trim().toLowerCase();
        const matchesTerm =
          !term ||
          [
            p.projectName,
            p.projectCode,
            p.description,
            p.clientName,
            p.teamName,
            p.managerName,
          ].some((v) => clean(v).includes(term));
        const status = clean(p.status);
        const matchesStatus =
          filter === "ALL" ||
          (filter === "ACTIVE"
            ? ["active", "in progress"].includes(status)
            : status === clean(filter));
        // Only project data accessible from the API should be visible. The backend must enforce ownership checks.
        const matchesMine = !onlyMine || (p.members?.length ?? 0) > 0;
        return (
          matchesTerm &&
          matchesStatus &&
          matchesMine &&
          (typeFilter === "ALL" ||
            (p.projectType || "DEVELOPMENT") === typeFilter)
        );
      }),
    [projects, search, filter, onlyMine, typeFilter],
  );
  return (
    <div className="page-shell space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <FolderKanban size={17} /> Work Management / Projects
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            Plan projects, manage members, and track development work.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => void load()}
          >
            <RefreshCcw size={16} /> Refresh
          </button>
          <Link to="/projects/new" className="btn btn-primary">
            <Plus size={16} /> New project
          </Link>
        </div>
      </div>
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      <div className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="flex items-center gap-2 font-semibold text-slate-800"
          >
            {showFilters ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )}{" "}
            Filters
          </button>
          <span className="text-xs text-slate-500">
            {filtered.length} of {projects.length} projects
          </span>
        </div>
        {showFilters && (
          <div className="mt-4 grid gap-4 md:grid-cols-4">
            <label className="block">
              <span className="label">Search projects</span>
              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  className="input input-with-icon"
                  type="search"
                  aria-label="Search projects"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, code, client, lead..."
                />
              </div>
            </label>
            <label className="block">
              <span className="label">Project status</span>
              <select
                className="select"
                value={filter}
                onChange={(e) => setFilter(e.target.value as Filter)}
              >
                <option value="ALL">All statuses</option>
                <option value="PLANNED">Planned</option>
                <option value="ACTIVE">Active / In Progress</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </label>
            <label className="block">
              <span className="label">Project type</span>
              <select
                className="select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="ALL">All types</option>
                {[
                  "DEVELOPMENT",
                  "MAINTENANCE",
                  "CLIENT",
                  "INTERNAL",
                  "RESEARCH",
                  "OPERATIONS",
                  "TESTING",
                  "OTHER",
                ].map((t) => (
                  <option key={t} value={t}>
                    {t.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end gap-3">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSearch("");
                  setFilter("ALL");
                  setOnlyMine(false);
                  setTypeFilter("ALL");
                }}
              >
                Clear filters
              </button>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={onlyMine}
                  onChange={(e) => setOnlyMine(e.target.checked)}
                />{" "}
                With members
              </label>
            </div>
          </div>
        )}
        <div className="mt-4 border-t border-slate-200 pt-3">
          <button
            type="button"
            className="flex items-center gap-2 text-sm font-medium text-slate-700"
            onClick={() => setShowOptions((v) => !v)}
          >
            <Settings2 size={16} /> Table options{" "}
            {showOptions ? (
              <ChevronDown size={14} />
            ) : (
              <ChevronRight size={14} />
            )}
          </button>
          {showOptions && (
            <div className="mt-3 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={hierarchy}
                  onChange={(e) => setHierarchy(e.target.checked)}
                />{" "}
                Show project hierarchy
              </label>
              {(Object.keys(columns) as (keyof typeof columns)[]).map((k) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={columns[k]}
                    onChange={(e) =>
                      setColumns((c) => ({ ...c, [k]: e.target.checked }))
                    }
                  />
                  {k === "dates"
                    ? "Planned dates"
                    : k.charAt(0).toUpperCase() + k.slice(1)}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                {columns.client && <th className="px-4 py-3">Customer</th>}
                {columns.team && (
                  <th className="px-4 py-3">Department / Team</th>
                )}
                {columns.lead && <th className="px-4 py-3">Project lead</th>}
                {columns.priority && <th className="px-4 py-3">Priority</th>}
                {columns.dates && <th className="px-4 py-3">Planned dates</th>}
                {columns.members && <th className="px-4 py-3">Members</th>}
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...filtered]
                .sort((a, b) =>
                  hierarchy
                    ? (a.parentProjectId ?? a.id) -
                        (b.parentProjectId ?? b.id) ||
                      (a.parentProjectId ? 1 : 0) - (b.parentProjectId ? 1 : 0)
                    : 0,
                )
                .map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        className="font-semibold text-blue-700 hover:underline"
                        to={`/projects/${p.id}`}
                      >
                        {hierarchy && p.parentProjectId ? "↳ " : ""}
                        {p.projectName}
                      </Link>
                      {p.parentProjectId && (
                        <div className="mt-1 text-xs text-violet-600">
                          Subproject of{" "}
                          <Link to={`/projects/${p.parentProjectId}`}>
                            {projects.find((x) => x.id === p.parentProjectId)
                              ?.projectName || `#${p.parentProjectId}`}
                          </Link>
                        </div>
                      )}
                      <div className="mt-1 text-xs text-slate-500">
                        {p.projectCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-violet-700">
                      {clean(p.projectType || "DEVELOPMENT")}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium capitalize">
                        {clean(p.status)}
                      </span>
                    </td>
                    {columns.client && (
                      <td className="px-4 py-3">{p.clientName || "—"}</td>
                    )}
                    {columns.team && (
                      <td className="px-4 py-3">
                        {p.teamName || "Multiple departments"}
                      </td>
                    )}
                    {columns.lead && (
                      <td className="px-4 py-3">{p.managerName || "—"}</td>
                    )}
                    {columns.priority && (
                      <td className="px-4 py-3">
                        {priorityText[p.priority] || p.priority}
                      </td>
                    )}
                    {columns.dates && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        {p.startDate ? shortDate(p.startDate) : "—"}
                        <div className="text-xs text-slate-500">
                          to {p.endDate ? shortDate(p.endDate) : "Not set"}
                        </div>
                      </td>
                    )}
                    {columns.members && (
                      <td className="px-4 py-3">{p.members?.length ?? 0}</td>
                    )}
                    <td className="px-4 py-3">
                      <div className="flex gap-3">
                        <Link
                          className="text-blue-700 hover:underline"
                          to={`/projects/${p.id}/issues`}
                        >
                          Issues / Gantt
                        </Link>
                        <Link
                          className="text-blue-700 hover:underline"
                          to={`/projects/${p.id}/members`}
                        >
                          Members
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-16 text-center text-slate-500"
                  >
                    No projects match the current filters.{" "}
                    <Link
                      className="text-blue-700 hover:underline"
                      to="/projects/new"
                    >
                      Create your first project
                    </Link>
                    .
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-16 text-center text-slate-500"
                  >
                    Loading projects...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
