import {
  AlertTriangle,
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  Mail,
  UploadCloud,
  UserRoundCheck,
  UsersRound,
  XCircle,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  employeeImportService,
  type EmployeeImportPreview,
  type EmployeeImportResult,
} from "../services/employeeImportService";

const apiError = (error: unknown) => {
  const value = error as {
    response?: { data?: { message?: string; error?: string } | string };
    message?: string;
  };

  const data = value?.response?.data;
  if (typeof data === "string") return data;
  return (
    data?.message || data?.error || value?.message || "Something went wrong."
  );
};

const SummaryCard = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
      {label}
    </p>
    <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
      {value}
    </p>
  </div>
);

const MailStatus = ({ value }: { value?: string | null }) => {
  const status = value || "—";
  const sent = status === "SENT" || status === "SAME_AS_OFFICIAL";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black ${
        sent
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
      }`}
    >
      {sent ? <Check size={12} /> : <AlertTriangle size={12} />}
      {status}
    </span>
  );
};

export default function EmployeeImportPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<EmployeeImportPreview | null>(null);
  const [result, setResult] = useState<EmployeeImportResult | null>(null);
  const [skipInvalidRows, setSkipInvalidRows] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const canImport = useMemo(
    () => Boolean(file && preview && preview.validRows > 0 && !importing),
    [file, preview, importing],
  );

  const importedRows = useMemo(
    () => result?.rows.filter((row) => row.status === "IMPORTED") ?? [],
    [result],
  );

  const chooseFile = (selected: File | null) => {
    setFile(selected);
    setPreview(null);
    setResult(null);
    setCopied(false);
    setError("");
  };

  const downloadTemplate = async () => {
    setDownloading(true);
    setError("");
    try {
      await employeeImportService.downloadTemplate();
    } catch (exception) {
      setError(apiError(exception));
    } finally {
      setDownloading(false);
    }
  };

  const runPreview = async () => {
    if (!file) return;

    setLoadingPreview(true);
    setError("");
    setResult(null);

    try {
      setPreview(await employeeImportService.preview(file));
    } catch (exception) {
      setPreview(null);
      setError(apiError(exception));
    } finally {
      setLoadingPreview(false);
    }
  };

  const executeImport = async () => {
    if (!file || !preview) return;

    setImporting(true);
    setError("");
    setCopied(false);

    try {
      const response = await employeeImportService.execute(
        file,
        skipInvalidRows,
      );
      setResult(response);
    } catch (exception) {
      setError(apiError(exception));
    } finally {
      setImporting(false);
    }
  };

  const copyAllCredentials = async () => {
    if (!importedRows.length) return;

    const text = importedRows
      .map((row) =>
        [
          `Employee: ${row.fullName}`,
          `Employee Code: ${row.employeeCode ?? ""}`,
          `Login ID: ${row.loginId ?? row.officialEmail}`,
          `Temporary Password: ${row.temporaryPassword ?? ""}`,
        ].join("\n"),
      )
      .join("\n\n");

    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-600">
            System · HR/Admin
          </p>
          <h1 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">
            Employee Excel Import
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
            Upload one Excel file with one Employees sheet. Employee code and
            contract code are generated by PeopleHub. Missing departments, designations and optional job roles are created during import when authorized. Shifts and salary components must already exist.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary shrink-0"
          onClick={() => void downloadTemplate()}
          disabled={downloading}
        >
          {downloading ? (
            <Loader2 className="animate-spin" size={17} />
          ) : (
            <Download size={17} />
          )}
          {downloading ? "Preparing…" : "Download sample Excel"}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <InfoCard
          icon={<Building2 size={19} />}
          title="Department"
          text="Use a department name or existing code. Missing names are created when authorized."
        />
        <InfoCard
          icon={<BriefcaseBusiness size={19} />}
          title="Designation"
          text="Use a designation name or existing code within the primary department. Optional Job Role is created under that designation when authorized."
        />
        <InfoCard
          icon={<UserRoundCheck size={19} />}
          title="Reporting Manager"
          text="Use the manager's official email. The manager must have an active MANAGER account."
        />
        <InfoCard
          icon={<UsersRound size={19} />}
          title="Credentials"
          text="After import, Employee Code, Login ID and temporary password are shown once and emailed to official and personal email."
        />
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <label className="mb-2 block text-sm font-black text-slate-800 dark:text-slate-200">
              Employee Excel (.xlsx)
            </label>

            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
            />

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex min-h-28 w-full items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 text-left transition hover:border-violet-400 hover:bg-violet-50/50 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-violet-500"
            >
              <div className="rounded-2xl bg-violet-100 p-3 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                <FileSpreadsheet size={24} />
              </div>
              <div>
                <p className="font-black text-slate-900 dark:text-white">
                  {file ? file.name : "Choose employee Excel"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  One Employees sheet · one employee per row · max 10 MB
                </p>
              </div>
            </button>
          </div>

          <button
            type="button"
            className="btn-primary min-w-36"
            disabled={!file || loadingPreview}
            onClick={() => void runPreview()}
          >
            {loadingPreview ? (
              <Loader2 className="animate-spin" size={17} />
            ) : (
              <UploadCloud size={17} />
            )}
            {loadingPreview ? "Checking…" : "Preview"}
          </button>
        </div>

        {error && (
          <div className="mt-5 flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-200">
            <XCircle className="mt-0.5 shrink-0" size={18} />
            <span>{error}</span>
          </div>
        )}
      </section>

      {preview && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-8">
            <SummaryCard label="Rows" value={preview.totalRows} />
            <SummaryCard label="Valid" value={preview.validRows} />
            <SummaryCard label="Invalid" value={preview.invalidRows} />
            <SummaryCard label="Managers" value={preview.managerRows} />
            <SummaryCard label="HR" value={preview.hrRows} />
            <SummaryCard label="Employees" value={preview.employeeRows} />
            <SummaryCard label="Admins" value={preview.adminRows} />
            <SummaryCard
              label="Sheet"
              value={preview.sheetName === "Employees" ? 1 : 0}
            />
          </div>

          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-black text-slate-900 dark:text-white">
                  Import preview
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Fix invalid rows in Excel before importing. Valid rows can be
                  imported while invalid rows are skipped.
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={skipInvalidRows}
                  onChange={(event) => setSkipInvalidRows(event.target.checked)}
                />
                Skip invalid rows
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-4 py-3">Row</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Designation</th>
                    <th className="px-4 py-3">Reporting manager</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Validation</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {preview.rows.map((row) => (
                    <tr key={row.rowNumber} className="align-top">
                      <td className="px-4 py-3 font-bold">{row.rowNumber}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {row.fullName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.officialEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3">{row.role}</td>
                      <td className="px-4 py-3">{row.department}</td>
                      <td className="px-4 py-3">{row.designation}</td>
                      <td className="px-4 py-3 text-xs">
                        {row.reportingManagerEmail || "—"}
                      </td>
                      <td className="px-4 py-3">
                        {row.valid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                            <CheckCircle2 size={13} /> VALID
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-black text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                            <XCircle size={13} /> INVALID
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {row.errors.map((message) => (
                          <p
                            key={`e-${message}`}
                            className="mb-1 text-rose-600"
                          >
                            • {message}
                          </p>
                        ))}
                        {row.warnings.map((message) => (
                          <p
                            key={`w-${message}`}
                            className="mb-1 text-amber-600"
                          >
                            • {message}
                          </p>
                        ))}
                        {!row.errors.length && !row.warnings.length && (
                          <span className="text-slate-400">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-200 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <AlertTriangle size={16} />
                Credentials are generated only after successful import.
              </div>

              <button
                type="button"
                className="btn-primary"
                disabled={!canImport}
                onClick={() => void executeImport()}
              >
                {importing ? (
                  <Loader2 className="animate-spin" size={17} />
                ) : (
                  <UploadCloud size={17} />
                )}
                {importing
                  ? "Importing…"
                  : `Import ${preview.validRows} valid employee${preview.validRows === 1 ? "" : "s"}`}
              </button>
            </div>
          </section>
        </>
      )}

      {result && (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-black text-slate-900 dark:text-white">
                Import completed
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Imported {result.importedRows} of {result.totalRows}.
                Failed/skipped: {result.failedRows}.
              </p>
              <p className="mt-1 text-xs font-semibold text-amber-600">
                Temporary passwords are shown on this result screen. Copy them
                now; the database stores only the password hash.
              </p>
            </div>

            {importedRows.length > 0 && (
              <button
                type="button"
                className="btn-secondary shrink-0"
                onClick={() => void copyAllCredentials()}
              >
                {copied ? <Check size={17} /> : <Copy size={17} />}
                {copied ? "Copied" : "Copy all credentials"}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1450px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Employee Code</th>
                  <th className="px-4 py-3">Login ID</th>
                  <th className="px-4 py-3">Temporary Password</th>
                  <th className="px-4 py-3">Official Mail</th>
                  <th className="px-4 py-3">Personal Mail</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Message</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.rows.map((row) => (
                  <tr
                    key={`${row.rowNumber}-${row.officialEmail}`}
                    className="align-top"
                  >
                    <td className="px-4 py-3 font-bold">{row.rowNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {row.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.personalEmail || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {row.employeeCode || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {row.loginId || row.officialEmail || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {row.temporaryPassword ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">
                            {row.temporaryPassword}
                          </span>
                          <button
                            type="button"
                            title="Copy password"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            onClick={() =>
                              void navigator.clipboard.writeText(
                                row.temporaryPassword || "",
                              )
                            }
                          >
                            <Copy size={14} />
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1.5">
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <Mail size={12} /> {row.officialEmail || "—"}
                        </p>
                        <MailStatus value={row.officialEmailStatus} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1.5">
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <Mail size={12} /> {row.personalEmail || "—"}
                        </p>
                        <MailStatus value={row.personalEmailStatus} />
                      </div>
                    </td>
                    <td className="px-4 py-3 font-black">{row.status}</td>
                    <td className="max-w-sm px-4 py-3 text-xs text-slate-500">
                      {row.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function InfoCard({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 inline-flex rounded-2xl bg-violet-50 p-2.5 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
        {icon}
      </div>
      <h3 className="font-black text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
        {text}
      </p>
    </div>
  );
}
