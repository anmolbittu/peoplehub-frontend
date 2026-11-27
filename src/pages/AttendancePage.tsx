import {
  Clock3,
  History,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmployeePicker } from "../components/EmployeePicker";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import ReportExportButton from "../components/ReportExportButton";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { attendanceService } from "../services/attendanceService";
import { departmentService } from "../services/departmentService";
import type {
  Attendance,
  AttendanceHistory,
  Department,
  Employee,
} from "../types";
import { shortDate, formatDurationMinutes } from "../utils/format";

type AttendanceMode = "mine" | "today" | "history";

const attendanceStatuses = [
  "ALL",
  "PRESENT",
  "LATE",
  "ABSENT",
  "HALF_DAY",
  "PAID_LEAVE",
  "UNPAID_LEAVE",
  "WFH",
  "ON_DUTY",
  "HOLIDAY",
  "WEEKLY_OFF",
  "LOP",
  "NOT_MARKED",
];

function monthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

export default function AttendancePage() {
  const { user } = useAuth();

  const canUseSelfService = Boolean(user?.employeeId);

  const canSeeToday = user?.role !== "EMPLOYEE";

  const canSeeHistory = user?.role === "ADMIN" || user?.role === "HR";

  const canMaintainAttendance = canSeeHistory;

  const [mode, setMode] = useState<AttendanceMode>(
    canUseSelfService ? "mine" : canSeeHistory ? "history" : "today",
  );

  const [data, setData] = useState<Attendance[]>([]);

  const [history, setHistory] = useState<AttendanceHistory | null>(null);

  const [departments, setDepartments] = useState<Department[]>([]);

  const [historyEmployee, setHistoryEmployee] = useState<Employee | null>(null);

  const [filters, setFilters] = useState({
    from: monthStart(),
    to: todayDate(),
    departmentId: "",
    status: "ALL",
    search: "",
  });

  const [error, setError] = useState("");

  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(true);

  const [acting, setActing] = useState(false);

  useEffect(() => {
    if (!canSeeHistory) return;

    departmentService
      .list()
      .then(setDepartments)
      .catch((exception) => setError(apiErrorMessage(exception)));
  }, [canSeeHistory]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      if (mode === "mine") {
        const records = await attendanceService.mine(filters.from, filters.to);

        setData(records);
        setHistory(null);
        return;
      }

      if (mode === "today") {
        const records = await attendanceService.today();

        setData(records);
        setHistory(null);
        return;
      }

      const result = await attendanceService.history({
        from: filters.from,
        to: filters.to,
        departmentId: filters.departmentId
          ? Number(filters.departmentId)
          : undefined,
        employeeId: historyEmployee?.id,
        status: filters.status === "ALL" ? undefined : filters.status,
        search: filters.search.trim() || undefined,
      });

      setHistory(result);
      setData(result.records);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [
    filters.departmentId,
    filters.from,
    filters.search,
    filters.status,
    filters.to,
    historyEmployee?.id,
    mode,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  const performAction = async (action: "check-in" | "check-out") => {
    setActing(true);
    setError("");

    try {
      if (action === "check-in") {
        await attendanceService.checkIn();
      } else {
        await attendanceService.checkOut();
      }

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setActing(false);
    }
  };

  const deleteAttendance = async (attendance: Attendance) => {
    if (!attendance.id) return;

    const ok = window.confirm(
      `Delete attendance for ${attendance.employeeName} on ${shortDate(attendance.attendanceDate)}?\n\nCalculated payroll for this employee may require recalculation.`,
    );

    if (!ok) return;

    try {
      await attendanceService.deleteRecord(attendance.id);
      setMessage("Attendance record deleted.");
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Attendance"
        description="Check-in/out, complete attendance history, and leave/absence visibility."
        actions={
          <>
            <ReportExportButton
              type="ATTENDANCE"
              from={filters.from}
              to={filters.to}
            />
            {canUseSelfService && (
              <>
                <button
                  type="button"
                  disabled={acting}
                  className="btn-primary"
                  onClick={() => void performAction("check-in")}
                >
                  <LogIn size={16} />
                  Check in
                </button>

                <button
                  type="button"
                  disabled={acting}
                  className="btn-secondary"
                  onClick={() => void performAction("check-out")}
                >
                  <LogOut size={16} />
                  Check out
                </button>
              </>
            )}
          </>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {canUseSelfService && (
          <ModeButton
            active={mode === "mine"}
            onClick={() => setMode("mine")}
            label="My attendance"
          />
        )}

        {canSeeToday && (
          <ModeButton
            active={mode === "today"}
            onClick={() => setMode("today")}
            label="Today's attendance"
          />
        )}

        {canSeeHistory && (
          <ModeButton
            active={mode === "history"}
            onClick={() => setMode("history")}
            label="Attendance history"
          />
        )}
      </div>

      <ErrorAlert message={error} />

      {message && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      )}

      {mode === "history" && canSeeHistory && (
        <HistoryFilters
          filters={filters}
          setFilters={setFilters}
          departments={departments}
          employee={historyEmployee}
          setEmployee={setHistoryEmployee}
          load={load}
        />
      )}

      {mode === "history" && history && <SummaryCards history={history} />}

      {loading ? (
        <LoadingBlock label="Loading attendance…" />
      ) : data.length === 0 ? (
        <EmptyState
          title="No attendance records"
          description="No attendance rows matched the selected filters."
        />
      ) : (
        <div className="table-shell overflow-x-auto">
          <table className="w-full min-w-[1180px] text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-4 py-4">Department</th>
                <th className="px-4 py-4">Date</th>
                <th className="px-4 py-4">Check in</th>
                <th className="px-4 py-4">Check out</th>
                <th className="px-4 py-4">Working hours</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">Remarks</th>
                {canMaintainAttendance && mode === "history" && (
                  <th className="px-4 py-4">Action</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {data.map((attendance, index) => (
                <tr
                  key={
                    attendance.id ??
                    `${attendance.employeeId}-${attendance.attendanceDate}-${attendance.status}-${index}`
                  }
                  className="transition hover:bg-slate-50/70"
                >
                  <td className="px-5 py-4">
                    <div className="font-bold text-slate-800">
                      {attendance.employeeName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {attendance.employeeCode}
                      {attendance.designationName
                        ? ` · ${attendance.designationName}`
                        : ""}
                    </div>
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {attendance.departmentName || "—"}
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {shortDate(attendance.attendanceDate)}
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {formatTime(attendance.checkIn)}
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {formatTime(attendance.checkOut)}
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {formatMinutes(attendance.workingMinutes)}
                  </td>

                  <td className="px-4 py-4">
                    <StatusBadge status={attendance.status} />

                    {attendance.synthetic && (
                      <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Derived
                      </div>
                    )}
                  </td>

                  <td className="max-w-[280px] px-4 py-4 text-slate-600">
                    {attendance.remarks || "—"}
                  </td>

                  {canMaintainAttendance && mode === "history" && (
                    <td className="px-4 py-4">
                      {attendance.id ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-xs font-bold text-rose-600"
                          onClick={() => void deleteAttendance(attendance)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">
                          System row
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
        <Clock3 size={14} />
        Times are displayed using your browser's local timezone.
      </div>
    </div>
  );
}

function HistoryFilters({
  filters,
  setFilters,
  departments,
  employee,
  setEmployee,
  load,
}: {
  filters: {
    from: string;
    to: string;
    departmentId: string;
    status: string;
    search: string;
  };
  setFilters: React.Dispatch<
    React.SetStateAction<{
      from: string;
      to: string;
      departmentId: string;
      status: string;
      search: string;
    }>
  >;
  departments: Department[];
  employee: Employee | null;
  setEmployee: (value: Employee | null) => void;
  load: () => Promise<void>;
}) {
  return (
    <section className="card mb-5 p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="phase2-icon">
          <History size={19} />
        </div>
        <div>
          <h2 className="section-title">Attendance history filters</h2>
          <p className="text-sm text-slate-500">
            HR/Admin can review attendance by date, department, employee and
            status.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <label>
          <span className="label">From</span>
          <input
            className="input"
            type="date"
            value={filters.from}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                from: event.target.value,
              }))
            }
          />
        </label>

        <label>
          <span className="label">To</span>
          <input
            className="input"
            type="date"
            value={filters.to}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                to: event.target.value,
              }))
            }
          />
        </label>

        <label>
          <span className="label">Department</span>
          <select
            className="select"
            value={filters.departmentId}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                departmentId: event.target.value,
              }))
            }
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.departmentName}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="label">Status</span>
          <select
            className="select"
            value={filters.status}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                status: event.target.value,
              }))
            }
          >
            {attendanceStatuses.map((status) => (
              <option key={status} value={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr_auto]">
        <EmployeePicker
          value={employee?.id}
          onChange={setEmployee}
          label="Employee (optional)"
        />

        <label>
          <span className="label">Search</span>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              className="input input-with-icon"
              type="search"
              aria-label="Search attendance history"
              value={filters.search}
              placeholder="Name, code or official email"
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  search: event.target.value,
                }))
              }
            />
          </div>
        </label>

        <div className="flex items-end">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => void load()}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>
    </section>
  );
}

function SummaryCards({ history }: { history: AttendanceHistory }) {
  const cards = [
    {
      label: "Present",
      value: history.summary.present,
    },
    {
      label: "Absent",
      value: history.summary.absent,
    },
    {
      label: "On Leave",
      value: history.summary.leave,
    },
    {
      label: "Half Day",
      value: history.summary.halfDay,
    },
    {
      label: "WFH",
      value: history.summary.workFromHome,
    },
    {
      label: "Worked Hours",
      value: formatMinutes(history.summary.totalWorkedMinutes),
    },
  ];

  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <div key={card.label} className="card p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {card.label}
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">
            {card.value}
          </div>
        </div>
      ))}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={active ? "btn-primary" : "btn-secondary"}
    >
      {label}
    </button>
  );
}

function formatTime(value?: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMinutes(minutes?: number | null) {
  return formatDurationMinutes(minutes);
}
