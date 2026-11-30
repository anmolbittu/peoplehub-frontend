import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  Upload,
  GripVertical,
  ChevronUp,
  X,
  ChevronDown,
  Archive,
  ArchiveRestore,
  Download,
  Edit3,
  KeyRound,
  EyeOff,
  Copy,
  Eye,
  Filter,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UsersRound,
} from "lucide-react";

import { Link, useSearchParams } from "react-router-dom";

import { Avatar } from "../components/Avatar";
import { EmployeeStatusDialog } from "../components/EmployeeStatusDialog";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";

import { useAuth } from "../context/AuthContext";
import { getSelectedCompanySlug, useSelectedCompany } from "../context/SelectedCompany";

import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { designationService } from "../services/designationService";
import { employeeService, type EmployeeFilters } from "../services/employeeService";
import {
  employeeDraftService,
  type EmployeeDraft,
  type DraftSection,
} from "../services/employeeDraftService";
import { downloadEmployeeWorkbook } from "../services/reportService";
import { reportAccessService } from "../services/reportAccessService";
import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { shiftService } from "../services/shiftService";

import type {
  Department,
  Designation,
  Employee,
  ManagerOption,
  PageResponse,
  Shift,
} from "../types";

// Keep the registration labels in the same order as EmployeeFormPage.
const draftTabs: { value: DraftSection; label: string }[] = [
  { value: "PERSONAL", label: "Personal Info" },
  { value: "CONTACT", label: "Contact Info" },
  { value: "WORK", label: "Work Info" },
  { value: "BANK", label: "Bank Info" },
  { value: "PF_TAX", label: "PF / ESI / PT" },
  { value: "SALARY", label: "Salary & CTC" },
  { value: "PREVIOUS_TAX", label: "Previous Income" },
  { value: "DOCUMENTS", label: "Documents" },
];

function nextDraftSection(draft: EmployeeDraft): DraftSection {
  const completed = new Set(draft.completedSections);
  if (!completed.has(draft.section)) return draft.section;
  const index = draftTabs.findIndex((tab) => tab.value === draft.section);
  const remaining = [
    ...draftTabs.slice(index + 1),
    ...draftTabs.slice(0, index + 1),
  ];
  return (
    remaining.find((tab) => !completed.has(tab.value))?.value ?? draft.section
  );
}

function draftEmployeeLabel(draft: EmployeeDraft): string {
  const data = draft.payload?.form as
    | {
        firstName?: string;
        middleName?: string;
        lastName?: string;
        employeeCode?: string;
      }
    | undefined;
  return (
    [data?.firstName, data?.middleName, data?.lastName]
      .map((part) => part?.trim() ?? "")
      .filter(Boolean)
      .join(" ") ||
    data?.employeeCode?.trim() ||
    "Unnamed employee"
  );
}

const lifecycleStatuses = [
  "",
  "ACTIVE",
  "DEACTIVATED",
  "RESIGNED",
  "TERMINATED",
];

export default function EmployeesPage() {
  const { user } = useAuth();
  const company = useSelectedCompany();
  return <EmployeesDirectory key={`${user?.id ?? "guest"}:${company?.slug ?? window.location.hostname}`} />;
}

const PAGE_SIZE = 20;
const MAX_SELECTION = 1000;
type Selection = Record<number, { id: number; code: string; name: string; archived: boolean }>;
function entry(employee: Employee) {
  return { id: employee.id, code: employee.employeeCode, name: employee.fullName, archived: Boolean(employee.archived) };
}

function EmployeesDirectory() {
  const { user, accountScope } = useAuth();
  const selectedCompany = useSelectedCompany();
  const { navigation } = useWorkspaceAccess();
  const effectiveRole = navigation?.role ?? (accountScope?.platformAdmin && selectedCompany ? "ADMIN" : user?.role);

  const [searchParams, setSearchParams] = useSearchParams();

  const live = (code: string) => navigation?.permissions[code] === true;
  const canManageDrafts = effectiveRole === "ADMIN" || effectiveRole === "HR";
  const canCreate = canManageDrafts && live("EMPLOYEES.CREATE");

  const canManageStatus = canManageDrafts && live("EMPLOYEES.EDIT");

  const canEdit = canManageStatus;

  const canArchive = effectiveRole === "ADMIN" && live("EMPLOYEES.DELETE");
  const canRestore = canArchive && canEdit;
  const [reportExportGranted, setReportExportGranted] = useState(false);
  const [extraExportGrants, setExtraExportGrants] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    setReportExportGranted(false);
    setExtraExportGrants([]);
    if (!canManageDrafts || !navigation?.enabledModules.includes("REPORTS")) return;
    void reportAccessService.mine().then(items => {
      if (active) { setReportExportGranted(items.some(item => item.report === "EMPLOYEES" && item.view && item.export)); setExtraExportGrants(items.filter(item=>item.view && item.export).map(item=>item.report)); }
    }).catch(() => { if (active) setReportExportGranted(false); });
    return () => { active = false; };
  }, [canManageDrafts, navigation]);
  const canExport = canManageDrafts && reportExportGranted && live("EMPLOYEES.VIEW");
  const canSelect = canArchive || canExport;
  const [selection, setSelection] = useState<Selection>({});
  const [applied, setApplied] = useState<EmployeeFilters>({ search: searchParams.get("search") ?? "" });
  const [actionOpen, setActionOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resultMessage, setResultMessage] = useState("");
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);
  const [pendingAction, setPendingAction] = useState<"archive" | "unarchive" | null>(null);
  const [pendingRows, setPendingRows] = useState<Selection>({});
  const requestSequence = useRef(0);
  const companySlug = selectedCompany?.slug ?? null;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const sameCompany = () => mounted.current && getSelectedCompanySlug() === companySlug;

  const [drafts, setDrafts] = useState<EmployeeDraft[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftError, setDraftError] = useState("");
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);

  const loadDrafts = useCallback(async () => {
    if (!canManageDrafts) {
      setDrafts([]);
      return;
    }
    setDraftsLoading(true);
    setDraftError("");
    try {
      setDrafts(await employeeDraftService.list());
    } catch (exception) {
      setDraftError(apiErrorMessage(exception));
    } finally {
      setDraftsLoading(false);
    }
  }, [canManageDrafts, selectedCompany?.slug]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  const deleteDraft = async (draft: EmployeeDraft) => {
    if (
      !window.confirm(
        `Delete the unfinished registration for ${draftEmployeeLabel(draft)}? This cannot be undone.`,
      )
    )
      return;
    setDeletingDraftId(draft.id);
    setDraftError("");
    try {
      await employeeDraftService.remove(draft.id);
      setDrafts((existing) => existing.filter((item) => item.id !== draft.id));
    } catch (exception) {
      setDraftError(apiErrorMessage(exception));
    } finally {
      setDeletingDraftId(null);
    }
  };

  const [data, setData] = useState<PageResponse<Employee> | null>(null);

  const [search, setSearch] = useState(searchParams.get("search") ?? "");

  const [status, setStatus] = useState("");

  const [departmentId, setDepartmentId] = useState<number | null>(null);

  const [designationId, setDesignationId] = useState<number | null>(null);

  const [managerId, setManagerId] = useState<number | null>(null);

  const [shiftId, setShiftId] = useState<number | null>(null);


  const visibleDrafts = useMemo(() => {
    if (!canManageDrafts || (applied.status && applied.status !== "DRAFT")) return [];
    return drafts.filter((draft) => {
      const form = (draft.payload?.form ?? {}) as Record<string, unknown>;
      const text = [draftEmployeeLabel(draft), draft.id, form.employeeCode, form.officialEmail].join(" ").toLowerCase();
      return text.includes((applied.search ?? "").trim().toLowerCase()) &&
        (!applied.departmentId || Number(form.departmentId) === applied.departmentId) &&
        (!applied.designationId || Number(form.designationId) === applied.designationId) &&
        (!applied.managerId || Number(form.managerId) === applied.managerId) &&
        (!applied.shiftId || Number(form.shiftId) === applied.shiftId);
    });
  }, [drafts, canManageDrafts, applied]);

  const [departments, setDepartments] = useState<Department[]>([]);

  const [designations, setDesignations] = useState<Designation[]>([]);

  const [managers, setManagers] = useState<ManagerOption[]>([]);

  const [shifts, setShifts] = useState<Shift[]>([]);


  const [filtersOpen, setFiltersOpen] = useState(false);

  const [issuedCredential, setIssuedCredential] = useState<{
    loginEmail: string;
    temporaryPassword: string;
  } | null>(null);
  const [revealCredential, setRevealCredential] = useState(false);
  const [resettingEmployee, setResettingEmployee] = useState<number | null>(
    null,
  );
  const resetPassword = async (employee: Employee) => {
    if (
      !window.confirm(
        `Replace the current login password for ${employee.fullName}? You must hand over the NEW temporary password securely.`,
      )
    )
      return;
    setResettingEmployee(employee.id);
    setIssuedCredential(null);
    setError("");
    try {
      setIssuedCredential(
        await employeeService.issueTemporaryPassword(employee.id),
      );
      setRevealCredential(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setResettingEmployee(null);
    }
  };

  const [statusEmployee, setStatusEmployee] = useState<Employee | null>(null);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);

  const filterCount = useMemo(
    () =>
      [status, departmentId, designationId, managerId, shiftId].filter(
        Boolean,
      ).length,
    [status, departmentId, designationId, managerId, shiftId],
  );

  const fetchPage = useCallback(async (filters: EmployeeFilters, page: number) => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      if (filters.status === "DRAFT") {
        setData({content: [], page: 0, size: PAGE_SIZE, totalElements: 0, totalPages: 0, first: true, last: true});
        return;
      }
      const response = await employeeService.list({ ...filters, page, size: PAGE_SIZE });
      if (sequence === requestSequence.current) setData(response);
    } catch (exception) {
      if (sequence === requestSequence.current) { setError(apiErrorMessage(exception)); setData(null); setSelection({}); }
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, []);

  const load = async () => {
    const filters = { search: search.trim(), status, departmentId, designationId, managerId, shiftId };
    setApplied(filters);
    setSelection({});
    setSearchParams(filters.search ? { search: filters.search } : {});
    await fetchPage(filters, 0);
  };

  const reload = async () => { setSelection({}); await fetchPage(applied, 0); };

  useEffect(() => {
    void Promise.all([
      departmentService.list(),
      designationService.list(),
      employeeService.managers(),
      shiftService.list(),
    ])
      .then(
        ([
          departmentsResponse,
          designationsResponse,
          managersResponse,
          shiftsResponse,
        ]) => {
          setDepartments(departmentsResponse);
          setDesignations(designationsResponse);
          setManagers(managersResponse);
          setShifts(shiftsResponse);
        },
      )
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void fetchPage({ search: searchParams.get("search") ?? "" }, 0);
    // One initial request per mounted company directory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchPage]);

  const clearFilters = async () => {
    setStatus(""); setDepartmentId(null); setDesignationId(null); setManagerId(null); setShiftId(null);
    const filters = { search: search.trim() };
    setApplied(filters); setSelection({});
    await fetchPage(filters, 0);
  };

  const unapplied = search.trim() !== (applied.search ?? "") || status !== (applied.status ?? "") || departmentId !== (applied.departmentId ?? null) || designationId !== (applied.designationId ?? null) || managerId !== (applied.managerId ?? null) || shiftId !== (applied.shiftId ?? null);
  useEffect(() => { if (unapplied) { setSelection({}); setActionOpen(false); } }, [unapplied]);
  const pageRows = applied.status === "DRAFT" ? [] : data?.content ?? [];
  const selectedRows = Object.values(selection);
  const pageSelected = pageRows.length > 0 && pageRows.every(row => Boolean(selection[row.id]));
  const togglePage = (checked: boolean) => {
    setSelection(old => {
      const next = { ...old };
      for (const row of pageRows) { if (checked) next[row.id] = entry(row); else delete next[row.id]; }
      return next;
    });
  };
  const selectAllMatching = async () => {
    if (!data || data.totalElements > MAX_SELECTION) {
      setError(`Select at most ${MAX_SELECTION} employees at a time. Narrow the filters.`); return;
    }
    setBusy(true); setError("");
    try {
      const next: Selection = {};
      let page = 0;
      const expected = data.totalElements;
      do {
        if (!sameCompany()) throw new Error("Company changed; selection cancelled.");
        const batch = await employeeService.list({ ...applied, page, size: 100 });
        if (!sameCompany()) throw new Error("Company changed; selection cancelled.");
        if (batch.totalElements !== expected || batch.totalElements > MAX_SELECTION) throw new Error("Employee list changed. Refresh and try again.");
        batch.content.forEach(row => { next[row.id] = entry(row); });
        if (batch.last || !batch.content.length) break;
        page++;
        if (page >= 10) throw new Error("Selection limit reached. Narrow the filters.");
      } while (true);
      if (Object.keys(next).length !== expected) throw new Error("Employee list changed. Refresh and try again.");
      setSelection(next);
    } catch (e) { setError(apiErrorMessage(e)); }
    finally { setBusy(false); }
  };
  const confirmBulk = (operation: "archive" | "unarchive", rows: Selection = selection) => {
    setActionOpen(false);
    const eligible = Object.fromEntries(Object.values(rows).filter(row => operation === "archive" ? !row.archived : row.archived).map(row => [row.id, row]));
    if (!Object.keys(eligible).length) { setError("No eligible employees selected."); return; }
    if (Object.keys(eligible).length > MAX_SELECTION) { setError(`Select at most ${MAX_SELECTION} employees.`); return; }
    setPendingRows(eligible); setPendingAction(operation);
  };
  const executeBulk = async () => {
    if (!pendingAction || busy || unapplied || (pendingAction === "archive" ? !canArchive : !canRestore)) return;
    setBusy(true); setError(""); setBulkErrors([]); setResultMessage("");
    const rows = Object.values(pendingRows);
    const failures: string[] = []; let completed = 0;
    try {
      for (const row of rows) {
        if (!sameCompany()) { failures.push("Company changed. Remaining actions stopped."); break; }
        try {
          if (pendingAction === "archive") await employeeService.archive(row.id);
          else await employeeService.unarchive(row.id);
          completed++;
        } catch (e) { failures.push(`${row.code}: ${apiErrorMessage(e)}`); }
      }
      setResultMessage(`${completed} of ${rows.length} employee(s) ${pendingAction === "archive" ? "archived" : "restored"}. ${rows.length-completed} not completed.`);
      setBulkErrors(failures);
      if (sameCompany()) await reload();
    } finally { setPendingAction(null); setPendingRows({}); setBusy(false); }
  };
  const directoryColumns = [
    ["employee_code","Employee Code"],["first_name","First Name"],["last_name","Last Name"],
    ["employee","Employee Name"],["department","Department"],["designation","Designation"],
    ["job_role","Job Role"],["official_email","Official Email"],["phone","Phone"],
    ["manager","Reporting Manager"],["shift","Shift"],["joining_date","Joining Date"],
    ["employment_type","Employment Type"],["work_mode","Work Mode"],["work_location","Work Location"],["employment_status","Status"]
  ];
  if (extraExportGrants.includes("EMPLOYEE_PERSONAL")) directoryColumns.push(["personal_email","Personal Email"],["gender","Gender"],["date_of_birth","Date of Birth"]);
  if (extraExportGrants.includes("EMPLOYEE_ADDRESS")) for (const type of ["current","permanent"]) for (const [field,label] of [["line1","Address line 1"],["line2","Address line 2"],["city","City"],["state","State"],["postal_code","Postal code"],["country","Country"]]) directoryColumns.push([`${type}_${field}`,`${type === "current" ? "Current" : "Permanent"} ${label}`]);
  const [exportSearch,setExportSearch] = useState("");
  const [exportFilename,setExportFilename] = useState("");
  const [exportFormat,setExportFormat] = useState<"XLSX"|"CSV">("XLSX");
  const [exportError,setExportError] = useState("");
  const dragField = useRef<string|null>(null);
  function moveColumn(from: string, to: string) { setExportColumns(old=>{const next=[...old];const i=next.indexOf(from), j=next.indexOf(to);if(i<0||j<0||i===j)return old;next.splice(i,1);next.splice(j,0,from);return next;}); }
  const [exportOpen,setExportOpen] = useState(false);
  const [exportColumns,setExportColumns] = useState(["employee_code","employee","department","designation","job_role","official_email","employment_status"]);
  const [exportCodes,setExportCodes] = useState<string[]>([]);
  const [exportCompany,setExportCompany] = useState<string|null>(null);
  const openExport = async () => {
    setActionOpen(false);
    if (!canExport || !sameCompany() || unapplied) return;
    let chosen = selectedRows;
    // Explicit selected records, or the applied filters. The modal displays the count before the user confirms export.
    if (!chosen.length) {
      if (!data || !data.totalElements || data.totalElements > MAX_SELECTION) { setError("Narrow the filters to 1–1000 employees before exporting."); return; }
      setBusy(true); setError("");
      try {
        const found = new Map<number, ReturnType<typeof entry>>();
        for(let page=0;page<10;page++) {
          if(!sameCompany()) throw new Error("Company changed; export cancelled.");
          const batch=await employeeService.list({...applied,page,size:100});
          if(!sameCompany() || batch.totalElements!==data.totalElements) throw new Error("Employee list changed. Refresh and try again.");
          batch.content.forEach(row=>found.set(row.id,entry(row)));
          if(batch.last || !batch.content.length) break;
        }
        if(found.size!==data.totalElements) throw new Error("Employee list changed. Refresh and try again.");
        chosen=[...found.values()];
      } catch(e) {setError(apiErrorMessage(e));return;} finally {setBusy(false);}
    }
    if (!chosen.length || chosen.length > MAX_SELECTION || chosen.some(row => row.archived)) { setError("Select 1–1000 non-archived employees to export."); return; }
    setExportSearch("");setExportError("");setExportFilename("");setExportFormat("XLSX");
    setExportColumns(directoryColumns.map(([key])=>key));
    setExportCodes(chosen.map(row=>row.code)); setExportCompany(companySlug); setExportOpen(true);
  };
  const exportSelected = async () => {
    if (!canExport || busy || unapplied || !sameCompany() || exportCompany!==companySlug || !exportColumns.length || !exportCodes.length) return;
    setBusy(true); setExportError("");
    try {
      await downloadEmployeeWorkbook(["EMPLOYEES"], exportCodes, false, exportColumns, {format:exportFormat,filename:exportFilename});
      setExportOpen(false);
    } catch (e) { setExportError(apiErrorMessage(e)); }
    finally { setBusy(false); }
  };

  const saveStatus = async (nextStatus: string) => {
    if (!statusEmployee) {
      return;
    }

    try {
      await employeeService.changeStatus(statusEmployee.id, nextStatus);

      setStatusEmployee(null);

      await reload();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  return (
    <>
      <PageHeader
        title="Employees"
        description={
          effectiveRole === "MANAGER"
            ? "View your direct reports (read-only)."
            : "Search, filter and manage employee lifecycle records."
        }
        actions={
          <div className="relative flex items-center gap-2">
            {canSelect || canCreate ? <>
              <button type="button" className="btn-primary" disabled={busy || loading} aria-expanded={actionOpen} onClick={() => setActionOpen(open => !open)}>Actions <ChevronDown size={16}/></button>
              {actionOpen && <div className="absolute right-0 top-full z-40 mt-2 w-52 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900" onKeyDown={event => { if (event.key === "Escape") setActionOpen(false); }}>
                {canCreate && <Link className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" to="/employees/new"><Plus size={16}/> Add Employee</Link>}
                {canCreate && <Link className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" to="/system/employee-import"><Upload size={16}/> Import</Link>}
                {canExport && <button type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800" disabled={busy || unapplied || selectedRows.some(row => row.archived) || applied.status === "DRAFT" || applied.status === "ARCHIVED"} onClick={()=>void openExport()}><Download size={16}/> Export</button>}
                {canArchive && <button type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800" disabled={busy || unapplied || !selectedRows.some(row => !row.archived)} onClick={() => confirmBulk("archive")}><Archive size={16}/> Archive selected</button>}
                {canRestore && <button type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800" disabled={busy || unapplied || !selectedRows.some(row => row.archived)} onClick={() => confirmBulk("unarchive")}><ArchiveRestore size={16}/> Unarchive selected</button>}
                {canArchive && <button type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-40" disabled={busy || unapplied || !selectedRows.some(row => !row.archived)} onClick={() => confirmBulk("archive")} title="Safely archive registered employees; history is retained"><Trash2 size={16}/> Delete (archive)</button>}
              </div>}
            </> : null}
          </div>
        }
      />

      <ErrorAlert message={error} />
      {resultMessage && <div role="status" className="mb-3 rounded-lg border p-3 text-sm">{resultMessage}</div>}
      {bulkErrors.length > 0 && <details className="mb-3 rounded-lg border p-3 text-sm"><summary>Uncompleted actions ({bulkErrors.length} messages)</summary><ul className="mt-2 space-y-1">{bulkErrors.map((message, index) => <li key={index}>{message}</li>)}</ul></details>}
      {busy && <p role="status" className="mb-2 text-sm text-slate-500">Processing selected employees…</p>}

      <ErrorAlert message={draftError} />
      {canManageDrafts && draftsLoading && <p className="mb-3 text-sm text-slate-500">Loading saved registrations…</p>}
      <section className="card overflow-hidden">
        <fieldset disabled={busy || loading} className="border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {/* Search input */}
            <div className="relative min-w-0 flex-1 lg:max-w-xl">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                className="input input-with-icon"
                placeholder="Search name, code, email, department, designation or job role…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void load();
                  }
                }}
              />
            </div>

            <button type="button" className="btn-secondary" onClick={() => void load()}>Search</button>
            {/* Filter button */}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setFiltersOpen((value) => !value)}
            >
              <Filter size={16} />
              Filters {filterCount ? `(${filterCount})` : ""}
            </button>
          </div>

          {filtersOpen && (
            <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 dark:border-slate-800">
              <FilterSelect
                label="Status"
                value={status}
                onChange={setStatus}
                options={[...lifecycleStatuses, ...(canManageDrafts ? ["DRAFT"] : []), ...(canArchive ? ["ARCHIVED"] : [])].map((value) => ({
                  value,
                  label: value || "All statuses",
                }))}
              />

              <FilterSelect
                label="Department"
                value={departmentId ? String(departmentId) : ""}
                onChange={(value) =>
                  { setDepartmentId(value ? Number(value) : null); setDesignationId(null); }
                }
                options={[
                  {
                    value: "",
                    label: "All departments",
                  },

                  ...departments.map((department) => ({
                    value: String(department.id),
                    label: department.departmentName,
                  })),
                ]}
              />

              <FilterSelect
                label="Designation"
                value={designationId ? String(designationId) : ""}
                onChange={(value) =>
                  setDesignationId(value ? Number(value) : null)
                }
                options={[
                  {
                    value: "",
                    label: "All designations",
                  },

                  ...designations.filter(d=>!departmentId||d.departmentId===departmentId).map((designation) => ({
                    value: String(designation.id),
                    label: designation.designationName,
                  })),
                ]}
              />

              {effectiveRole !== "MANAGER" && (
                <FilterSelect
                  label="Manager"
                  value={managerId ? String(managerId) : ""}
                  onChange={(value) =>
                    setManagerId(value ? Number(value) : null)
                  }
                  options={[
                    {
                      value: "",
                      label: "All managers",
                    },

                    ...managers.map((manager) => ({
                      value: String(manager.id),
                      label: manager.fullName,
                    })),
                  ]}
                />
              )}

              <FilterSelect
                label="Shift"
                value={shiftId ? String(shiftId) : ""}
                onChange={(value) => setShiftId(value ? Number(value) : null)}
                options={[
                  {
                    value: "",
                    label: "All shifts",
                  },

                  ...shifts.map((shift) => ({
                    value: String(shift.id),
                    label: shift.name,
                  })),
                ]}
              />

              <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3 xl:col-span-6">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void load()}
                >
                  <SlidersHorizontal size={16} />
                  Apply filters
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void clearFilters()}
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </fieldset>

        {issuedCredential && (
          <div
            className="mx-5 my-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            role="status"
          >
            <b>Temporary password — display once</b>
            <p className="mt-1">Login: {issuedCredential.loginEmail}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="rounded bg-white px-3 py-2">
                {revealCredential
                  ? issuedCredential.temporaryPassword
                  : "••••••••••••••••"}
              </code>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setRevealCredential((x) => !x)}
              >
                {revealCredential ? <EyeOff size={15} /> : <Eye size={15} />}{" "}
                {revealCredential ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  void navigator.clipboard.writeText(
                    issuedCredential.temporaryPassword,
                  )
                }
              >
                <Copy size={15} />
                Copy
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setIssuedCredential(null);
                  setRevealCredential(false);
                }}
              >
                Dismiss
              </button>
            </div>
            <p className="mt-1 text-xs">
              Do not save this password in company or employee records. It
              expires by replacement and must be changed at next login.
            </p>
          </div>
        )}

        {unapplied && <p className="px-5 py-2 text-xs text-slate-500" role="status">Search or filters changed. Apply filters before selecting records.</p>}
        {canSelect && !loading && pageRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-2 text-sm dark:border-slate-800">
            <span>{selectedRows.length} selected</span>
            <button type="button" className="btn-secondary" disabled={busy || unapplied || !data || data.totalElements > MAX_SELECTION} onClick={() => void selectAllMatching()}>Select all {data?.totalElements ?? 0} matching</button>
            {data && data.totalElements > MAX_SELECTION && <span className="text-xs text-slate-500">Narrow filters to select at most {MAX_SELECTION}.</span>}
            <button type="button" className="btn-secondary" disabled={busy || !selectedRows.length} onClick={() => setSelection({})}>Clear selection</button>
          </div>
        )}
        {loading ? (
          <div className="p-5">
            <LoadingBlock label="Loading employees…" />
          </div>
        ) : !pageRows.length && !(data?.page === 0 && visibleDrafts.length) ? (
          <div className="p-5">
            <EmptyState
              title="No employees found"
              description="Try a different search/filter or create an employee."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-sm">
              <thead className="table-head">
                <tr>
                  {canSelect && <th className="px-4 py-4"><input type="checkbox" aria-label="Select all employees on this page" checked={pageSelected} disabled={busy || unapplied || !pageRows.length} onChange={e => togglePage(e.target.checked)}/></th>}
                  <th className="px-5 py-4">Employee</th>

                  <th className="px-5 py-4">Department</th>

                  <th className="px-5 py-4">Designation</th>

                  <th className="px-5 py-4">Job Role</th>

                  <th className="px-5 py-4">Manager</th>

                  <th className="px-5 py-4">Status</th>

                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.page === 0 ? visibleDrafts : []).map((draft) => {
                  const form = (draft.payload?.form ?? {}) as Record<string, unknown>;
                  const section = nextDraftSection(draft);
                  return (
                    <tr key={`draft-${draft.id}`} className="bg-amber-50/40 dark:bg-slate-800/30">
                      {canSelect && <td className="px-4 py-4" aria-label="Draft not eligible for bulk employee actions">—</td>}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={draftEmployeeLabel(draft)} />
                          <div className="min-w-0">
                            <div className="font-bold">{draftEmployeeLabel(draft)}</div>
                            <div className="text-xs text-slate-500">{String(form.employeeCode || "Code not assigned")} · {String(form.officialEmail || "")}</div>
                            <div className="break-all text-xs text-slate-500">Draft ID: {draft.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">{departments.find(d => d.id === Number(form.departmentId))?.departmentName ?? "—"}</td>
                      <td className="px-5 py-4">{designations.find(d => d.id === Number(form.designationId))?.designationName ?? "—"}</td>
                      <td className="px-5 py-4">—</td>
                      <td className="px-5 py-4">{managers.find(m => m.id === Number(form.managerId))?.fullName ?? "—"}</td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">Draft</span>
                        <div className="mt-1 text-xs text-slate-500">{draft.completedSections.length}/8 sections · {draftTabs.find(t => t.value === section)?.label}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <Link className="icon-action" title="Continue registration" aria-label="Edit draft" to={`/employees/new?draft=${encodeURIComponent(draft.id)}`}><Edit3 size={16}/></Link>
                          <button type="button" className="icon-action text-rose-500" title="Delete draft" aria-label="Delete draft" disabled={busy || deletingDraftId === draft.id} onClick={() => void deleteDraft(draft)}><Trash2 size={16}/></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {pageRows.map((employee) => (
                  <tr
                    key={employee.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                  >
                    {canSelect && <td className="px-4 py-4"><input type="checkbox" aria-label={`Select ${employee.fullName}`} checked={Boolean(selection[employee.id])} disabled={busy || unapplied} onChange={e => { const checked = e.target.checked; setSelection(old => { const next = {...old}; if (checked) next[employee.id] = entry(employee); else delete next[employee.id]; return next; }); }}/></td>}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={employee.fullName}
                          src={employee.profilePhoto}
                        />

                        <div className="min-w-0">
                          <div className="truncate font-bold">
                            {employee.fullName}
                          </div>

                          <div className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                            {employee.employeeCode} · {employee.officialEmail}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      {employee.employment?.departmentName ?? "—"}
                    </td>

                    <td className="px-5 py-4">
                      {employee.employment?.designationName ?? "—"}
                    </td>

                    <td className="px-5 py-4">
                      {employee.employment?.jobRoleName ?? "—"}
                    </td>

                    <td className="px-5 py-4">
                      {employee.employment?.managerName ?? "—"}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={employee.archived ? "ARCHIVED" : employee.employmentStatus} />
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        {effectiveRole !== "MANAGER" && (
                          <Link
                            title="View employee"
                            className="icon-action"
                            to={`/employees/${employee.id}`}
                          >
                            <Eye size={16} />
                          </Link>
                        )}

                        {canEdit && !employee.archived && !busy && (
                          <Link
                            title="Edit employee"
                            className="icon-action"
                            to={`/employees/${employee.id}/edit`}
                          >
                            <Edit3 size={16} />
                          </Link>
                        )}

                        {canEdit && !employee.archived && !busy && (
                          <button
                            type="button"
                            className="icon-action"
                            title="Issue one-time temporary password"
                            disabled={resettingEmployee === employee.id}
                            onClick={() => void resetPassword(employee)}
                          >
                            <KeyRound size={16} />
                          </button>
                        )}

                        {canManageStatus && !employee.archived && !busy && (
                          <button
                            type="button"
                            title="Change lifecycle status"
                            className="icon-action"
                            onClick={() => setStatusEmployee(employee)}
                          >
                            <SlidersHorizontal size={16} />
                          </button>
                        )}

                        {canArchive && !employee.archived && <button type="button" className="icon-action text-rose-500" title="Archive employee" disabled={busy || unapplied} onClick={() => confirmBulk("archive", {[employee.id]: entry(employee)})}><Archive size={16}/></button>}
                        {canRestore && employee.archived && <button type="button" className="icon-action" title="Unarchive employee" disabled={busy || unapplied} onClick={() => confirmBulk("unarchive", {[employee.id]: entry(employee)})}><ArchiveRestore size={16}/></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-xs text-slate-500 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <UsersRound size={14} />
              {data.totalElements} registered · {visibleDrafts.length} draft(s)
            </div>

            <div className="flex items-center gap-2">
              <button type="button" className="btn-secondary" disabled={busy || loading || unapplied || data.first} onClick={() => void fetchPage(applied, data.page - 1)}>Previous</button>
              <span>Page {data.page + 1} of {Math.max(1, data.totalPages)}</span>
              <button type="button" className="btn-secondary" disabled={busy || loading || unapplied || data.last} onClick={() => void fetchPage(applied, data.page + 1)}>Next</button>
            </div>
          </div>
        )}
      </section>

      <EmployeeStatusDialog
        open={Boolean(statusEmployee)}
        currentStatus={statusEmployee?.employmentStatus ?? "ACTIVE"}
        onClose={() => setStatusEmployee(null)}
        onSave={saveStatus}
      />

      {exportOpen && exportCompany===companySlug && (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-3 sm:p-6" onKeyDown={e=>{if(e.key==="Escape"&&!busy)setExportOpen(false);}}>
          <section role="dialog" aria-modal="true" aria-labelledby="employee-export-title" className="flex min-h-0 w-full max-w-6xl max-h-[92dvh] flex-col overflow-hidden rounded-xl bg-white p-4 shadow-xl dark:bg-slate-900 sm:p-6">
            <div className="flex items-center justify-between gap-2"><h2 id="employee-export-title" className="text-lg font-bold">Export Employees</h2><button type="button" className="icon-button" aria-label="Close export" disabled={busy} onClick={()=>setExportOpen(false)}><X size={18}/></button></div>
            <p className="mb-3 text-sm text-slate-500">{exportCodes.length} employees · Choose and arrange authorized fields</p>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <ErrorAlert message={exportError}/>
            <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr]"><label className="text-sm">File name<input className="input mt-1" value={exportFilename} maxLength={100} disabled={busy} placeholder="Leave blank for default name" onChange={e=>setExportFilename(e.target.value)}/></label><label className="text-sm">Format<select className="select mt-1" disabled={busy} value={exportFormat} onChange={e=>setExportFormat(e.target.value as "XLSX"|"CSV")}><option value="XLSX">Excel (.xlsx)</option><option value="CSV">CSV (.csv)</option></select></label></div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-700"><div className="flex flex-wrap items-center justify-between gap-2 border-b p-3 dark:border-slate-700"><h3 className="font-semibold text-sm">Available fields</h3><input className="input !w-auto min-w-0 flex-1" aria-label="Search export fields" placeholder="Search fields" value={exportSearch} onChange={e=>setExportSearch(e.target.value)}/></div><div className="p-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="!h-4 !w-4 accent-violet-600" disabled={busy} checked={directoryColumns.every(([k])=>exportColumns.includes(k))} onChange={e=>setExportColumns(e.target.checked?[...exportColumns,...directoryColumns.map(([k])=>k).filter(k=>!exportColumns.includes(k))]:[])}/>Select All</label></div><div className="grid max-h-[42vh] min-h-[180px] content-start gap-2 overflow-y-auto border-t p-3 sm:grid-cols-2 dark:border-slate-700">{directoryColumns.filter(([,label])=>label.toLowerCase().includes(exportSearch.toLowerCase())).map(([key,label])=><label key={key} className="flex items-center gap-2 rounded-md px-1 py-2 text-sm"><input type="checkbox" className="!h-4 !w-4 shrink-0 accent-violet-600" disabled={busy} checked={exportColumns.includes(key)} onChange={e=>setExportColumns(old=>e.target.checked?[...old,key]:old.filter(k=>k!==key))}/>{label}</label>)}</div></div>
              <div className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-700"><div className="flex items-center justify-between border-b p-3 dark:border-slate-700"><h3 className="text-sm font-semibold">Export order ({exportColumns.length})</h3><button type="button" className="text-sm font-semibold text-violet-600" disabled={busy} onClick={()=>setExportColumns([])}>Clear</button></div><p className="px-3 py-2 text-xs text-slate-500">Drag fields or use the arrows to rearrange columns.</p><div className="max-h-[42vh] min-h-[180px] space-y-1 overflow-y-auto p-3">{exportColumns.map((key,index)=><div key={key} draggable={!busy} onDragStart={e=>{dragField.current=key;e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",key);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&dragField.current)moveColumn(dragField.current,key);dragField.current=null;}} onDragEnd={()=>{dragField.current=null;}} className="flex items-center gap-2 rounded-md border border-slate-200 p-2 text-sm dark:border-slate-700"><GripVertical size={15} className="cursor-grab text-slate-400"/><span className="text-xs text-slate-500">{index+1}</span><span className="min-w-0 flex-1">{directoryColumns.find(([k])=>k===key)?.[1]??key}</span><button type="button" className="rounded p-1" title="Move up" aria-label={`Move ${key} up`} disabled={busy||index===0} onClick={()=>moveColumn(key,exportColumns[index-1])}><ChevronUp size={14}/></button><button type="button" className="rounded p-1" title="Move down" aria-label={`Move ${key} down`} disabled={busy||index===exportColumns.length-1} onClick={()=>moveColumn(key,exportColumns[index+1])}><ChevronDown size={14}/></button><button type="button" className="rounded p-1 text-slate-500" aria-label={`Remove ${key}`} disabled={busy} onClick={()=>setExportColumns(old=>old.filter(k=>k!==key))}><X size={15}/></button></div>)}{!exportColumns.length&&<p className="text-sm text-slate-500">Select fields to export.</p>}</div></div>
            </div>
            </div>
            <div className="mt-3 flex shrink-0 justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-700"><button type="button" className="btn-secondary" disabled={busy} onClick={()=>setExportOpen(false)}>Cancel</button><button type="button" className="btn-primary" disabled={busy||unapplied||!canExport||!exportColumns.length} onClick={()=>void exportSelected()}>{busy?"Exporting…":"Export"}</button></div>
          </section>
        </div>
      )}
      {pendingAction && (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/60 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="employee-bulk-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900">
            <h2 id="employee-bulk-title" className="text-lg font-bold">{pendingAction === "archive" ? "Archive" : "Unarchive"} {Object.keys(pendingRows).length} employee(s)?</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{pendingAction === "archive" ? "Selected eligible employees will be archived and login disabled. Payroll and HR history are preserved. Protected accounts may be rejected." : "Employees will return to the directory as Deactivated. Login remains disabled until an authorized administrator explicitly activates the account."}</p>
            <div className="mt-3 max-h-36 overflow-auto text-sm">{Object.values(pendingRows).map(row => <div key={row.id}>{row.code} · {row.name}</div>)}</div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => { setPendingAction(null); setPendingRows({}); }}>Cancel</button>
              <button type="button" className="btn-primary" disabled={busy || unapplied || (pendingAction === "archive" ? !canArchive : !canRestore)} onClick={() => void executeBulk()}>{busy ? "Processing…" : "Confirm"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{
    value: string;
    label: string;
  }>;
}) {
  return (
    <label>
      <span className="label">{label}</span>

      <select
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={`${label}-${option.value}`} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
