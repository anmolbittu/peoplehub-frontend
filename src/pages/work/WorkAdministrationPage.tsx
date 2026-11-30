import "../../styles/work-management.css";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import WorkflowSettingsPanel from "./WorkflowSettingsPanel";
import {
  workManagementApi as api,
  type WorkOption,
} from "../../services/workManagementApi";
import { projectService } from "../../services/projectService";
import type { Project } from "../../types";
import { PanelError, message } from "./workUi";
const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2";
export default function WorkAdministrationPage() {
  const [section, setSection] = useState<"workflow" | "masters">("workflow");
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState(0);
  const [trackers, setTrackers] = useState<WorkOption[]>([]);
  const [statuses, setStatuses] = useState<WorkOption[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [trackerCode, setTrackerCode] = useState("");
  const [trackerLabel, setTrackerLabel] = useState("");
  const [statusCode, setStatusCode] = useState("");
  const [statusLabel, setStatusLabel] = useState("");
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    projectService
      .list()
      .then((p) => {
        setProjects(p);
        setProjectId(p[0]?.id || 0);
      })
      .catch((e) => setError(message(e)));
  }, []);
  async function reload() {
    try {
      if (projectId) {
        const [t, s] = await Promise.all([
          api.trackers(projectId),
          api.statuses(projectId),
        ]);
        setTrackers(t);
        setStatuses(s);
      }
      setError("");
    } catch (e) {
      setError(message(e));
    }
  }
  useEffect(() => {
    void reload();
  }, [projectId]);
  async function apply(fn: () => Promise<unknown>) {
    setError("");
    setNotice("");
    try {
      await fn();
      await reload();
      setNotice("Changes saved.");
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <div className="page-shell ph-work ph-work-admin space-y-3">
      <div>
        <p className="text-sm text-slate-500">Work Management</p>
        <h1 className="text-2xl font-bold">Workflow</h1>
        <p className="text-sm text-slate-500">
          Manage company trackers, issue statuses and role-based transitions.
        </p>
      </div>
      {error && <PanelError text={error} />}{" "}
      {notice && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}
      <div className="ph-work-switch" aria-label="Workflow administration">
        <button
          type="button"
          aria-pressed={section === "workflow"}
          onClick={() => setSection("workflow")}
        >
          Workflow rules
        </button>
        <button
          type="button"
          aria-pressed={section === "masters"}
          onClick={() => setSection("masters")}
        >
          Trackers & statuses
        </button>
      </div>
      <div hidden={section !== "masters"} className="space-y-3">
        <div className="card space-y-3 p-4">
          <label className="block max-w-xl text-sm font-semibold">
            Select a project to load company configuration
            <select
              className={input}
              value={projectId}
              onChange={(e) => setProjectId(Number(e.target.value))}
            >
              <option value={0}>Select a project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-slate-500">
            Tracker and status definitions are company-wide. Workflow changes
            require company Admin permissions.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card space-y-3 p-5">
            <h2 className="font-bold">Trackers</h2>
            <p className="text-sm text-slate-500">
              {trackers.map((t) => t.label).join(" · ") ||
                "No trackers configured"}
            </p>
            <form
              className="space-y-2"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void apply(async () => {
                  await api.addTracker(trackerCode.toUpperCase(), trackerLabel);
                  setTrackerCode("");
                  setTrackerLabel("");
                });
              }}
            >
              <input
                className={input}
                required
                placeholder="Code e.g. SECURITY"
                value={trackerCode}
                onChange={(e) => setTrackerCode(e.target.value)}
              />
              <input
                className={input}
                required
                placeholder="Display name"
                value={trackerLabel}
                onChange={(e) => setTrackerLabel(e.target.value)}
              />
              <button className="btn btn-primary">Add tracker</button>
            </form>
          </section>
          <section className="card space-y-3 p-5">
            <h2 className="font-bold">Issue statuses</h2>
            <p className="text-sm text-slate-500">
              {statuses.map((s) => s.label).join(" · ") ||
                "No statuses configured"}
            </p>
            <form
              className="space-y-2"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void apply(async () => {
                  await api.addStatus(
                    statusCode.toUpperCase(),
                    statusLabel,
                    closed,
                  );
                  setStatusCode("");
                  setStatusLabel("");
                });
              }}
            >
              <input
                className={input}
                required
                placeholder="Code e.g. BLOCKED"
                value={statusCode}
                onChange={(e) => setStatusCode(e.target.value)}
              />
              <input
                className={input}
                required
                placeholder="Display name"
                value={statusLabel}
                onChange={(e) => setStatusLabel(e.target.value)}
              />
              <label className="flex gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={closed}
                  onChange={(e) => setClosed(e.target.checked)}
                />{" "}
                Closed status
              </label>
              <button className="btn btn-primary">Add status</button>
            </form>
          </section>
        </div>
      </div>
      <div hidden={section !== "workflow"}>
        <WorkflowSettingsPanel />
      </div>
    </div>
  );
}
