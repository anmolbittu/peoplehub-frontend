import {
  CalendarClock,
  Database,
  HandCoins,
  Pencil,
  RefreshCcw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ErrorAlert, EmptyState, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import {
  adminTestDataService,
  type AdminAttendancePayload,
  type BulkAttendancePayload,
  type AdminLoanPayload,
  type TestDeletePreview,
  type TestColumnOption,
  type TestRecordRow,
  type TestTableSchema,
  type TestTableOption,
} from "../services/adminTestDataService";
import { apiErrorMessage } from "../services/api";
import { employeeService } from "../services/employeeService";
import { loanService } from "../services/loanService";
import type {
  Attendance,
  Employee,
  EmployeeLoan,
  LoanPolicy,
  LoanPreview,
} from "../types";
import { money, shortDate } from "../utils/format";

type Tab = "ATTENDANCE" | "LOANS" | "EDITOR" | "DATA";

const today = () => new Date().toISOString().slice(0, 10);
const currentMonth = () => today().slice(0, 7);

const blankAttendance = (): AdminAttendancePayload => ({
  employeeId: 0,
  date: today(),
  checkIn: "09:00",
  checkOut: "17:00",
  status: "PRESENT",
  remarks: "Testing attendance/payroll",
});

const nextMonth = () => {
  const [year, month] = today().slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
};

const blankLoan = (): AdminLoanPayload => ({
  employeeId: 0,
  policyId: 0,
  principalAmount: 60000,
  totalInstallments: 6,
  requestDate: today(),
  issuedDate: today(),
  firstRecoveryMonth: nextMonth(),
  status: "ACTIVE",
  remarks: "Backdated loan/payroll testing",
});

export default function AdminTestDataPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("ATTENDANCE");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (user?.role !== "ADMIN") {
    return (
      <EmptyState
        title="Admin access required"
        description="This removable test-data toolbox is available only to the logged-in ADMIN role."
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Test Data / System Maintenance"
        description="ADMIN-only lab for backdated/bulk attendance, historical record create/edit, payroll recalculation, loans and permanent test-data deletion."
      />

      <div className="mb-5 rounded-3xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-200">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 shrink-0" size={20} />
          <div>
            <p className="font-black">Testing tool — permanent operations</p>
            <p className="mt-1 leading-6">
              This section uses your current ADMIN login/JWT. Hard delete cannot
              be undone. It is isolated so you can remove the page, service and
              controller later without changing normal HR screens.
            </p>
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          className={tab === "ATTENDANCE" ? "btn-primary" : "btn-secondary"}
          onClick={() => setTab("ATTENDANCE")}
        >
          <CalendarClock size={16} /> Backdated Attendance Lab
        </button>
        <button
          type="button"
          className={tab === "LOANS" ? "btn-primary" : "btn-secondary"}
          onClick={() => setTab("LOANS")}
        >
          <HandCoins size={16} /> Backdated Loan / EMI Lab
        </button>
        <button
          type="button"
          className={tab === "EDITOR" ? "btn-primary" : "btn-secondary"}
          onClick={() => setTab("EDITOR")}
        >
          <Database size={16} /> Historical Data Editor
        </button>
        <button
          type="button"
          className={tab === "DATA" ? "btn-primary" : "btn-secondary"}
          onClick={() => setTab("DATA")}
        >
          <Trash2 size={16} /> Permanent Data Delete
        </button>
      </div>

      <ErrorAlert message={error} />
      {notice && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {tab === "ATTENDANCE" && (
        <AttendanceLab onError={setError} onNotice={setNotice} />
      )}
      {tab === "LOANS" && <LoanLab onError={setError} onNotice={setNotice} />}
      {tab === "EDITOR" && (
        <HistoricalDataEditorLab onError={setError} onNotice={setNotice} />
      )}
      {tab === "DATA" && (
        <DataDeleteLab onError={setError} onNotice={setNotice} />
      )}
    </>
  );
}

function AttendanceLab({
  onError,
  onNotice,
}: {
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number>(0);
  const [month, setMonth] = useState(currentMonth());
  const [records, setRecords] = useState<Attendance[]>([]);
  const [form, setForm] = useState<AdminAttendancePayload>(blankAttendance());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const monthRange = useMemo(() => {
    const [year, monthNumber] = month.split("-").map(Number);
    const from = `${year}-${String(monthNumber).padStart(2, "0")}-01`;
    const lastDay = new Date(year, monthNumber, 0).getDate();
    const to = `${year}-${String(monthNumber).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return { from, to };
  }, [month]);

  const visibleEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((employee) =>
      `${employee.employeeCode} ${employee.fullName} ${employee.employment?.departmentName ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [employeeSearch, employees]);

  const loadEmployees = useCallback(async () => {
    try {
      const page = await employeeService.list({ page: 0, size: 500 });
      setEmployees(page.content);
      if (page.content[0]) {
        setSelectedEmployeeId((current) => current || page.content[0].id);
      }
    } catch (exception) {
      onError(apiErrorMessage(exception));
    }
  }, [onError]);

  const loadAttendance = useCallback(async () => {
    if (!selectedEmployeeId) {
      setRecords([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    onError("");
    try {
      const rows = await adminTestDataService.attendance(
        selectedEmployeeId,
        monthRange.from,
        monthRange.to,
      );
      setRecords(rows);
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [monthRange.from, monthRange.to, onError, selectedEmployeeId]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    setForm((current) => ({ ...current, employeeId: selectedEmployeeId }));
    void loadAttendance();
  }, [loadAttendance, selectedEmployeeId]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedEmployeeId) return;

    setSaving(true);
    onError("");
    onNotice("");

    try {
      await adminTestDataService.saveAttendance({
        ...form,
        employeeId: selectedEmployeeId,
        checkIn: needsTimes(form.status) ? form.checkIn || null : null,
        checkOut: needsTimes(form.status) ? form.checkOut || null : null,
      });
      onNotice(
        `Attendance saved for ${form.date}. Payroll/LOP can now be recalculated for testing.`,
      );
      await loadAttendance();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const edit = (row: Attendance) => {
    setSelectedEmployeeId(row.employeeId);
    setForm({
      employeeId: row.employeeId,
      date: row.attendanceDate,
      checkIn: timeFromIso(row.checkIn),
      checkOut: timeFromIso(row.checkOut),
      status: row.status,
      remarks: row.remarks?.replace(/^ADMIN TEST DATA\s*-?\s*/i, "") ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (row: Attendance) => {
    if (
      !window.confirm(
        `Permanently delete attendance for ${row.employeeName} on ${row.attendanceDate}?`,
      )
    ) {
      return;
    }

    onError("");
    try {
      await adminTestDataService.deleteAttendance(row.id);
      onNotice(
        "Attendance permanently deleted. A past working day without paid leave can now become LOP.",
      );
      await loadAttendance();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    }
  };

  return (
    <>
      <BulkAttendancePanel
        employees={employees}
        onError={onError}
        onNotice={onNotice}
        onRefresh={loadAttendance}
      />
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <form onSubmit={save} className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-black">Add / Edit Attendance</h2>
              <p className="mt-1 text-xs text-slate-500">
                Any back date can be entered for payroll testing.
              </p>
            </div>
            <button
              type="button"
              className="icon-button"
              title="Reset form"
              onClick={() =>
                setForm({
                  ...blankAttendance(),
                  employeeId: selectedEmployeeId,
                })
              }
            >
              <RefreshCcw size={16} />
            </button>
          </div>

          <label className="label mt-5">Search employee</label>
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="input pl-9"
              value={employeeSearch}
              onChange={(event) => setEmployeeSearch(event.target.value)}
              placeholder="Code / name / department"
            />
          </div>

          <label className="label mt-3">Employee</label>
          <select
            className="select"
            value={selectedEmployeeId}
            onChange={(event) =>
              setSelectedEmployeeId(Number(event.target.value))
            }
          >
            <option value={0}>Select employee</option>
            {visibleEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.employeeCode} - {employee.fullName}
              </option>
            ))}
          </select>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date</label>
              <input
                className="input"
                type="date"
                value={form.date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    date: event.target.value,
                  }))
                }
                required
              />
            </div>
            <div>
              <label className="label">Status</label>
              <select
                className="select"
                value={form.status}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
              >
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ABSENT">Absent</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="WORK_FROM_HOME">Work From Home</option>
              </select>
            </div>
          </div>

          {needsTimes(form.status) && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="label">Check in</label>
                <input
                  className="input"
                  type="time"
                  value={form.checkIn ?? ""}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      checkIn: event.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className="label">Check out</label>
                <input
                  className="input"
                  type="time"
                  value={form.checkOut ?? ""}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      checkOut: event.target.value,
                    }))
                  }
                />
              </div>
            </div>
          )}

          <label className="label mt-4">Testing note</label>
          <textarea
            className="input min-h-24"
            value={form.remarks ?? ""}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                remarks: event.target.value,
              }))
            }
            placeholder="Example: test 6-hour day for LOP"
          />

          <button
            className="btn-primary mt-5 w-full"
            disabled={saving || !selectedEmployeeId}
          >
            <Save size={16} /> {saving ? "Saving..." : "Save Test Attendance"}
          </button>
        </form>

        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-800">
            <div>
              <h2 className="font-black">Attendance Records</h2>
              <p className="mt-1 text-xs text-slate-500">
                Edit or permanently delete test attendance.
              </p>
            </div>
            <div>
              <label className="label">Month</label>
              <input
                className="input w-auto"
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <LoadingBlock label="Loading test attendance..." />
          ) : records.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No attendance"
                description="Add a backdated record using the test form."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-4 py-4">Employee</th>
                    <th className="px-4 py-4">In</th>
                    <th className="px-4 py-4">Out</th>
                    <th className="px-4 py-4">Worked</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {records.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-4 font-bold">
                        {shortDate(row.attendanceDate)}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-bold">{row.employeeName}</p>
                        <p className="text-xs text-slate-500">
                          {row.employeeCode}
                        </p>
                      </td>
                      <td className="px-4 py-4">{formatTime(row.checkIn)}</td>
                      <td className="px-4 py-4">{formatTime(row.checkOut)}</td>
                      <td className="px-4 py-4">
                        {row.workingMinutes == null
                          ? "—"
                          : `${(row.workingMinutes / 60).toFixed(2)} h`}
                      </td>
                      <td className="px-4 py-4 font-bold">{row.status}</td>
                      <td className="px-4 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className="icon-button"
                            title="Edit"
                            onClick={() => edit(row)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button text-rose-600"
                            title="Permanently delete"
                            onClick={() => void remove(row)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function BulkAttendancePanel({
  employees,
  onError,
  onNotice,
  onRefresh,
}: {
  employees: Employee[];
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onRefresh: () => Promise<void>;
}) {
  const monthStart = `${currentMonth()}-01`;
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [payload, setPayload] = useState<BulkAttendancePayload>({
    employeeIds: [],
    from: monthStart,
    to: today(),
    checkIn: "09:00",
    checkOut: "17:00",
    status: "PRESENT",
    remarks: "Bulk historical attendance test",
    overwriteExisting: true,
    includeSaturday: false,
    includeSunday: false,
  });
  const [saving, setSaving] = useState(false);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((employee) =>
      `${employee.employeeCode} ${employee.fullName} ${employee.employment?.departmentName ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [employees, search]);

  const toggle = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const apply = async () => {
    if (!selectedIds.length) {
      onError("Select at least one employee for bulk attendance.");
      return;
    }
    setSaving(true);
    onError("");
    onNotice("");
    try {
      const result = await adminTestDataService.bulkAttendance({
        ...payload,
        employeeIds: selectedIds,
        checkIn: needsTimes(payload.status) ? payload.checkIn || null : null,
        checkOut: needsTimes(payload.status) ? payload.checkOut || null : null,
      });
      onNotice(
        `Bulk attendance complete: ${result.created} created, ${result.updated} updated, ${result.skipped} skipped across ${result.employees} employees / ${result.dates} dates.`,
      );
      await onRefresh();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card mb-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-black">Bulk Historical Attendance</h2>
          <p className="mt-1 text-xs text-slate-500">
            Apply attendance to many employees and past dates in one action,
            then recalculate payroll.
          </p>
        </div>
        <div className="text-xs font-bold text-violet-600">
          Selected: {selectedIds.length}
        </div>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="input pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employees"
            />
          </div>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() =>
                setSelectedIds(
                  Array.from(
                    new Set([...selectedIds, ...visible.map((e) => e.id)]),
                  ),
                )
              }
            >
              Select visible
            </button>
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
          </div>
          <div className="mt-3 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 p-2 dark:border-slate-800">
            {visible.map((employee) => (
              <label
                key={employee.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-900"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(employee.id)}
                  onChange={() => toggle(employee.id)}
                />
                <span className="text-sm">
                  <b>{employee.employeeCode}</b> - {employee.fullName}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">From</label>
            <input
              className="input"
              type="date"
              value={payload.from}
              onChange={(e) =>
                setPayload((c) => ({ ...c, from: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="label">To</label>
            <input
              className="input"
              type="date"
              value={payload.to}
              onChange={(e) =>
                setPayload((c) => ({ ...c, to: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="select"
              value={payload.status}
              onChange={(e) =>
                setPayload((c) => ({ ...c, status: e.target.value }))
              }
            >
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="ABSENT">Absent</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="WORK_FROM_HOME">Work From Home</option>
            </select>
          </div>
          {needsTimes(payload.status) ? (
            <>
              <div>
                <label className="label">Check in</label>
                <input
                  className="input"
                  type="time"
                  value={payload.checkIn ?? ""}
                  onChange={(e) =>
                    setPayload((c) => ({ ...c, checkIn: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="label">Check out</label>
                <input
                  className="input"
                  type="time"
                  value={payload.checkOut ?? ""}
                  onChange={(e) =>
                    setPayload((c) => ({ ...c, checkOut: e.target.value }))
                  }
                />
              </div>
            </>
          ) : (
            <div />
          )}
          <div className="sm:col-span-2">
            <label className="label">Remark</label>
            <input
              className="input"
              value={payload.remarks ?? ""}
              onChange={(e) =>
                setPayload((c) => ({ ...c, remarks: e.target.value }))
              }
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={payload.overwriteExisting}
              onChange={(e) =>
                setPayload((c) => ({
                  ...c,
                  overwriteExisting: e.target.checked,
                }))
              }
            />
            Overwrite existing
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={payload.includeSaturday}
              onChange={(e) =>
                setPayload((c) => ({ ...c, includeSaturday: e.target.checked }))
              }
            />
            Include Saturday
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={payload.includeSunday}
              onChange={(e) =>
                setPayload((c) => ({ ...c, includeSunday: e.target.checked }))
              }
            />
            Include Sunday
          </label>
          <button
            type="button"
            className="btn-primary sm:col-span-2"
            disabled={saving || !selectedIds.length}
            onClick={() => void apply()}
          >
            <Save size={16} />{" "}
            {saving ? "Applying..." : "Apply Bulk Attendance"}
          </button>
        </div>
      </div>
    </section>
  );
}

function LoanLab({
  onError,
  onNotice,
}: {
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [policies, setPolicies] = useState<LoanPolicy[]>([]);
  const [form, setForm] = useState<AdminLoanPayload>(blankLoan());
  const [preview, setPreview] = useState<LoanPreview | null>(null);
  const [loans, setLoans] = useState<EmployeeLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadLoans = useCallback(
    async (employeeId: number) => {
      if (!employeeId) {
        setLoans([]);
        return;
      }
      try {
        setLoans(await adminTestDataService.loans(employeeId));
      } catch (exception) {
        onError(apiErrorMessage(exception));
      }
    },
    [onError],
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [employeePage, policyRows] = await Promise.all([
          employeeService.list({ page: 0, size: 500 }),
          loanService.allPolicies(),
        ]);
        setEmployees(employeePage.content);
        setPolicies(policyRows);
        const employeeId = employeePage.content[0]?.id ?? 0;
        const policyId = policyRows[0]?.id ?? 0;
        setForm((current) => ({ ...current, employeeId, policyId }));
        await loadLoans(employeeId);
      } catch (exception) {
        onError(apiErrorMessage(exception));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [loadLoans, onError]);

  const calculate = useCallback(async () => {
    if (
      !form.employeeId ||
      !form.policyId ||
      form.principalAmount <= 0 ||
      form.totalInstallments < 1
    ) {
      setPreview(null);
      return;
    }
    try {
      setPreview(await adminTestDataService.previewLoan(form));
    } catch (exception) {
      setPreview(null);
      onError(apiErrorMessage(exception));
    }
  }, [form, onError]);

  useEffect(() => {
    const timer = window.setTimeout(() => void calculate(), 300);
    return () => window.clearTimeout(timer);
  }, [calculate]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    onError("");
    onNotice("");
    try {
      const created = await adminTestDataService.createLoan(form);
      onNotice(
        `Test loan created: ${created.loanName}, EMI ${money(created.monthlyDeduction ?? 0)}, first payroll ${created.firstRecoveryMonth ?? "not active yet"}.`,
      );
      await loadLoans(form.employeeId);
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (loan: EmployeeLoan) => {
    if (
      !window.confirm(
        `Permanently delete test loan #${loan.id} (${loan.loanName}) and its installment/payroll links?`,
      )
    )
      return;
    try {
      await adminTestDataService.hardDelete("LOANS", loan.id, {
        cascade: true,
        confirmation: "DELETE",
        reason: "Backdated loan test cleanup",
      });
      onNotice(
        "Test loan and its dependent test schedule/link rows were permanently deleted.",
      );
      await loadLoans(form.employeeId);
    } catch (exception) {
      onError(apiErrorMessage(exception));
    }
  };

  if (loading) return <LoadingBlock label="Loading loan test lab…" />;

  return (
    <div className="grid gap-6 xl:grid-cols-[440px_1fr]">
      <form className="card p-6" onSubmit={create}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-black">Create Backdated Test Loan</h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose an old request/disbursement date, freeze that date's policy
              version and create the EMI schedule for payroll testing.
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            title="Reset"
            onClick={() =>
              setForm({
                ...blankLoan(),
                employeeId: form.employeeId,
                policyId: form.policyId,
              })
            }
          >
            <RefreshCcw size={16} />
          </button>
        </div>

        <label className="mt-5 block">
          <span className="label">Employee</span>
          <select
            className="select"
            value={form.employeeId}
            onChange={(event) => {
              const employeeId = Number(event.target.value);
              setForm((current) => ({ ...current, employeeId }));
              void loadLoans(employeeId);
            }}
          >
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.employeeCode} - {employee.fullName}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-4 block">
          <span className="label">Loan / advance policy</span>
          <select
            className="select"
            value={form.policyId}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                policyId: Number(event.target.value),
              }))
            }
          >
            {policies.map((policy) => (
              <option key={policy.id} value={policy.id}>
                {policy.name} ({policy.code})
              </option>
            ))}
          </select>
        </label>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label>
            <span className="label">Amount</span>
            <input
              className="input"
              type="number"
              min="1"
              step="0.01"
              value={form.principalAmount}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  principalAmount: Number(event.target.value),
                }))
              }
            />
          </label>
          <label>
            <span className="label">Installments</span>
            <input
              className="input"
              type="number"
              min="1"
              value={form.totalInstallments}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  totalInstallments: Number(event.target.value),
                }))
              }
            />
          </label>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label>
            <span className="label">Request date</span>
            <input
              className="input"
              type="date"
              value={form.requestDate}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  requestDate: event.target.value,
                }))
              }
            />
          </label>
          <label>
            <span className="label">Status</span>
            <select
              className="select"
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value,
                }))
              }
            >
              <option value="REQUESTED">REQUESTED</option>
              <option value="ACTIVE">ACTIVE / approved</option>
            </select>
          </label>
        </div>

        {form.status === "ACTIVE" && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label>
              <span className="label">Issued / disbursed</span>
              <input
                className="input"
                type="date"
                value={form.issuedDate ?? ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    issuedDate: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              <span className="label">First EMI month</span>
              <input
                className="input"
                type="month"
                value={(form.firstRecoveryMonth ?? nextMonth()).slice(0, 7)}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    firstRecoveryMonth: `${event.target.value}-01`,
                  }))
                }
              />
            </label>
          </div>
        )}

        <label className="mt-4 block">
          <span className="label">Test note</span>
          <textarea
            className="input min-h-20"
            value={form.remarks ?? ""}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                remarks: event.target.value,
              }))
            }
          />
        </label>

        {preview && (
          <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <span>Historical policy</span>
              <b className="text-right">V{preview.policyVersionNo}</b>
              <span>Interest</span>
              <b className="text-right">
                {preview.interestType} · {preview.interestRate}%
              </b>
              <span>Fees</span>
              <b className="text-right">{money(preview.totalFeeAmount)}</b>
              <span>Total interest</span>
              <b className="text-right">{money(preview.totalInterestAmount)}</b>
              <span>Total repayable</span>
              <b className="text-right">{money(preview.totalRepayable)}</b>
              <span>Monthly EMI</span>
              <b className="text-right text-violet-700">
                {money(preview.monthlyEmi)}
              </b>
            </div>
            {(preview.customFees ?? []).length > 0 && (
              <div className="mt-3 border-t border-slate-200 pt-3">
                <p className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">
                  Custom fees on historical policy
                </p>
                <div className="space-y-1">
                  {(preview.customFees ?? []).map((fee) => (
                    <div
                      key={fee.name}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span>
                        {fee.name} ·{" "}
                        {fee.recoveryType === "UPFRONT" ? "Upfront" : "In EMI"}
                      </span>
                      <b>{money(fee.calculatedAmount ?? 0)}</b>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          disabled={saving || !preview || !form.employeeId || !form.policyId}
          className="btn-primary mt-5 w-full"
        >
          <HandCoins size={16} />{" "}
          {saving ? "Creating…" : "Create backdated test loan"}
        </button>
      </form>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-black">Employee Loan Test History</h2>
          <p className="mt-1 text-sm text-slate-500">
            Create a loan, generate that month's payroll, verify EMI deduction,
            then permanently delete/reset the test data here.
          </p>
        </div>
        {loans.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No loans for selected employee" />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {loans.map((loan) => (
              <article key={loan.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <b>{loan.loanName}</b>
                    <p className="mt-1 text-xs text-slate-500">
                      #{loan.id} · requested{" "}
                      {shortDate(
                        loan.requestDate ?? loan.requestedAt.slice(0, 10),
                      )}{" "}
                      · policy V{loan.policyVersionNo ?? "Legacy"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-black">
                      {loan.status}
                    </span>
                    <button
                      type="button"
                      className="icon-button text-rose-600"
                      title="Permanently delete test loan"
                      onClick={() => void remove(loan)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                  <div>
                    <span className="text-xs text-slate-400">Principal</span>
                    <p className="font-bold">{money(loan.principalAmount)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">EMI</span>
                    <p className="font-bold">
                      {money(loan.monthlyDeduction ?? 0)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">
                      First recovery
                    </span>
                    <p className="font-bold">
                      {loan.firstRecoveryMonth
                        ? shortDate(loan.firstRecoveryMonth)
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Remaining</span>
                    <p className="font-bold">
                      {money(loan.remainingAmount ?? 0)}
                    </p>
                  </div>
                </div>
                {(loan.customFees ?? []).length > 0 && (
                  <div className="mt-3 rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                      Frozen custom fees
                    </p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {(loan.customFees ?? []).map((fee) => (
                        <div
                          key={fee.name}
                          className="flex justify-between gap-3 text-xs"
                        >
                          <span>
                            {fee.name} ·{" "}
                            {fee.recoveryType === "UPFRONT"
                              ? "Upfront"
                              : "In EMI"}
                          </span>
                          <b>{money(fee.calculatedAmount ?? 0)}</b>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function HistoricalDataEditorLab({
  onError,
  onNotice,
}: {
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const [tables, setTables] = useState<TestTableOption[]>([]);
  const [type, setType] = useState("PROJECTS");
  const [schema, setSchema] = useState<TestTableSchema | null>(null);
  const [records, setRecords] = useState<TestRecordRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<TestRecordRow | null | undefined>(
    undefined,
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [bulkJson, setBulkJson] = useState(
    '[\n  {\n    "example": "value"\n  }\n]',
  );
  const [bulkSaving, setBulkSaving] = useState(false);
  const [recalculatingId, setRecalculatingId] = useState<number | null>(null);

  const loadTables = useCallback(async () => {
    try {
      const result = await adminTestDataService.tables();
      setTables(result);
      if (result.length && !result.some((item) => item.key === type))
        setType(result[0].key);
    } catch (exception) {
      onError(apiErrorMessage(exception));
    }
  }, [onError, type]);

  const load = useCallback(async () => {
    setLoading(true);
    onError("");
    try {
      const [tableSchema, page] = await Promise.all([
        adminTestDataService.schema(type),
        adminTestDataService.records(type, search, 100),
      ]);
      setSchema(tableSchema);
      setRecords(page.records);
    } catch (exception) {
      onError(apiErrorMessage(exception));
      setSchema(null);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [onError, search, type]);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);
  useEffect(() => {
    void load();
  }, [load]);

  const editableColumns = useMemo(
    () => schema?.columns.filter((column) => column.editable) ?? [],
    [schema],
  );

  const openCreate = () => {
    setValues({});
    setEditing(null);
  };

  const openEdit = (row: TestRecordRow) => {
    const next: Record<string, string> = {};
    for (const column of editableColumns) {
      next[column.name] = valueForEditor(row.values[column.name], column);
    }
    setValues(next);
    setEditing(row);
  };

  const save = async () => {
    if (editing === undefined) return;
    setSaving(true);
    onError("");
    onNotice("");
    try {
      const payload: Record<string, unknown> = {};
      for (const column of editableColumns) {
        const value = values[column.name] ?? "";
        if (editing === null && value === "") continue;
        payload[column.name] = value === "" && column.nullable ? null : value;
      }
      if (editing === null) {
        const created = await adminTestDataService.createRecord(type, payload);
        onNotice(
          `Created ${schema?.label ?? type} row ID ${created.id}. Past dates are allowed.`,
        );
      } else {
        await adminTestDataService.updateRecord(type, editing.id, payload);
        onNotice(`Updated ${schema?.label ?? type} row ID ${editing.id}.`);
      }
      setEditing(undefined);
      await load();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const createBulk = async () => {
    setBulkSaving(true);
    onError("");
    onNotice("");
    try {
      const parsed = JSON.parse(bulkJson) as unknown;
      if (
        !Array.isArray(parsed) ||
        !parsed.every(
          (row) => row && typeof row === "object" && !Array.isArray(row),
        )
      ) {
        throw new Error("Bulk JSON must be an array of row objects.");
      }
      const result = await adminTestDataService.bulkCreate(
        type,
        parsed as Record<string, unknown>[],
      );
      onNotice(
        `Bulk create complete: ${result.created} ${schema?.label ?? type} rows created.`,
      );
      await load();
    } catch (exception) {
      onError(
        exception instanceof Error
          ? exception.message
          : apiErrorMessage(exception),
      );
    } finally {
      setBulkSaving(false);
    }
  };

  const recalculatePayroll = async (row: TestRecordRow) => {
    if (
      !window.confirm(
        `Delete payroll run #${row.id}, restore linked test state, and calculate the month again from current attendance/leave/salary data?`,
      )
    )
      return;
    setRecalculatingId(row.id);
    onError("");
    try {
      const result = await adminTestDataService.recalculatePayrollRun(row.id);
      onNotice(
        `Payroll ${result.payMonth} recalculated. New run ID ${result.id}, records ${result.recordCount}.`,
      );
      await load();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setRecalculatingId(null);
    }
  };

  const writable = editableColumns.length > 0;

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <div className="grid gap-3 lg:grid-cols-[280px_1fr_auto_auto]">
          <select
            className="select"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {tables.map((table) => (
              <option key={table.key} value={table.key}>
                {table.label}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="input pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search historical/test rows"
            />
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => void load()}
          >
            <RefreshCcw size={16} />
            Refresh
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!writable}
            onClick={openCreate}
          >
            + Add row
          </button>
        </div>
        {!writable && schema && (
          <p className="mt-3 text-xs font-semibold text-amber-600">
            Direct create/edit is disabled for this security table. Browse and
            permanent delete remain available.
          </p>
        )}
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-black">Bulk add rows</h3>
            <p className="mt-1 text-xs text-slate-500">
              Use for bulk projects, reimbursements, payroll
              adjustments/encashments, performance reviews, leave requests and
              other historical test rows. Use exact database column names.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={!writable || bulkSaving}
            onClick={() => void createBulk()}
          >
            {bulkSaving ? "Creating..." : "Create JSON Rows"}
          </button>
        </div>
        <textarea
          className="input mt-4 min-h-40 font-mono text-xs"
          value={bulkJson}
          onChange={(e) => setBulkJson(e.target.value)}
        />
        {schema && (
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-bold text-violet-600">
              Show writable columns
            </summary>
            <div className="mt-2 flex flex-wrap gap-2">
              {editableColumns.map((c) => (
                <code
                  key={c.name}
                  className="rounded-lg bg-slate-100 px-2 py-1 text-xs dark:bg-slate-900"
                >
                  {c.name}:{c.columnType}
                </code>
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 p-5 dark:border-slate-800">
          <h2 className="font-black">{schema?.label ?? "Historical Data"}</h2>
          <p className="mt-1 text-xs text-slate-500">
            Edit past dates and test values directly. Use Permanent Data Delete
            tab to remove rows and dependencies.
          </p>
        </div>
        {loading ? (
          <LoadingBlock label="Loading historical data..." />
        ) : records.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No records" />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {records.map((row) => (
              <article
                key={row.id}
                className="flex flex-wrap items-start justify-between gap-4 p-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-black">{row.title}</p>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-500 dark:bg-slate-800">
                      ID {row.id}
                    </span>
                  </div>
                  {row.subtitle && (
                    <p className="mt-1 text-xs text-slate-500">
                      {row.subtitle}
                    </p>
                  )}
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-bold text-violet-600">
                      Raw row
                    </summary>
                    <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] text-slate-100">
                      {JSON.stringify(row.values, null, 2)}
                    </pre>
                  </details>
                </div>
                <div className="flex flex-wrap gap-2">
                  {type === "PAYROLL_RUNS" && (
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={recalculatingId === row.id}
                      onClick={() => void recalculatePayroll(row)}
                    >
                      <RefreshCcw size={16} />
                      {recalculatingId === row.id
                        ? "Recalculating..."
                        : "Recalculate"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={!writable}
                    onClick={() => openEdit(row)}
                  >
                    <Pencil size={16} />
                    Edit
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {editing !== undefined && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-950">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">
                  {editing === null
                    ? `Add ${schema?.label ?? "row"}`
                    : `Edit ${schema?.label ?? "row"} #${editing.id}`}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Historical dates are allowed in this ADMIN test-only editor.
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setEditing(undefined)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {editableColumns.map((column) => (
                <DynamicTestField
                  key={column.name}
                  column={column}
                  value={values[column.name] ?? ""}
                  onChange={(value) =>
                    setValues((current) => ({
                      ...current,
                      [column.name]: value,
                    }))
                  }
                />
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditing(undefined)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={saving}
                onClick={() => void save()}
              >
                <Save size={16} />
                {saving ? "Saving..." : "Save Test Row"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DynamicTestField({
  column,
  value,
  onChange,
}: {
  column: TestColumnOption;
  value: string;
  onChange: (value: string) => void;
}) {
  const type = testInputType(column);
  return (
    <div className={column.dataType.includes("text") ? "md:col-span-2" : ""}>
      <label className="label">
        {column.name}
        {column.nullable ? "" : " *"}
      </label>
      {column.dataType.includes("text") || column.dataType === "json" ? (
        <textarea
          className="input min-h-24 font-mono text-xs"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className="input"
          type={type}
          step={type === "number" ? "any" : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <p className="mt-1 text-[10px] font-semibold text-slate-400">
        {column.columnType}
        {column.nullable ? " · nullable" : ""}
      </p>
    </div>
  );
}

function testInputType(column: TestColumnOption) {
  if (column.dataType === "date") return "date";
  if (["datetime", "timestamp"].includes(column.dataType))
    return "datetime-local";
  if (
    [
      "int",
      "integer",
      "bigint",
      "smallint",
      "tinyint",
      "decimal",
      "numeric",
      "float",
      "double",
    ].includes(column.dataType)
  )
    return "number";
  return "text";
}

function valueForEditor(value: unknown, column: TestColumnOption) {
  if (value == null) return "";
  const text = String(value);
  if (["datetime", "timestamp"].includes(column.dataType))
    return text.replace(" ", "T").slice(0, 16);
  return text;
}

function DataDeleteLab({
  onError,
  onNotice,
}: {
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}) {
  const [tables, setTables] = useState<TestTableOption[]>([]);
  const [type, setType] = useState("EMPLOYEES");
  const [search, setSearch] = useState("");
  const [records, setRecords] = useState<TestRecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<TestRecordRow | null>(null);
  const [preview, setPreview] = useState<TestDeletePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [reason, setReason] = useState("Testing / incorrect data");
  const [cascade, setCascade] = useState(true);
  const [deleting, setDeleting] = useState(false);

  const loadTables = useCallback(async () => {
    try {
      const rows = await adminTestDataService.tables();
      setTables(rows);
      if (rows.length && !rows.some((row) => row.key === type)) {
        setType(rows[0].key);
      }
    } catch (exception) {
      onError(apiErrorMessage(exception));
    }
  }, [onError, type]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    onError("");
    try {
      const page = await adminTestDataService.records(type, search, 50);
      setRecords(page.records);
    } catch (exception) {
      onError(apiErrorMessage(exception));
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [onError, search, type]);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const openDelete = async (row: TestRecordRow) => {
    setSelected(row);
    setPreview(null);
    setConfirmText("");
    setPreviewLoading(true);
    onError("");
    try {
      setPreview(await adminTestDataService.dependencies(type, row.id));
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setPreviewLoading(false);
    }
  };

  const performDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    onError("");
    onNotice("");
    try {
      const result = await adminTestDataService.hardDelete(type, selected.id, {
        cascade,
        confirmation: confirmText,
        reason,
      });
      onNotice(
        `${result.message} Deleted rows: ${result.deletedRows}. Cleared references: ${result.nulledReferences}.`,
      );
      setSelected(null);
      setPreview(null);
      setConfirmText("");
      await loadRecords();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-slate-200 p-5 dark:border-slate-800">
        <div className="grid gap-3 lg:grid-cols-[280px_1fr_auto]">
          <select
            className="select"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {tables.map((table) => (
              <option key={table.key} value={table.key}>
                {table.label}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="input pl-10"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search current test data..."
            />
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => void loadRecords()}
          >
            <RefreshCcw size={16} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading test records..." />
      ) : records.length === 0 ? (
        <div className="p-6">
          <EmptyState
            title="No records"
            description="No rows match this test-data selection."
          />
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {records.map((row) => (
            <article
              key={row.id}
              className="flex flex-wrap items-start justify-between gap-4 p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-black">{row.title}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-500 dark:bg-slate-800">
                    ID {row.id}
                  </span>
                </div>
                {row.subtitle && (
                  <p className="mt-1 text-xs text-slate-500">{row.subtitle}</p>
                )}
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-bold text-violet-600">
                    View raw row
                  </summary>
                  <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {Object.entries(row.values).map(([key, value]) => (
                      <div
                        key={key}
                        className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900"
                      >
                        <p className="font-black text-slate-400">{key}</p>
                        <p className="mt-1 break-all font-semibold">
                          {formatRaw(value)}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
              </div>
              <button
                type="button"
                className="btn-secondary text-rose-600"
                onClick={() => void openDelete(row)}
              >
                <Trash2 size={16} /> Permanent Delete
              </button>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-950">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-rose-700">
                  Permanent Delete
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selected.title} · ID {selected.id}
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setSelected(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-200">
              This is a real database delete for testing. Cascade mode deletes
              owned dependent rows. For PAID/LOCKED payrolls, the backend first
              restores linked reimbursements/encashments and reverses paid loan
              EMI state before deleting the payroll. Nullable manager/approval
              references are cleared instead of deleting unrelated parent data.
            </div>

            <h3 className="mt-5 font-black">Linked data preview</h3>
            {previewLoading ? (
              <LoadingBlock label="Checking dependencies..." />
            ) : preview?.dependencies.length ? (
              <div className="mt-3 space-y-2">
                {preview.dependencies.map((item) => (
                  <div
                    key={`${item.tableName}-${item.columnName}`}
                    className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-900"
                  >
                    <div>
                      <p className="font-bold">{item.tableName}</p>
                      <p className="text-xs text-slate-500">
                        {item.columnName} · {item.handling}
                      </p>
                    </div>
                    <span className="font-black">{item.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                No direct linked rows found.
              </p>
            )}

            <label className="mt-5 flex items-start gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4"
                checked={cascade}
                onChange={(event) => setCascade(event.target.checked)}
              />
              <span>
                <strong className="block text-sm">
                  Cascade test-data delete
                </strong>
                <span className="text-xs text-slate-500">
                  Delete owned linked rows first. Required for payroll deletion,
                  including PAID and LOCKED test payrolls.
                </span>
              </span>
            </label>

            <label className="label mt-5">Reason</label>
            <input
              className="input"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />

            <label className="label mt-4">Type DELETE to confirm</label>
            <input
              className="input"
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder="DELETE"
            />

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSelected(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary bg-rose-600 hover:bg-rose-700"
                disabled={
                  deleting || confirmText.trim().toUpperCase() !== "DELETE"
                }
                onClick={() => void performDelete()}
              >
                <Trash2 size={16} />{" "}
                {deleting ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function needsTimes(status: string) {
  return !["ABSENT", "ON_LEAVE"].includes(status.toUpperCase());
}

function timeFromIso(value?: string | null) {
  if (!value) return "";
  const match = value.match(/T(\d{2}:\d{2})/);
  return match?.[1] ?? "";
}

function formatTime(value?: string | null) {
  if (!value) return "—";
  const match = value.match(/T(\d{2}:\d{2})/);
  return match?.[1] ?? value;
}

function formatRaw(value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
