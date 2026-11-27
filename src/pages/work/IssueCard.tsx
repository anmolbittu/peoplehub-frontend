import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  ChevronRight,
  Ellipsis,
  Flag,
  GitBranch,
  UserRound,
} from "lucide-react";
import IssueQuickMenu, { type IssueQuickMenuProps } from "./IssueQuickMenu";

/** The caller supplies actions; every mutation is independently authorized by Spring Boot. */
export type IssueMenuAction = {
  key: string;
  label: string;
  to?: string;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
};
export type IssueCardProps = {
  id: number;
  subject: string;
  to: string;
  tracker: string;
  status: string;
  priority: string;
  project?: string;
  assignee?: string | null;
  dueDate?: string | null;
  donePercent?: number | null;
  parentIssueId?: number | null;
  children?: ReactNode;
  expanded?: boolean;
  menuActions?: IssueMenuAction[];
  onMenuOpen?: () => void;
  inlineMenu?: Omit<IssueQuickMenuProps, "issueId">;
};

const readable = (text: string) => text.replaceAll("_", " ");
const statusClass = (status: string) => {
  const key = status.toUpperCase().replaceAll(" ", "_");
  if (["COMPLETE", "CLOSED", "RESOLVED"].includes(key))
    return "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300";
  if (["REJECTED", "FEEDBACK"].includes(key))
    return "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950 dark:text-amber-300";
  if (["IN_PROGRESS", "CODE_REVIEW", "TESTING"].includes(key))
    return "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950 dark:text-blue-300";
  return "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950 dark:text-violet-300";
};

export default function IssueCard({
  id,
  subject,
  to,
  tracker,
  status,
  priority,
  project,
  assignee,
  dueDate,
  donePercent,
  parentIssueId,
  children,
  expanded = false,
  menuActions,
  onMenuOpen,
  inlineMenu,
}: IssueCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [menuOpen]);
  const progress = Math.max(0, Math.min(100, Number(donePercent) || 0));
  const highPriority = ["HIGH", "URGENT", "IMMEDIATE"].includes(
    priority.toUpperCase(),
  );

  return (
    <article className="relative overflow-visible rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-violet-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
      <div className="p-4 sm:px-5 sm:py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
              <Link
                to={to}
                className="font-bold text-violet-700 hover:underline dark:text-violet-300"
              >
                #{id}
              </Link>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {readable(tracker)}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ring-1 ${statusClass(status)}`}
              >
                {readable(status)}
              </span>
              {parentIssueId != null && (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <GitBranch size={13} /> Parent #{parentIssueId}
                </span>
              )}
            </div>
            <Link
              to={to}
              className="block text-base font-bold leading-snug text-slate-900 hover:text-violet-700 dark:text-slate-100 dark:hover:text-violet-300"
            >
              {subject}
            </Link>
            {project && (
              <p className="mt-1 text-xs text-slate-500">{project}</p>
            )}
          </div>
          {inlineMenu ? (
            <IssueQuickMenu issueId={id} {...inlineMenu} />
          ) : (
            <div className="relative shrink-0" ref={menuRef}>
              {menuActions?.length ? (
                <>
                  <button
                    type="button"
                    aria-label={`More actions for issue #${id}`}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    onClick={() => {
                      if (!menuOpen) onMenuOpen?.();
                      setMenuOpen((value) => !value);
                    }}
                  >
                    <Ellipsis size={20} />
                  </button>
                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label={`Issue #${id} menu`}
                      className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                    >
                      {menuActions.map((action) =>
                        action.to ? (
                          <Link
                            key={action.key}
                            role="menuitem"
                            to={action.to}
                            onClick={() => setMenuOpen(false)}
                            className={`block rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ${action.danger ? "text-red-700" : "text-slate-700 dark:text-slate-100"}`}
                          >
                            {action.label}
                          </Link>
                        ) : (
                          <button
                            key={action.key}
                            role="menuitem"
                            type="button"
                            disabled={action.disabled}
                            className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-slate-800 ${action.danger ? "text-red-700" : "text-slate-700 dark:text-slate-100"}`}
                            onClick={() => {
                              setMenuOpen(false);
                              action.onClick?.();
                            }}
                          >
                            {action.label}
                          </button>
                        ),
                      )}
                    </div>
                  )}
                </>
              ) : (
                <Link
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm text-violet-700"
                  to={to}
                >
                  Open <ChevronRight size={15} />
                </Link>
              )}
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
          <span
            className={`inline-flex items-center gap-1 ${highPriority ? "font-semibold text-red-600" : ""}`}
          >
            <Flag size={13} /> {readable(priority)} priority
          </span>
          <span className="inline-flex items-center gap-1">
            <UserRound size={13} /> {assignee || "Unassigned"}
          </span>
          {dueDate && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={13} /> Due {String(dueDate).slice(0, 10)}
            </span>
          )}
          {donePercent != null && (
            <span className="inline-flex items-center gap-2">
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <span
                  className="block h-full rounded-full bg-violet-600"
                  style={{ width: `${progress}%` }}
                />
              </span>
              {progress}% done
            </span>
          )}
        </div>
      </div>
      {expanded && children && (
        <div className="border-t border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
          {children}
        </div>
      )}
    </article>
  );
}
