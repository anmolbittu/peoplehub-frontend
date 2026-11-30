import "../styles/work-management.css";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, FolderPlus, GitBranch, Layers3 } from "lucide-react";
import { projectService } from "../services/projectService";
import {
  projectAdvancedApi,
  type ProjectOption,
} from "../services/projectAdvancedApi";
import { apiErrorMessage } from "../services/api";
const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const TYPES = [
  "DEVELOPMENT",
  "MAINTENANCE",
  "CLIENT",
  "INTERNAL",
  "RESEARCH",
  "OPERATIONS",
  "TESTING",
  "OTHER",
];
const localDate = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const MODULES = [
  { code: "ISSUES", label: "Issue Tracking" },
  { code: "TIME", label: "Time Tracking" },
  { code: "GANTT", label: "Gantt" },
  { code: "CALENDAR", label: "Calendar" },
  { code: "VERSIONS", label: "Versions & Roadmap" },
  { code: "WIKI", label: "Wiki" },
  { code: "FILES", label: "Files" },
  { code: "ACTIVITY", label: "Activity" },
];
export default function ProjectNewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [parents, setParents] = useState<ProjectOption[]>([]);
  const [data, setData] = useState({
    projectName: "",
    projectCode: "",
    description: "",
    clientName: "",
    startDate: localDate(),
    endDate: "",
    priority: "MEDIUM",
    status: "PLANNED",
    projectType: "DEVELOPMENT",
    parentProjectId: params.get("parentProjectId") || "",
  });
  const [modules, setModules] = useState<string[]>(MODULES.map((m) => m.code));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [parentError, setParentError] = useState("");
  useEffect(() => {
    let active = true;
    projectAdvancedApi
      .parents()
      .then((p) => {
        if (active) setParents(p);
      })
      .catch((e) => {
        if (active) setParentError(apiErrorMessage(e));
      });
    return () => {
      active = false;
    };
  }, []);
  const set = (key: keyof typeof data, value: string) =>
    setData((o) => ({ ...o, [key]: value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (data.endDate && data.endDate < data.startDate) {
      setError("Expected end date cannot be before the start date.");
      return;
    }
    if (data.parentProjectId && parentError) {
      setError(
        "Cannot verify the selected parent project. Reload this page before creating a subproject.",
      );
      return;
    }
    if (
      data.parentProjectId &&
      !parents.some((p) => String(p.id) === data.parentProjectId)
    ) {
      setError(
        "Selected parent project is not available. Choose a valid parent.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const p = await projectService.create({
        ...data,
        parentProjectId: data.parentProjectId
          ? Number(data.parentProjectId)
          : null,
        projectType: data.projectType,
        modules,
        endDate: data.endDate || undefined,
      });
      navigate(`/projects/${p.id}/members`);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page-shell ph-work mx-auto max-w-5xl space-y-3">
      <Link
        to="/projects"
        className="inline-flex items-center gap-2 text-sm text-violet-700"
      >
        <ArrowLeft size={16} /> All projects
      </Link>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-violet-600">
          Work Management
        </p>
        <h1 className="text-2xl font-bold">Create a project</h1>
        <p className="text-sm text-slate-500">
          Set up a project or subproject. Your authenticated account becomes its
          owner.
        </p>
      </div>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
        >
          {error}
        </div>
      )}
      <form onSubmit={submit} className="space-y-3">
        <section className="card space-y-3 p-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FolderPlus className="text-violet-600" /> Basic Information
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-semibold">
              Project name *
              <input
                required
                maxLength={180}
                className={input}
                value={data.projectName}
                onChange={(e) => set("projectName", e.target.value)}
              />
            </label>
            <label className="text-sm font-semibold">
              Project identifier *
              <input
                required
                pattern="[A-Za-z0-9_-]+"
                maxLength={50}
                className={input}
                value={data.projectCode}
                onChange={(e) => set("projectCode", e.target.value)}
              />
            </label>
          </div>
          <label className="block text-sm font-semibold">
            Description
            <textarea
              rows={4}
              className={input}
              value={data.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </label>
          <label className="block text-sm font-semibold">
            Customer / Client (optional)
            <input
              className={input}
              value={data.clientName}
              onChange={(e) => set("clientName", e.target.value)}
            />
          </label>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <GitBranch className="text-violet-600" /> Project Classification &
            Hierarchy
          </h2>
          {parentError && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Could not load parent-project options: {parentError}. You can
              still create a main project.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-semibold">
              Project Type
              <select
                className={input}
                value={data.projectType}
                onChange={(e) => set("projectType", e.target.value)}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Parent project
              <select
                className={input}
                value={data.parentProjectId}
                onChange={(e) => set("parentProjectId", e.target.value)}
                disabled={!!parentError}
              >
                <option value="">None — main project</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_name} ({p.project_code})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Status
              <select
                className={input}
                value={data.status}
                onChange={(e) => set("status", e.target.value)}
              >
                {["PLANNED", "ACTIVE", "ON_HOLD"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Priority
              <select
                className={input}
                value={data.priority}
                onChange={(e) => set("priority", e.target.value)}
              >
                {["LOW", "MEDIUM", "HIGH", "URGENT"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Start date *
              <input
                type="date"
                required
                className={input}
                value={data.startDate}
                onChange={(e) => set("startDate", e.target.value)}
              />
            </label>
            <label className="text-sm font-semibold">
              Expected end date
              <input
                type="date"
                min={data.startDate}
                className={input}
                value={data.endDate}
                onChange={(e) => set("endDate", e.target.value)}
              />
            </label>
          </div>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Layers3 className="text-violet-600" /> Enabled Project Modules
          </h2>
          <p className="text-sm text-slate-500">
            All modules are enabled by default. Change them later in project
            settings.
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {MODULES.map((m) => (
              <label
                key={m.code}
                className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm dark:border-slate-700"
              >
                <input
                  type="checkbox"
                  checked={modules.includes(m.code)}
                  onChange={(e) =>
                    setModules((old) =>
                      e.target.checked
                        ? [...old, m.code]
                        : old.filter((x) => x !== m.code),
                    )
                  }
                />
                {m.label}
              </label>
            ))}
          </div>
        </section>
        <div className="flex flex-wrap justify-between gap-3">
          <p className="text-sm text-slate-500">
            Next: select company employees and assign multiple project roles.
          </p>
          <button
            disabled={
              busy ||
              !data.projectName.trim() ||
              !data.projectCode.trim() ||
              !!(data.endDate && data.endDate < data.startDate)
            }
            className="btn btn-primary"
          >
            {busy ? "Creating…" : "Create & Add Members"}
          </button>
        </div>
      </form>
    </main>
  );
}
