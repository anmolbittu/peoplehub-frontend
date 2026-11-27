import { Search, UserRound } from "lucide-react";

import { useEffect, useMemo, useState } from "react";

import { useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { employeeService } from "../services/employeeService";

import type { Employee } from "../types";

const pages = [
  ["Dashboard", "/"],
  ["My Profile", "/profile"],
  ["Employees", "/employees"],
  ["Attendance", "/attendance"],
  ["Leave", "/leave"],
  ["Leave Types", "/leave-types"],
  ["Projects", "/projects"],
  ["Tasks", "/tasks"],
  ["Timesheets", "/timesheets"],
  ["Assets", "/assets"],
  ["Payroll", "/payroll"],
  ["Policies", "/policies"],
  ["Announcements", "/announcements"],
  ["Notifications", "/notifications"],
] as const;

export function GlobalSearch() {
  const { user } = useAuth();

  const navigate = useNavigate();

  const [query, setQuery] = useState("");

  const [employees, setEmployees] = useState<Employee[]>([]);

  const [open, setOpen] = useState(false);

  const pageMatches = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) {
      return [];
    }

    return pages
      .filter(([label]) => label.toLowerCase().includes(q))
      .slice(0, 5);
  }, [query]);

  useEffect(() => {
    const q = query.trim();

    if (!q || !["ADMIN", "HR", "MANAGER"].includes(user?.role ?? "")) {
      setEmployees([]);
      return;
    }

    const timer = window.setTimeout(() => {
      void employeeService
        .list({
          search: q,
          page: 0,
          size: 5,
        })
        .then((result) => setEmployees(result.content))
        .catch(() => setEmployees([]));
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query, user?.role]);

  const go = (path: string) => {
    setOpen(false);
    setQuery("");
    navigate(path === "/profile" && !user?.employeeId ? "/account" : path);
  };

  return (
    <div className="relative w-full max-w-xl">
      <Search
        size={17}
        className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400"
      />

      <input
        type="search"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);

          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && query.trim()) {
            if (["ADMIN", "HR", "MANAGER"].includes(user?.role ?? "")) {
              go(`/employees?search=${encodeURIComponent(query.trim())}`);
            } else if (pageMatches[0]) {
              go(pageMatches[0][1]);
            }
          }

          if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        aria-label="Global search"
        placeholder="Search employees or pages…"
        className="input input-with-icon bg-slate-50/80 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      />

      {open &&
        query.trim() &&
        (pageMatches.length > 0 || employees.length > 0) && (
          <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            {employees.length > 0 && (
              <div className="border-b border-slate-100 p-2 dark:border-slate-800">
                <div className="px-3 py-2 text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Employees
                </div>

                {employees.map((employee) => (
                  <button
                    key={employee.id}
                    type="button"
                    onClick={() => go(`/employees/${employee.id}`)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/40">
                      <UserRound size={16} />
                    </span>

                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {employee.fullName}
                      </span>

                      <span className="block truncate text-xs text-slate-500">
                        {employee.employeeCode} ·{" "}
                        {employee.employment?.departmentName ?? "No department"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {pageMatches.length > 0 && (
              <div className="p-2">
                <div className="px-3 py-2 text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Pages
                </div>

                {pageMatches.map(([label, path]) => (
                  <button
                    key={path}
                    type="button"
                    onClick={() => go(path)}
                    className="w-full rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
    </div>
  );
}
