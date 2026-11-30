import {
  Download,
  History,
  Clock3,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  Plus,
  Edit3,
  SlidersHorizontal,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AttendanceExportDialog } from "../components/AttendanceExportDialog";
import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { useSelectedCompany } from "../context/SelectedCompany";
import { reportAccessService } from "../services/reportAccessService";
import type { AttendanceExportFilters } from "../services/reportService";
import { EmployeePicker } from "../components/EmployeePicker";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { attendanceService } from "../services/attendanceService";
import { departmentService } from "../services/departmentService";
import type {
  Attendance,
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
  "LEAVE",
  "PAID_LEAVE",
  "UNPAID_LEAVE",
  "WFH",
  "ON_DUTY",
  "HOLIDAY",
  "WEEKLY_OFF",
  "LOP",
  "NOT_MARKED",
];

function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return localDate(date);
}
function todayDate() { return localDate(); }
function monthStart() { return shiftDate(todayDate(), -29); }

export default function AttendancePage() {
  const { user } = useAuth();
  const company = useSelectedCompany();
  const { navigation } = useWorkspaceAccess();
  const [exportAllowed, setExportAllowed] = useState(false);
  const [exportRequest, setExportRequest] = useState<{filters: AttendanceExportFilters; count: number; company: string | undefined} | null>(null);
  useEffect(() => {
    let active = true;
    setExportAllowed(false);
    if (!navigation?.enabledModules.includes("REPORTS") || !navigation.permissions["ATTENDANCE.VIEW"] || !["ADMIN", "HR"].includes(navigation.role)) return;
    void reportAccessService.mine().then(items=>{if(active) setExportAllowed(items.some(item=>item.report==="ATTENDANCE" && item.view && item.export));}).catch(()=>{if(active)setExportAllowed(false);});
    return ()=>{active=false;};
  }, [navigation, company?.slug]);
  useEffect(()=>{setExportRequest(null);},[company?.slug]);

  const canUseSelfService = Boolean(user?.employeeId);

  const canSeeToday = user?.role !== "EMPLOYEE";

  const canSeeHistory = user?.role === "ADMIN" || user?.role === "HR";

  const canMaintainAttendance = canSeeHistory;

  const [mode, setMode] = useState<AttendanceMode>(
    canSeeToday ? "today" : "mine",
  );

  const [data, setData] = useState<Attendance[]>([]);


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
  const [showFilters, setShowFilters] = useState(false);
  const [allTime, setAllTime] = useState(false);
  const [query, setQuery] = useState("");
  const [todayStatus, setTodayStatus] = useState("ALL");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const [edit, setEdit] = useState<{employeeId:number; date:string; checkIn:string; checkOut:string; status:string; remarks:string} | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const filtered = data.filter(r => (mode === "history" || (!query || `${r.employeeName} ${r.employeeCode} ${r.departmentName ?? ""}`.toLowerCase().includes(query.toLowerCase()))) && (mode !== "today" || todayStatus === "ALL" || r.status === todayStatus));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const currentPage = Math.min(page, pages-1);
  const visible = filtered.slice(currentPage * size, (currentPage+1)*size);
  const openEdit = (row?: Attendance) => {
    setEditError("");
    setEdit({employeeId:row?.employeeId ?? 0,date:row?.attendanceDate ?? todayDate(),checkIn:row?.checkIn?.slice(11,16) ?? "",checkOut:row?.checkOut?.slice(11,16) ?? "",status:row && row.status !== "NOT_MARKED" ? row.status : "PRESENT",remarks:row?.remarks ?? ""});
  };
  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!edit || !edit.employeeId) return;
    setSaving(true); setEditError("");
    try {
      await attendanceService.correct(edit.employeeId,{date:edit.date,status:edit.status,remarks:edit.remarks,checkIn:edit.checkIn ? `${edit.date}T${edit.checkIn}:00` : null,checkOut:edit.checkOut ? `${edit.date}T${edit.checkOut}:00` : null});
      setEdit(null); await load();
    } catch(e) {setEditError(apiErrorMessage(e));} finally {setSaving(false);}
  };
  const moveWindow = (direction: number) => {
    setFilters(f => {
      const to = direction < 0 ? shiftDate(f.from,-1) : [todayDate(),shiftDate(f.to,30)].sort()[0];
      return {...f,from:shiftDate(to,-29),to};
    });
  };
  useEffect(() => {setPage(0);}, [mode, data, query, todayStatus, size]);

  useEffect(() => {
    if (!canSeeHistory) return;

    departmentService
      .list()
      .then(setDepartments)
      .catch((exception) => setError(apiErrorMessage(exception)));
  }, [canSeeHistory]);

  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    setMessage("");
    setData([]);

    try {
      if (mode === "mine") {
        const records = await attendanceService.mine(filters.from, filters.to);

        if (id === requestId.current) setData(records);
        return;
      }

      if (mode === "today") {
        const records = canSeeHistory
          ? (await attendanceService.history({from:todayDate(),to:todayDate()})).records
          : await attendanceService.today();

        if (id === requestId.current) setData(records);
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

      if (id === requestId.current) setData(result.records);
    } catch (exception) {
      if (id === requestId.current) setError(apiErrorMessage(exception));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [
    filters.departmentId,
    filters.from,
    filters.search,
    filters.status,
    filters.to,
    historyEmployee?.id,
    canSeeHistory,
    mode,
  ]);

  useEffect(() => {
    void load();
    return () => {requestId.current++;};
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
      await load();
      setMessage("Attendance record deleted.");
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  return (
    <div className="page-shell min-w-0">
      <PageHeader
        title={mode === "mine" ? "My Attendance" : "Attendance"}
        description={mode === "history" ? "Browse previous attendance records." : "Check-in/out and attendance overview."}
        actions={
          <>

            {canUseSelfService && canSeeToday && (
              <button type="button" className="btn-secondary" onClick={() => {setMode(mode === "mine" ? "today" : "mine"); setPage(0);}}>
                <Clock3 size={16}/>{mode === "mine" ? "Today's Attendance" : "My Attendance"}
              </button>
            )}
            {exportAllowed && canSeeHistory && mode !== "mine" && <button type="button" className="btn-secondary" disabled={loading || Boolean(error) || !filtered.length} onClick={()=>setExportRequest({company:company?.slug,count:filtered.length,filters:mode==="today"?{attendanceView:"today",from:todayDate(),to:todayDate(),status:todayStatus==="ALL"?undefined:todayStatus,search:query||undefined}:{attendanceView:"history",from:filters.from,to:filters.to,departmentId:filters.departmentId?Number(filters.departmentId):undefined,employeeId:historyEmployee?.id,status:filters.status==="ALL"?undefined:filters.status,search:filters.search.trim()||undefined}})}><Download size={16}/>Export</button>}
            {canMaintainAttendance && <button className="btn-primary" onClick={() => openEdit()}><Plus size={16}/>Add Attendance</button>}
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

      <ErrorAlert message={error} />

      {message && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      )}

      {canSeeHistory && mode !== "mine" && <div className="mb-4 flex gap-2 border-b border-slate-200 dark:border-slate-700" role="group" aria-label="Attendance view">{(["today","history"] as const).map(tab=><button key={tab} type="button" aria-pressed={mode===tab} className={`px-4 py-2 text-sm font-semibold border-b-2 ${mode===tab?"border-violet-600 text-violet-600":"border-transparent text-slate-500"}`} onClick={()=>{setMode(tab);setPage(0);setFilters(f=>({...f,from:monthStart(),to:todayDate()}));setAllTime(false);setShowFilters(false);}}>{tab==="today"?"Today":"History"}</button>)}</div>}
      {mode === "history" && <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-500">{filters.from} – {filters.to}</span>
        <button className="btn-secondary" onClick={() => setShowFilters(v => !v)}><SlidersHorizontal size={15}/>Filters</button>
        {allTime && <><button className="btn-secondary" onClick={() => moveWindow(-1)}>Older 30 days</button><button className="btn-secondary" disabled={filters.to >= todayDate()} onClick={() => moveWindow(1)}>Newer 30 days</button></>}
      </div>}
      {mode === "history" && canSeeHistory && showFilters && (
        <><div className="mb-3 flex gap-2"><button className="btn-secondary" onClick={() => {setAllTime(false);setFilters(f=>({...f,from:monthStart(),to:todayDate()}));}}>Last 30 days</button><button className="btn-secondary" onClick={() => {setAllTime(true);setFilters(f=>({...f,from:monthStart(),to:todayDate()}));}}>All time (browse by month)</button></div><HistoryFilters
          filters={filters}
          setFilters={setFilters}
          departments={departments}
          employee={historyEmployee}
          setEmployee={setHistoryEmployee}
          load={load}
        /></>
      )}

      {mode === "today" && !loading && !error && <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-8">
        {[["Total shown",data.length],["Present",data.filter(r=>["PRESENT","LATE"].includes(r.status)).length],["Absent",data.filter(r=>["ABSENT","LOP"].includes(r.status)).length],["Leave",data.filter(r=>["LEAVE","PAID_LEAVE","UNPAID_LEAVE"].includes(r.status)).length],["Late",data.filter(r=>r.status==="LATE").length],["Unmarked",data.filter(r=>r.status==="NOT_MARKED").length],["Weekly off",data.filter(r=>r.status==="WEEKLY_OFF").length],["Holiday",data.filter(r=>r.status==="HOLIDAY").length]].map(([label,value])=><div key={label} className="card flex min-h-[65px] flex-col justify-center rounded-lg px-3 py-2"><div className="text-xs text-slate-500">{label}</div><div className="text-lg font-bold">{value}</div></div>)}
      </div>}
      {mode === "today" && <div className="mb-3 flex flex-wrap items-center gap-2"><input className="input !w-auto min-w-[180px] flex-1" aria-label="Search attendance" placeholder="Search name, code or department" value={query} onChange={e=>setQuery(e.target.value)}/><select className="select !w-auto min-w-[130px]" aria-label="Attendance status" value={todayStatus} onChange={e=>setTodayStatus(e.target.value)}>{attendanceStatuses.map(s=><option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select></div>}


      {loading ? (
        <LoadingBlock label="Loading attendance…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No attendance records"
          description="No attendance rows matched the selected filters."
        />
      ) : (
        <div className="table-shell min-w-0 max-w-full">
          <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[1000px] border-separate border-spacing-0 text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-3 py-2.5">Employee</th>
                <th className="px-3 py-2.5">Department</th>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Check in</th>
                <th className="px-3 py-2.5">Check out</th>
                <th className="px-3 py-2.5">Working hours</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Remarks</th>
                {canMaintainAttendance && mode !== "mine" && (
                  <th className="sticky right-0 z-10 min-w-[100px] bg-slate-50 px-3 py-2.5 text-center dark:bg-slate-900">Actions</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {visible.map((attendance, index) => (
                <tr
                  key={
                    attendance.id ??
                    `${attendance.employeeId}-${attendance.attendanceDate}-${attendance.status}-${index}`
                  }
                  className="transition hover:bg-slate-50/70"
                >
                  <td className="px-3 py-2.5">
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

                  <td className="px-3 py-2.5 text-slate-600">
                    {attendance.departmentName || "—"}
                  </td>

                  <td className="px-3 py-2.5 text-slate-600">
                    {shortDate(attendance.attendanceDate)}
                  </td>

                  <td className="px-3 py-2.5 text-slate-600">
                    {formatTime(attendance.checkIn)}
                  </td>

                  <td className="px-3 py-2.5 text-slate-600">
                    {formatTime(attendance.checkOut)}
                  </td>

                  <td className="px-3 py-2.5 text-slate-600">
                    {formatMinutes(attendance.workingMinutes)}
                  </td>

                  <td className="px-3 py-2.5">
                    <StatusBadge status={attendance.status} />
                  </td>

                  <td className="max-w-[280px] px-3 py-2.5 text-slate-600">
                    {attendance.remarks || "—"}
                  </td>

                  {canMaintainAttendance && mode !== "mine" && (
                    <td className="sticky right-0 z-[1] min-w-[100px] bg-white px-3 py-2.5 shadow-[-3px_0_6px_rgba(15,23,42,0.04)] dark:bg-slate-900">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button type="button" className="icon-button !h-8 !w-8" title="Edit attendance" aria-label="Edit attendance" onClick={() => openEdit(attendance)}>
                          <Edit3 size={14} />
                        </button>
                        {attendance.id && (
                          <button type="button" className="icon-button !h-8 !w-8 text-rose-600" title="Delete attendance" aria-label="Delete attendance" onClick={() => void deleteAttendance(attendance)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-slate-500">Showing {currentPage * size + 1}–{Math.min((currentPage + 1) * size, filtered.length)} of {filtered.length} records</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <select aria-label="Rows per page" className="select !w-auto" value={size} onChange={e => setSize(Number(e.target.value))}>
              {[10,25,50,100].map(n => <option key={n} value={n}>{n} / page</option>)}
            </select>
            <button type="button" className="icon-button" title="First page" aria-label="First page" disabled={currentPage === 0} onClick={() => setPage(0)}><ChevronsLeft size={16}/></button>
            <button type="button" className="icon-button" title="Previous page" aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16}/></button>
            <span className="px-2">{currentPage + 1} / {pages}</span>
            <button type="button" className="icon-button" title="Next page" aria-label="Next page" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16}/></button>
            <button type="button" className="icon-button" title="Last page" aria-label="Last page" disabled={currentPage + 1 >= pages} onClick={() => setPage(pages - 1)}><ChevronsRight size={16}/></button>
          </div>
        </div>
      )}
      {exportRequest && exportRequest.company===company?.slug && <AttendanceExportDialog filters={exportRequest.filters} count={exportRequest.count} onClose={()=>setExportRequest(null)}/>}
      {edit && <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-4"><form role="dialog" aria-modal="true" aria-label="Add or edit attendance" className="card max-h-[90vh] w-full max-w-xl overflow-y-auto p-5" onSubmit={saveEdit}>
        <h2 className="section-title mb-3">Add / Edit Attendance</h2><ErrorAlert message={editError}/>
        <EmployeePicker value={edit.employeeId || null} onChange={e=>setEdit(v=>v?{...v,employeeId:e?.id??0}:v)}/>
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><label>Date<input required className="input" type="date" value={edit.date} onChange={e=>setEdit({...edit,date:e.target.value})}/></label><label>Status<select className="select" value={edit.status} onChange={e=>setEdit({...edit,status:e.target.value})}>{attendanceStatuses.filter(s=>!["ALL","NOT_MARKED"].includes(s)).map(s=><option key={s}>{s}</option>)}</select></label><label>Check in<input className="input" type="time" value={edit.checkIn} onChange={e=>setEdit({...edit,checkIn:e.target.value})}/></label><label>Check out<input className="input" type="time" value={edit.checkOut} onChange={e=>setEdit({...edit,checkOut:e.target.value})}/></label></div>
        <label className="mt-3 block">Reason / remarks<textarea required className="input" value={edit.remarks} onChange={e=>setEdit({...edit,remarks:e.target.value})}/></label><div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-secondary" disabled={saving} onClick={()=>setEdit(null)}>Cancel</button><button className="btn-primary" disabled={saving||!edit.employeeId}>Save attendance</button></div>
      </form></div>}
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