import "../../styles/work-management.css";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { Link, NavLink, Outlet, useParams, useMatch } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  FileText,
  ListTodo,
  Plus,
  Settings2,
  UsersRound,
  Activity,
  LayoutDashboard,
  ChartGantt,
  BookOpen,
  Flag,
} from "lucide-react";
import { projectService } from "../../services/projectService";
import { apiErrorMessage } from "../../services/api";
import { projectAdvancedApi } from "../../services/projectAdvancedApi";
import type { Project } from "../../types";

type WorkspaceContext = {
  project: Project;
  projectId: number;
  reloadProject: () => Promise<void>;
  reloadModules: () => Promise<void>;
};
const Context = createContext<WorkspaceContext | null>(null);

export function useProjectWorkspace(): WorkspaceContext {
  const context = useContext(Context);
  if (!context)
    throw new Error("Project pages must render inside ProjectWorkspaceLayout");
  return context;
}

const tabs = [
  { end: true, path: "", label: "Overview", icon: LayoutDashboard },
  { path: "activity", label: "Activity", icon: Activity },
  { path: "issues", label: "Issues", icon: ListTodo },
  { path: "time", label: "Spent Time", icon: Clock3 },
  { path: "calendar", label: "Calendar", icon: CalendarDays },
  { path: "files", label: "Notes and Files", icon: FileText },
  { path: "members", label: "Members", icon: UsersRound },
  { path: "settings", label: "Settings", icon: Settings2 },
  { path: "gantt", label: "Gantt", icon: ChartGantt },
  { path: "versions", label: "Versions", icon: Flag },
  { path: "wiki", label: "Wiki", icon: BookOpen },
];
const moduleCodes: Record<string, string> = {
  activity: "ACTIVITY",
  issues: "ISSUES",
  time: "TIME",
  calendar: "CALENDAR",
  files: "FILES",
  gantt: "GANTT",
  versions: "VERSIONS",
  wiki: "WIKI",
};

export default function ProjectWorkspaceLayout() {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  const onIssues = useMatch("/projects/:id/issues/*");
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // null means permissions have NOT been loaded. Never treat unknown as enabled.
  const [moduleEnabled, setModuleEnabled] = useState<Record<
    string,
    boolean
  > | null>(null);
  const [settingsError, setSettingsError] = useState("");
  const [canManage, setCanManage] = useState(false);

  const reloadModules = useCallback(async () => {
    try {
      const settings = await projectAdvancedApi.settings(projectId);
      setModuleEnabled(
        Object.fromEntries(
          settings.modules.map((m) => [m.module_code, Boolean(m.enabled)]),
        ),
      );
      setCanManage(settings.canManage === true);
      setSettingsError("");
    } catch (err) {
      setModuleEnabled(null);
      setCanManage(false);
      setSettingsError(apiErrorMessage(err));
      throw err;
    }
  }, [projectId]);

  const reloadProject = useCallback(async () => {
    const result = await projectService.get(projectId);
    setProject(result);
  }, [projectId]);

  useEffect(() => {
    let active = true;
    setProject(null);
    setModuleEnabled(null);
    setCanManage(false);
    setSettingsError("");
    setError("");
    setLoading(true);
    if (!Number.isSafeInteger(projectId) || projectId < 1) {
      setError("Invalid project ID");
      setLoading(false);
      return;
    }

    // A single request lifecycle prevents stale company/project permissions
    // from appearing briefly when the user switches workspaces.
    void Promise.allSettled([
      projectService.get(projectId),
      projectAdvancedApi.settings(projectId),
    ])
      .then(([projectResult, settingsResult]) => {
        if (!active) return;
        if (projectResult.status === "fulfilled") {
          setProject(projectResult.value);
        } else {
          setError(apiErrorMessage(projectResult.reason));
        }
        if (settingsResult.status === "fulfilled") {
          const s = settingsResult.value;
          setModuleEnabled(
            Object.fromEntries(
              s.modules.map((m) => [m.module_code, Boolean(m.enabled)]),
            ),
          );
          setCanManage(s.canManage === true);
        } else {
          setSettingsError(apiErrorMessage(settingsResult.reason));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  if (loading)
    return <main className="page-shell p-6">Loading project workspace…</main>;
  if (error || !project)
    return (
      <main className="page-shell space-y-4">
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
        >
          {error || "Project not found"}
        </p>
        <Link className="btn btn-secondary" to="/projects">
          <ArrowLeft size={16} /> Back to projects
        </Link>
      </main>
    );

  return (
    <Context.Provider
      value={{ project, projectId, reloadProject, reloadModules }}
    >
      <div className="page-shell ph-work ph-work-workspace space-y-4">
        <header className="ph-work-workspace-header space-y-3">
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700"
          >
            <ArrowLeft size={15} /> All projects
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-violet-600 dark:text-violet-300">
                {project.projectCode} · Project workspace
              </p>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {project.projectName}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {project.managerName
                  ? `Project lead: ${project.managerName}`
                  : "Managed by project owner"}
                {" · "}
                {String(project.status || "UNKNOWN").replaceAll("_", " ")}
                {" · "}
                {project.priority} priority
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link className="btn btn-secondary" to="members">
                <UsersRound size={16} />{" "}
                {canManage ? "Manage members" : "View members"}
              </Link>
              {moduleEnabled?.ISSUES === true && !onIssues && (
                <Link className="btn btn-primary" to="issues/new">
                  <Plus size={16} /> New issue
                </Link>
              )}
            </div>
          </div>
        </header>

        {settingsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          >
            <span>
              Project module settings could not load: {settingsError}. Module
              actions are hidden until permissions are confirmed.
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void reloadModules().catch(() => {});
              }}
            >
              Retry settings
            </button>
          </div>
        )}
        <nav aria-label="Project workspace sections" className="ph-work-nav">
          {tabs
            .filter(
              (tab) =>
                !moduleCodes[tab.path] ||
                moduleEnabled?.[moduleCodes[tab.path]] === true,
            )
            .map((tab) => (
              <NavLink
                key={tab.path}
                end={tab.end}
                to={tab.path || "."}
                className={({ isActive }) =>
                  `ph-work-nav-link ${isActive ? "is-active" : ""}`
                }
              >
                <tab.icon size={15} />
                {tab.label}
              </NavLink>
            ))}
        </nav>
        <Outlet />
      </div>
    </Context.Provider>
  );
}
