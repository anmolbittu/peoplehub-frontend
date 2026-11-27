import { useSelectedCompany } from "../context/SelectedCompany";
import { useCallback, useEffect, useState } from "react";
import { Check, MessagesSquare, ThumbsDown } from "lucide-react";
import { ActionDialog } from "../components/ActionDialog";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { leaveService } from "../services/leaveService";
import type { LeaveRequest } from "../types";
import { shortDate } from "../utils/format";

type ApprovalMode = "manager" | "admin";

interface PendingDecision {
  request: LeaveRequest;
  approve: boolean;
}

export default function LeaveApprovalsPage() {
  const company = useSelectedCompany();
  return <CompanyWorkspace key={company?.slug || "own-company"} />;
}
function CompanyWorkspace() {
  const { user, accountScope } = useAuth();
  const canUseAdminQueue =
    user?.role === "ADMIN" || !!accountScope?.platformAdmin;

  const [mode, setMode] = useState<ApprovalMode>(
    canUseAdminQueue ? "admin" : "manager",
  );
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [pendingDecision, setPendingDecision] =
    useState<PendingDecision | null>(null);
  const [remarks, setRemarks] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data =
        mode === "manager"
          ? await leaveService.managerPending()
          : await leaveService.adminPending();
      setRequests(data);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDecision = (request: LeaveRequest, approve: boolean) => {
    setPendingDecision({ request, approve });
    setRemarks("");
  };

  const decide = async () => {
    if (!pendingDecision) return;

    const requestId = pendingDecision.request.id;
    setProcessingId(requestId);
    setError("");

    try {
      if (mode === "manager") {
        if (pendingDecision.approve) {
          await leaveService.managerApprove(requestId, remarks.trim());
        } else {
          await leaveService.managerReject(requestId, remarks.trim());
        }
      } else if (pendingDecision.approve) {
        await leaveService.adminApprove(requestId, remarks.trim());
      } else {
        await leaveService.adminReject(requestId, remarks.trim());
      }

      setPendingDecision(null);
      setRemarks("");
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Leave approvals"
        description="Final manager approval and Admin fallback when the manager is missing, on approved leave or marked absent. Self approval is blocked."
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          className={mode === "manager" ? "btn-primary" : "btn-secondary"}
          onClick={() => setMode("manager")}
        >
          Manager queue
        </button>

        {canUseAdminQueue && (
          <button
            type="button"
            className={mode === "admin" ? "btn-primary" : "btn-secondary"}
            onClick={() => setMode("admin")}
          >
            Admin fallback queue
          </button>
        )}
      </div>

      <ErrorAlert message={error} />

      {loading ? (
        <LoadingBlock label="Loading approval queue…" />
      ) : requests.length === 0 ? (
        <EmptyState
          title="Queue is clear"
          description="There are no pending leave requests in this approval stage."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((request) => (
            <article key={request.id} className="card p-5 md:p-6">
              <div className="grid gap-5 lg:grid-cols-[1fr_180px_1fr_auto] lg:items-center">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {request.employeeName}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-500">
                    {request.employeeCode}
                  </div>
                </div>

                <div>
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {request.leaveType}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {request.totalDays} days
                  </div>
                </div>

                <div>
                  <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {shortDate(request.startDate)} →{" "}
                    {shortDate(request.endDate)}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                    {request.reason}
                  </p>
                </div>

                <div className="flex items-center gap-2 lg:justify-end">
                  <button
                    type="button"
                    title="Approve"
                    disabled={processingId === request.id}
                    className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition hover:bg-emerald-100 disabled:opacity-50 dark:bg-emerald-500/10 dark:ring-emerald-500/20"
                    onClick={() => openDecision(request, true)}
                  >
                    <Check size={18} />
                  </button>

                  <button
                    type="button"
                    title="Reject"
                    disabled={processingId === request.id}
                    className="grid h-10 w-10 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100 transition hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-500/10 dark:ring-rose-500/20"
                    onClick={() => openDecision(request, false)}
                  >
                    <ThumbsDown size={17} />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:bg-slate-800/60">
                <MessagesSquare size={14} />
                Decision buttons let you add optional remarks before
                approval/rejection.
              </div>
            </article>
          ))}
        </div>
      )}

      <ActionDialog
        open={Boolean(pendingDecision)}
        title={
          pendingDecision?.approve
            ? "Approve leave request?"
            : "Reject leave request?"
        }
        description={
          pendingDecision
            ? `${pendingDecision.request.employeeName} · ${pendingDecision.request.leaveType} · ${shortDate(pendingDecision.request.startDate)} to ${shortDate(pendingDecision.request.endDate)}`
            : undefined
        }
        confirmLabel={pendingDecision?.approve ? "Approve" : "Reject"}
        tone={pendingDecision?.approve ? "success" : "danger"}
        busy={processingId != null}
        inputLabel="Remarks (optional)"
        inputPlaceholder="Add approval/rejection remarks"
        inputValue={remarks}
        multiline
        onInputChange={setRemarks}
        onCancel={() => {
          if (processingId == null) {
            setPendingDecision(null);
            setRemarks("");
          }
        }}
        onConfirm={() => void decide()}
      />
    </>
  );
}
