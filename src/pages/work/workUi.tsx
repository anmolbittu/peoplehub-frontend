import type { WorkIssue } from "../../services/workManagementApi";
export const dateText = (v: unknown) => (v ? String(v).slice(0, 10) : "—");
export const plainLabel = (v: unknown) => String(v ?? "—").replaceAll("_", " ");
export const toNumber = (v: unknown) => Number(v || 0);
export const isClosed = (issue: WorkIssue) =>
  /closed|resolved|done/i.test(issue.status_name || "");
export const message = (e: unknown) => {
  if (e && typeof e === "object" && "response" in e) {
    const response = (
      e as {
        response?: {
          data?: { message?: string; detail?: string };
          status?: number;
        };
      }
    ).response;
    return (
      response?.data?.message ||
      response?.data?.detail ||
      `Request failed (${response?.status ?? "unknown"})`
    );
  }
  return e instanceof Error ? e.message : "Unable to complete the request";
};
export function PanelError({
  text,
  retry,
}: {
  text: string;
  retry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      <span>{text}</span>
      {retry && (
        <button className="btn btn-secondary" type="button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  );
}
export function Empty({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
      <p className="font-semibold text-slate-800 dark:text-white">{title}</p>
      {description && (
        <p className="mt-2 text-sm text-slate-500">{description}</p>
      )}
    </div>
  );
}
