import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  LoaderCircle,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { useSelectedCompany } from "../context/SelectedCompany";
import {
  reportAccessService,
  type ReportAccess,
} from "../services/reportAccessService";
import {
  deleteReportTemplate,
  downloadReport,
  getReportFields,
  getReportTypes,
  listReportHistory,
  listReportTemplates,
  previewReport,
  reportNames,
  saveReportTemplate,
  type ReportField,
  type ReportFormat,
  type ReportHistoryItem,
  type ReportPreview,
  type ReportTemplate,
  type ReportType,
  type ReportParams,
} from "../services/reportService";

const dateString = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
const today = dateString(new Date());
const thirtyDaysAgo = dateString(new Date(Date.now() - 30 * 86400000));
const workTypes = new Set<ReportType>(["PROJECTS", "ISSUES", "WORK_TIME"]);
const groups: { name: string; codes: ReportType[] }[] = [
  {
    name: "People & Attendance",
    codes: ["EMPLOYEES", "ATTENDANCE", "LEAVE", "SHIFTS"],
  },
  {
    name: "Employee detailed records",
    codes: [
      "EMPLOYEE_PERSONAL",
      "EMPLOYEE_ADDRESS",
      "EMPLOYEE_BANK",
      "EMPLOYEE_STATUTORY",
      "EMPLOYEE_PROJECT",
      "EMPLOYEE_SALARY",
      "EMPLOYEE_INSURANCE",
      "EMPLOYEE_DOCUMENT",
      "EMPLOYEE_EMERGENCY",
    ],
  },
  { name: "Holidays", codes: ["HOLIDAYS", "OPTIONAL_HOLIDAYS"] },
  { name: "Payroll & Finance", codes: ["PAYROLL", "LOANS", "REIMBURSEMENTS"] },
  { name: "Performance & Assets", codes: ["PERFORMANCE", "ASSETS"] },
  { name: "Project & Work", codes: ["PROJECTS", "ISSUES", "WORK_TIME"] },
];
const inputStyle =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100";
const buttonStyle =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";
const readError = (error: unknown, fallback: string) =>
  error ? apiErrorMessage(error) : fallback;
function pretty(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function ReportsCenterPage() {
  const selectedCompany = useSelectedCompany();
  const { user, accountScope } = useAuth();
  const canManage =
    user?.role === "ADMIN" ||
    !!(accountScope?.platformAdmin && selectedCompany);
  const [types, setTypes] = useState<ReportType[]>([]);
  const [grants, setGrants] = useState<ReportAccess[]>([]);
  const [type, setType] = useState<ReportType | "">("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState(thirtyDaysAgo);
  const [to, setTo] = useState(today);
  const [project, setProject] = useState("");
  const [format, setFormat] = useState<ReportFormat>("XLSX");
  const [fields, setFields] = useState<ReportField[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [preview, setPreview] = useState<ReportPreview | null>(null);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [history, setHistory] = useState<ReportHistoryItem[]>([]);
  const [templateName, setTemplateName] = useState("");
  const [busy, setBusy] = useState<
    "loading" | "preview" | "download" | "save" | "delete" | ""
  >("loading");
  const pendingTemplate = useRef<ReportTemplate | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // A platform owner can change selected company without reloading the browser.
  useEffect(() => {
    let live = true;
    setBusy("loading");
    setError("");
    setTypes([]);
    setGrants([]);
    setType("");
    setPreview(null);
    setTemplates([]);
    setHistory([]);
    Promise.all([
      getReportTypes(),
      reportAccessService.mine(),
      listReportTemplates(),
      listReportHistory(),
    ])
      .then(([available, permissions, saved, past]) => {
        if (!live) return;
        setTypes(available);
        setGrants(permissions);
        setTemplates(saved);
        setHistory(past);
        setType(available[0] ?? "");
      })
      .catch((e: unknown) => {
        if (live)
          setError(
            readError(
              e,
              "Could not load Reports Center. Select a valid company and verify access.",
            ),
          );
      })
      .finally(() => {
        if (live) setBusy("");
      });
    return () => {
      live = false;
    };
  }, [selectedCompany?.slug]);

  useEffect(() => {
    if (!type) {
      setFields([]);
      setColumns([]);
      return;
    }
    let live = true;
    setFields([]);
    setColumns([]);
    setPreview(null);
    getReportFields(type)
      .then((items) => {
        if (live) {
          setFields(items);
          const pending = pendingTemplate.current;
          if (pending?.type === type) {
            const chosen = pending.columns
              .split(",")
              .filter((key) => items.some((f) => f.key === key));
            setColumns(chosen.length ? chosen : items.map((item) => item.key));
            pendingTemplate.current = null;
          } else setColumns(items.map((item) => item.key));
        }
      })
      .catch(() => {
        if (live) setError("Could not load fields for the selected report.");
      });
    return () => {
      live = false;
    };
  }, [type, selectedCompany?.slug]);

  const canDownload =
    !!type && grants.some((g) => g.report === type && g.export);
  const validDate =
    !!from &&
    !!to &&
    from <= to &&
    Date.parse(to) - Date.parse(from) <= 366 * 86400000;
  const validProject =
    !project ||
    (/^[1-9][0-9]*$/.test(project) && Number.isSafeInteger(Number(project)));
  const ready =
    !!type &&
    validDate &&
    validProject &&
    columns.length > 0 &&
    !!fields.length;
  const params = (): ReportParams => ({
    type: type as ReportType,
    format,
    from,
    to,
    ...(project && workTypes.has(type as ReportType)
      ? { projectId: Number(project) }
      : {}),
    columns: columns.join(","),
  });
  const shownGroups = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          codes: g.codes.filter(
            (code) =>
              types.includes(code) &&
              reportNames[code]
                .toLowerCase()
                .includes(search.toLowerCase().trim()),
          ),
        }))
        .filter((g) => g.codes.length > 0),
    [types, search],
  );
  const currentName = type ? reportNames[type] : "Select a report";

  const runPreview = async () => {
    if (!ready) return;
    setBusy("preview");
    setError("");
    setSuccess("");
    setPreview(null);
    try {
      setPreview(await previewReport(params()));
    } catch (e) {
      setError(readError(e, "Report preview failed."));
    } finally {
      setBusy("");
    }
  };
  const runExport = async () => {
    if (!ready || !canDownload) return;
    setBusy("download");
    setError("");
    setSuccess("");
    try {
      await downloadReport(params());
      setSuccess(`${currentName} downloaded in ${format} format.`);
      setHistory(await listReportHistory());
    } catch (e) {
      setError(readError(e, "Download failed."));
    } finally {
      setBusy("");
    }
  };
  const saveTemplate = async () => {
    if (!ready || !templateName.trim()) return;
    setBusy("save");
    setError("");
    setSuccess("");
    try {
      await saveReportTemplate({
        name: templateName.trim(),
        type: type as ReportType,
        format,
        from,
        to,
        projectId: project ? Number(project) : null,
        columns: columns.join(","),
      });
      setTemplates(await listReportTemplates());
      setTemplateName("");
      setSuccess("Report template saved to your company workspace.");
    } catch (e) {
      setError(readError(e, "Could not save the template."));
    } finally {
      setBusy("");
    }
  };
  const applyTemplate = async (template: ReportTemplate) => {
    if (!types.includes(template.type)) return;
    pendingTemplate.current = template;
    setType(template.type);
    setFrom(template.from || thirtyDaysAgo);
    setTo(template.to || today);
    setFormat(template.format);
    setProject(template.projectId ? String(template.projectId) : "");
    setPreview(null);
    // If same report type is selected, the usual type-change effect will not run.
    if (template.type === type) {
      const selectedKeys = template.columns
        .split(",")
        .filter((key) => fields.some((f) => f.key === key));
      setColumns(selectedKeys.length ? selectedKeys : fields.map((f) => f.key));
      pendingTemplate.current = null;
    }
  };
  const removeTemplate = async (id: number) => {
    setBusy("delete");
    setError("");
    try {
      await deleteReportTemplate(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch (e) {
      setError(readError(e, "Could not delete report template."));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 pb-12 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-600">
            PeopleHub · Reporting
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Reports Center
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Preview, filter, export and save company-scoped HRMS reports.
          </p>
        </div>
        {canManage && (
          <Link
            to="/settings/report-permissions"
            className={`${buttonStyle} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
          >
            <ShieldCheck size={17} /> Manage permissions
          </Link>
        )}
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Available reports",
            value: types.length,
            Icon: FileSpreadsheet,
          },
          { label: "My saved templates", value: templates.length, Icon: Save },
          { label: "My recent exports", value: history.length, Icon: History },
        ].map(({ label, value, Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">{label}</span>
              <Icon size={19} className="text-violet-500" />
            </div>
            <strong className="mt-2 block text-2xl font-bold text-slate-900">
              {value}
            </strong>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="relative block">
            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-3 text-slate-400"
            />
            <input
              aria-label="Search reports"
              className={`${inputStyle} pl-10`}
              placeholder="Search reports"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {shownGroups.map((group) => (
            <section key={group.name}>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                {group.name}
              </h2>
              <div className="space-y-1">
                {group.codes.map((code) => (
                  <button
                    type="button"
                    key={code}
                    onClick={() => {
                      setType(code);
                      setProject("");
                      setError("");
                    }}
                    className={`w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${type === code ? "bg-violet-100 text-violet-800" : "text-slate-600 hover:bg-slate-50"}`}
                  >
                    {reportNames[code]}
                  </button>
                ))}
              </div>
            </section>
          ))}
          {!busy && types.length === 0 && (
            <p className="text-sm text-slate-500">
              No report types are authorized for this company. Ask your Admin
              for access.
            </p>
          )}
        </aside>

        <main className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {currentName}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Choose your reporting period and columns.
                </p>
              </div>
              {type && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${canDownload ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                >
                  {canDownload ? "View & export" : "View only"}
                </span>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <label className="text-sm font-semibold text-slate-700">
                From date
                <input
                  type="date"
                  className={`mt-1.5 ${inputStyle}`}
                  value={from}
                  max={to}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setPreview(null);
                  }}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                To date
                <input
                  type="date"
                  className={`mt-1.5 ${inputStyle}`}
                  value={to}
                  min={from}
                  onChange={(e) => {
                    setTo(e.target.value);
                    setPreview(null);
                  }}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Export format
                <select
                  className={`mt-1.5 ${inputStyle}`}
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ReportFormat)}
                >
                  <option value="XLSX">Excel (.xlsx)</option>
                  <option value="PDF">PDF (.pdf)</option>
                  <option value="CSV">CSV (.csv)</option>
                </select>
              </label>
              {type && workTypes.has(type) && (
                <label className="text-sm font-semibold text-slate-700">
                  Project ID (optional)
                  <input
                    className={`mt-1.5 ${inputStyle}`}
                    inputMode="numeric"
                    placeholder="All permitted projects"
                    value={project}
                    onChange={(e) => {
                      setProject(e.target.value);
                      setPreview(null);
                    }}
                  />
                </label>
              )}
            </div>
            {!validDate && (
              <p className="mt-2 text-sm text-rose-600">
                Select a valid date range of up to 366 days.
              </p>
            )}
            {type &&
              ["EMPLOYEES", "PROJECTS", "SHIFTS", "ASSETS"].includes(type) && (
                <p className="mt-2 text-xs text-slate-500">
                  This is a master-data report; date filters do not limit these
                  records.
                </p>
              )}
            {!validProject && (
              <p className="mt-2 text-sm text-rose-600">
                Enter a positive project ID.
              </p>
            )}
            {type && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-slate-800">
                    Columns ({columns.length}/{fields.length})
                  </h3>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="text-xs font-semibold text-violet-700"
                      onClick={() => setColumns(fields.map((f) => f.key))}
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      className="text-xs font-semibold text-slate-500"
                      onClick={() => setColumns([])}
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {fields.map((field) => (
                    <label
                      key={field.key}
                      className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-violet-600"
                        checked={columns.includes(field.key)}
                        onChange={(e) => {
                          setColumns((old) =>
                            e.target.checked
                              ? [...old, field.key]
                              : old.filter((x) => x !== field.key),
                          );
                          setPreview(null);
                        }}
                      />{" "}
                      {field.label}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!ready || busy !== ""}
                onClick={() => void runPreview()}
                className={`${buttonStyle} border border-violet-300 bg-white text-violet-700 hover:bg-violet-50`}
              >
                {busy === "preview" ? (
                  <LoaderCircle className="animate-spin" size={17} />
                ) : (
                  <Search size={17} />
                )}{" "}
                Preview
              </button>
              <button
                type="button"
                disabled={!ready || !canDownload || busy !== ""}
                onClick={() => void runExport()}
                className={`${buttonStyle} bg-violet-700 text-white hover:bg-violet-800`}
              >
                {busy === "download" ? (
                  <LoaderCircle className="animate-spin" size={17} />
                ) : (
                  <Download size={17} />
                )}{" "}
                Download {format}
              </button>
            </div>
            {type && !canDownload && (
              <p className="mt-3 text-sm text-amber-700">
                This report is view-only for your account. Ask your company
                Admin to grant export permission.
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Exports contain up to 2,000 records. Previews display up to 50
              records. Only authorized company data is returned.
            </p>
          </section>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              <XCircle size={17} />
              {error}
            </div>
          )}
          {success && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
            >
              <CheckCircle2 size={17} />
              {success}
            </div>
          )}
          {busy === "loading" && (
            <p className="text-sm text-slate-500">
              Loading report permissions and templates…
            </p>
          )}

          {preview && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6">
                <div>
                  <h2 className="font-bold text-slate-900">Report preview</h2>
                  <p className="text-xs text-slate-500">
                    {preview.company ? `${preview.company} · ` : ""}
                    {preview.displayedRows} rows displayed{" "}
                    {preview.moreRows ? "(more records available)" : ""}
                  </p>
                </div>
                <CalendarDays size={19} className="text-slate-400" />
              </div>
              {preview.dateRangeNote && (
                <p className="px-6 py-3 text-xs text-slate-500">
                  {preview.dateRangeNote}
                </p>
              )}
              <div className="overflow-x-auto">
                <table className="min-w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50">
                      {preview.fields.map((f) => (
                        <th
                          key={f.key}
                          className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700"
                        >
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.rows.map((row, index) => (
                      <tr key={index} className="hover:bg-slate-50">
                        {preview.fields.map((f) => (
                          <td
                            key={f.key}
                            className="min-w-[140px] max-w-[360px] whitespace-normal break-words px-4 py-3 text-slate-600"
                          >
                            {pretty(row[f.key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {preview.rows.length === 0 && (
                      <tr>
                        <td
                          colSpan={Math.max(1, preview.fields.length)}
                          className="p-8 text-center text-slate-500"
                        >
                          No records match your selected filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-bold text-slate-900">
              Saved report templates
            </h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">
              Save your filters and column selection. Templates belong to your
              current company account.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                aria-label="Template name"
                className={`${inputStyle} min-w-48 flex-1`}
                maxLength={90}
                placeholder="e.g. Monthly attendance"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
              />
              <button
                className={`${buttonStyle} bg-slate-900 text-white`}
                disabled={!ready || !templateName.trim() || busy !== ""}
                onClick={() => void saveTemplate()}
              >
                <Save size={16} /> Save template
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {templates.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-semibold text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {reportNames[item.type]} · {item.format} ·{" "}
                      {item.from || "Custom"} to {item.to || "Current"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      className={`${buttonStyle} border border-slate-200 py-1.5 text-slate-700`}
                      disabled={busy !== ""}
                      onClick={() => void applyTemplate(item)}
                    >
                      Apply
                    </button>
                    <button
                      title="Delete saved report"
                      aria-label={`Delete ${item.name}`}
                      className={`${buttonStyle} border border-rose-200 py-1.5 text-rose-700`}
                      disabled={busy !== ""}
                      onClick={() => void removeTemplate(item.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
              {templates.length === 0 && (
                <p className="text-sm text-slate-500">
                  No saved templates yet.
                </p>
              )}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <History size={20} className="text-violet-600" />
              <h2 className="text-lg font-bold text-slate-900">
                My download history
              </h2>
            </div>
            <p className="mb-3 mt-1 text-sm text-slate-500">
              Latest 50 successful exports. Files are not stored on the server.
            </p>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b bg-slate-50">
                  <tr>
                    <th className="px-3 py-2">Report</th>
                    <th className="px-3 py-2">Format</th>
                    <th className="px-3 py-2">Records</th>
                    <th className="px-3 py-2">Generated</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-3 font-medium">
                        {reportNames[item.type] ?? item.type}
                      </td>
                      <td className="px-3 py-3">{item.format}</td>
                      <td className="px-3 py-3">{item.rowCount}</td>
                      <td className="px-3 py-3">
                        {item.generatedAt.replace("T", " ").slice(0, 16)}
                      </td>
                    </tr>
                  ))}
                  {!history.length && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-5 text-center text-slate-500"
                      >
                        No exports yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
