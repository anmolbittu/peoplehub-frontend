import { Download, RefreshCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { payrollService } from "../services/payrollService";
import type { PayrollRecord } from "../types";
import { money } from "../utils/format";

/**
 * Personal payroll ONLY. Never call dashboard(), readiness(), runs(),
 * forEmployee() or records(runId) from this page.
 *
 * /payroll/me must resolve the authenticated employee on the backend;
 * the frontend must not send an arbitrary employeeId.
 */
export default function MyPayslipsPage() {
  const { user, accountScope } = useAuth();
  const platformOnly = Boolean(accountScope?.platformAdmin);
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [downloadId, setDownloadId] = useState<number | null>(null);

  const load = useCallback(
    async (refresh = false) => {
      // Platform Super Admin has no personal employee payroll by default.
      // A company Admin/HR account linked to an employee can use /payroll/me.
      if (platformOnly) {
        setRecords([]);
        setLoading(false);
        return;
      }

      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const mine = await payrollService.mine();
        setRecords(mine);
      } catch (cause) {
        setRecords([]);
        setError(apiErrorMessage(cause));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [platformOnly],
  );

  useEffect(() => {
    if (user) void load();
  }, [user?.id, load]);

  const download = async (record: PayrollRecord) => {
    setError("");
    setDownloadId(record.id);
    try {
      await payrollService.downloadPayslipPdf(
        record.id,
        `payslip-${record.employeeCode}-${record.payMonth.slice(0, 7)}.pdf`,
      );
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setDownloadId(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title="My Payslips"
          description="View only your own monthly salary, deductions and payslips."
        />
        {!platformOnly && (
          <button
            type="button"
            className="btn-secondary"
            disabled={loading || refreshing}
            onClick={() => void load(true)}
          >
            <RefreshCcw size={16} />
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </div>

      {platformOnly ? (
        <EmptyState
          title="No personal employee payroll for a platform account"
          description="Select Payroll → Payroll Runs / Payslips for company payroll. This account is not an employee payslip account."
        />
      ) : (
        <>
          <ErrorAlert message={error} />
          {loading ? (
            <LoadingBlock label="Loading your payslips…" />
          ) : records.length === 0 ? (
            !error && <EmptyState title="No personal payslips yet" />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {records.map((record) => (
                <article className="card p-5" key={record.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-black">
                        {record.payMonth.slice(0, 7)}
                      </h3>
                      <p className="text-sm text-slate-500">
                        Paid days {record.paidDays} / {record.payrollDays}
                      </p>
                    </div>
                    <StatusBadge status={record.workflowStatus} />
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                    <div>
                      <p className="text-slate-500">Gross Pay</p>
                      <b>{money(record.grossSalary)}</b>
                    </div>
                    <div>
                      <p className="text-slate-500">Deductions</p>
                      <b>{money(record.totalDeductions)}</b>
                    </div>
                    <div>
                      <p className="text-slate-500">Net Pay</p>
                      <b>{money(record.netSalary)}</b>
                    </div>
                    <div>
                      <p className="text-slate-500">CTC</p>
                      <b>{money(record.monthlyCtc)}</b>
                    </div>
                    <div>
                      <p className="text-slate-500">Pending Reimb.</p>
                      <b>{money(record.pendingReimbursementAmount)}</b>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary mt-4"
                    disabled={downloadId === record.id}
                    onClick={() => void download(record)}
                  >
                    <Download size={16} />
                    {downloadId === record.id
                      ? "Downloading…"
                      : "Download payslip"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
