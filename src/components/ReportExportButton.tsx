import { useState } from "react";
import { Download } from "lucide-react";
import { useReportGrants } from "../hooks/useReportGrants";
import {
  downloadReport,
  downloadEmployeeWorkbook,
  reportNames,
  type ReportType,
  type ReportFormat,
} from "../services/reportService";

type Props = {
  type: ReportType;
  projectId?: number;
  from?: string;
  to?: string;
};

/** An export action visible only for authorized report types. */
export default function ReportExportButton({
  type,
  projectId,
  from,
  to,
}: Props) {
  const { canExport, loading } = useReportGrants();
  const [report, setReport] = useState<ReportType>(type);
  const [format, setFormat] = useState<ReportFormat>("XLSX");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [master, setMaster] = useState(false);
  const [categories, setCategories] = useState<ReportType[]>([]);
  const [codes, setCodes] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);

  const options = (
    type === "EMPLOYEES"
      ? ([
          "EMPLOYEES",
          "EMPLOYEE_PERSONAL",
          "EMPLOYEE_ADDRESS",
          "EMPLOYEE_BANK",
          "EMPLOYEE_STATUTORY",
          "EMPLOYEE_PROJECT",
          "EMPLOYEE_SALARY",
          "EMPLOYEE_INSURANCE",
          "EMPLOYEE_DOCUMENT",
          "EMPLOYEE_EMERGENCY",
        ] as ReportType[])
      : [type]
  ).filter(canExport);
  const effective = options.includes(report) ? report : options[0];
  if (loading || !effective) return null;

  async function run() {
    if (!effective) return;
    setBusy(true);
    setError("");
    try {
      if (master && type === "EMPLOYEES") {
        await downloadEmployeeWorkbook(
          categories.filter((c) => options.includes(c)),
          codes
            .split(/[,\n]/)
            .map((c) => c.trim())
            .filter(Boolean),
          activeOnly,
        );
      } else
        await downloadReport({ type: effective, projectId, from, to, format });
    } catch {
      setError(
        "Download failed. Check your report permission or selected company.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {type === "EMPLOYEES" && (
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={() => {
            setMaster(!master);
            setCategories(options);
          }}
        >
          {master ? "Single report" : "Employee master workbook"}
        </button>
      )}
      {master && type === "EMPLOYEES" && (
        <div className="basis-full rounded-lg border p-3 space-y-2">
          <div className="flex gap-3">
            <button type="button" onClick={() => setCategories(options)}>
              Select all authorized
            </button>
            <button type="button" onClick={() => setCategories([])}>
              Clear
            </button>
          </div>
          {options.map((c) => (
            <label key={c} className="flex gap-2">
              <input
                type="checkbox"
                checked={categories.includes(c)}
                onChange={(e) =>
                  setCategories((old) =>
                    e.target.checked ? [...old, c] : old.filter((x) => x !== c),
                  )
                }
              />
              {reportNames[c]}
            </label>
          ))}
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
            />{" "}
            Active employees only
          </label>
          <label className="block">
            Employee codes (optional; comma-separated)
            <textarea
              className="w-full border rounded p-2"
              value={codes}
              onChange={(e) => setCodes(e.target.value)}
              placeholder="Leave empty for all eligible employees"
            />
          </label>
          <p className="text-sm">
            Excel workbook; one sheet per category. Maximum 20,000 rows per
            sheet and 50,000 total.
          </p>
        </div>
      )}
      {!master && options.length > 1 && (
        <select
          aria-label="Employee report category"
          value={effective}
          disabled={busy}
          onChange={(e) => setReport(e.target.value as ReportType)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {options.map((code) => (
            <option key={code} value={code}>
              {reportNames[code]}
            </option>
          ))}
        </select>
      )}
      {!master && (
        <select
          aria-label={`${type} export format`}
          value={format}
          onChange={(event) => setFormat(event.target.value as ReportFormat)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          <option value="XLSX">Excel</option>
          <option value="PDF">PDF</option>
          <option value="CSV">CSV</option>
        </select>
      )}
      <button
        type="button"
        onClick={() => void run()}
        disabled={
          busy || (master && !categories.some((c) => options.includes(c)))
        }
        className="btn btn-secondary"
      >
        <Download size={16} /> {busy ? "Preparing…" : "Download Report"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
