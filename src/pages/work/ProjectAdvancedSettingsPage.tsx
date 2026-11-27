import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Link } from "react-router-dom";
import { GitBranch, Layers3, SlidersHorizontal } from "lucide-react";
import {
  projectAdvancedApi as advanced,
  type ProjectOption,
  type ProjectSettings,
} from "../../services/projectAdvancedApi";
import { apiErrorMessage } from "../../services/api";
import { useProjectWorkspace } from "./ProjectWorkspaceLayout";
import { ProjectSettingsPage } from "./ProjectScreens";
const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const names: Record<string, string> = {
  ISSUES: "Issue Tracking",
  TIME: "Time Tracking",
  CALENDAR: "Calendar",
  FILES: "Files",
  ACTIVITY: "Activity",
};
export default function ProjectAdvancedSettingsPage() {
  const { projectId, reloadProject, reloadModules } = useProjectWorkspace();
  const { user, accountScope } = useAuth();
  const canConfigureCompanyWorkflow =
    user?.role === "ADMIN" || accountScope?.platformAdmin === true;
  const [settings, setSettings] = useState<ProjectSettings | null>(null),
    [parents, setParents] = useState<ProjectOption[]>([]);
  const [type, setType] = useState("DEVELOPMENT"),
    [parent, setParent] = useState(""),
    [status, setStatus] = useState("PLANNED");
  const [modules, setModules] = useState<Record<string, boolean>>({});
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true),
    [parentError, setParentError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setSettings(null);
    setParents([]);
    setError("");
    setParentError("");
    setNotice("");
    // Parent directory access is separate from reading a project's own settings.
    // Failure of the optional parent list should not leave this page loading forever.
    void Promise.allSettled([advanced.settings(projectId), advanced.parents()])
      .then(([settingsResult, parentsResult]) => {
        if (!active) return;
        if (settingsResult.status === "fulfilled") {
          const s = settingsResult.value;
          setSettings(s);
          setType(s.project.project_type || "DEVELOPMENT");
          setStatus(s.project.status || "PLANNED");
          setParent(
            s.project.parent_project_id
              ? String(s.project.parent_project_id)
              : "",
          );
          setModules(
            Object.fromEntries(
              s.modules.map((m) => [m.module_code, Boolean(m.enabled)]),
            ),
          );
        } else setError(apiErrorMessage(settingsResult.reason));
        if (parentsResult.status === "fulfilled")
          setParents(parentsResult.value);
        else setParentError(apiErrorMessage(parentsResult.reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);
  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const s = await advanced.saveSettings(projectId, {
        projectType: type,
        parentProjectId: parent ? Number(parent) : null,
        status,
        modules,
      });
      setSettings(s);
      await reloadProject();
      await reloadModules();
      setNotice("Project classification, hierarchy and modules saved.");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold">Project Configuration</h2>
        <p className="text-sm text-slate-500">
          Project type, parent/subprojects and enabled modules.
        </p>
      </div>
      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-lg bg-green-50 p-3 text-sm text-green-700"
        >
          {notice}
        </div>
      )}
      {!settings ? (
        loading ? (
          <p className="text-sm text-slate-500">
            Loading project configuration…
          </p>
        ) : (
          <p
            role="alert"
            className="rounded-lg border p-4 text-sm text-slate-600"
          >
            Project settings are unavailable. Check the backend response and
            reload the page.
          </p>
        )
      ) : (
        <>
          <section className="card space-y-4 p-5">
            <h3 className="flex items-center gap-2 font-bold">
              <GitBranch size={18} /> Hierarchy & Classification
            </h3>
            {parentError && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Parent-project options are unavailable: {parentError}. Existing
                parent selection is preserved.
              </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-semibold">
                Project Type
                <select
                  disabled={!settings.canManage}
                  className={input}
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  {settings.types.map((x) => (
                    <option key={x} value={x}>
                      {x.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold">
                Parent Project
                <select
                  disabled={!settings.canManage || !!parentError}
                  className={input}
                  value={parent}
                  onChange={(e) => setParent(e.target.value)}
                >
                  <option value="">None — main project</option>
                  {parents
                    .filter((p) => p.id !== projectId)
                    .map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.project_name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-sm font-semibold">
                Project Status
                <select
                  disabled={!settings.canManage}
                  className={input}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {[
                    "PLANNED",
                    "ACTIVE",
                    "ON_HOLD",
                    "COMPLETED",
                    "CANCELLED",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Subprojects ({settings.subprojects.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {settings.subprojects.length ? (
                  settings.subprojects.map((p) => (
                    <Link
                      className="rounded-lg border px-3 py-2 text-sm text-violet-700"
                      to={`/projects/${p.id}`}
                      key={p.id}
                    >
                      {p.project_name} · {p.status}
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No subprojects yet.</p>
                )}
              </div>
              <Link
                className="mt-3 inline-flex text-sm font-semibold text-violet-700"
                to={`/projects/new?parentProjectId=${projectId}`}
              >
                + Create subproject
              </Link>
            </div>
          </section>
          <section className="card space-y-4 p-5">
            <h3 className="flex items-center gap-2 font-bold">
              <Layers3 size={18} /> Project Modules
            </h3>
            <p className="text-sm text-slate-500">
              Configure the remaining project workspace features. Removed Gantt,
              Versions, and Wiki controls are hidden; historical data is
              preserved.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(names).map(([code, label]) => (
                <label
                  className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700"
                  key={code}
                >
                  <input
                    type="checkbox"
                    disabled={!settings.canManage}
                    checked={modules[code] ?? true}
                    onChange={(e) =>
                      setModules((m) => ({ ...m, [code]: e.target.checked }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          </section>
          {settings.canManage ? (
            <button
              className="btn btn-primary"
              type="button"
              onClick={save}
              disabled={saving}
            >
              <SlidersHorizontal size={16} />{" "}
              {saving ? "Saving…" : "Save Configuration"}
            </button>
          ) : (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              Only an authorized Project Manager, Project Owner or company Admin
              can edit these settings.
            </p>
          )}
          {canConfigureCompanyWorkflow && (
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <h3 className="font-bold">Issue Trackers, Statuses & Workflow</h3>
              <p className="mt-1 text-sm text-slate-500">
                Company-wide configuration: Bug / Feature / Task, status
                definitions, and project-role transitions.
              </p>
              <Link className="btn btn-secondary mt-3" to="/work/admin">
                Manage issue configuration
              </Link>
            </div>
          )}
          <div className="border-t border-slate-200 pt-5 dark:border-slate-700">
            <h3 className="mb-4 text-lg font-bold">General Project Details</h3>
            {settings.canManage ? (
              <ProjectSettingsPage />
            ) : (
              <p className="text-sm text-slate-500">
                General settings are read-only. Ask a project manager or company
                Admin to make changes.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
