import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Clock3,
  FileText,
  RefreshCw,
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
import ReportExportButton from "../components/ReportExportButton";
import { StatusBadge } from "../components/StatusBadge";

import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";

import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { designationService } from "../services/designationService";
import { employeeLevelService } from "../services/employeeLevelService";
import { employeeService } from "../services/employeeService";
import {
  employeeDraftService,
  type EmployeeDraft,
  type DraftSection,
} from "../services/employeeDraftService";
import { shiftService } from "../services/shiftService";

import type {
  Department,
  Designation,
  Employee,
  EmployeeLevel,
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
  const { user, accountScope } = useAuth();
  const selectedCompany = useSelectedCompany();
  const effectiveRole =
    accountScope?.platformAdmin && selectedCompany ? "ADMIN" : user?.role;

  const [searchParams, setSearchParams] = useSearchParams();

  const canManageDrafts = effectiveRole === "ADMIN" || effectiveRole === "HR";

  const canManageStatus = effectiveRole === "ADMIN" || effectiveRole === "HR";

  const canEdit = effectiveRole === "ADMIN" || effectiveRole === "HR";

  const canArchive = effectiveRole === "ADMIN";

  const [drafts, setDrafts] = useState<EmployeeDraft[]>([]);
  const [draftSearch, setDraftSearch] = useState("");
  const [expandedDraftId, setExpandedDraftId] = useState<string | null>(null);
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

  const visibleDrafts = useMemo(
    () =>
      drafts.filter((draft) => {
        const record = draft.payload?.form as
          { employeeCode?: string; officialEmail?: string } | undefined;
        return `${draftEmployeeLabel(draft)} ${record?.employeeCode ?? ""} ${record?.officialEmail ?? ""}`
          .toLowerCase()
          .includes(draftSearch.trim().toLowerCase());
      }),
    [drafts, draftSearch],
  );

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

  const [levelId, setLevelId] = useState<number | null>(null);

  const [departments, setDepartments] = useState<Department[]>([]);

  const [designations, setDesignations] = useState<Designation[]>([]);

  const [managers, setManagers] = useState<ManagerOption[]>([]);

  const [shifts, setShifts] = useState<Shift[]>([]);

  const [levels, setLevels] = useState<EmployeeLevel[]>([]);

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

  const [archiveEmployee, setArchiveEmployee] = useState<Employee | null>(null);

  const [archiving, setArchiving] = useState(false);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);

  const filterCount = useMemo(
    () =>
      [status, departmentId, designationId, managerId, shiftId, levelId].filter(
        Boolean,
      ).length,
    [status, departmentId, designationId, managerId, shiftId, levelId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await employeeService.list({
        search: search.trim(),
        status,
        departmentId,
        designationId,
        managerId,
        shiftId,
        levelId,
        page: 0,
        size: 100,
      });

      setData(result);

      if (search.trim()) {
        setSearchParams({
          search: search.trim(),
        });
      } else {
        setSearchParams({});
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [
    search,
    status,
    departmentId,
    designationId,
    managerId,
    shiftId,
    levelId,
    setSearchParams,
  ]);

  useEffect(() => {
    void Promise.all([
      departmentService.list(),
      designationService.list(),
      employeeService.managers(),
      shiftService.list(),
      employeeLevelService.active(),
    ])
      .then(
        ([
          departmentsResponse,
          designationsResponse,
          managersResponse,
          shiftsResponse,
          levelsResponse,
        ]) => {
          setDepartments(departmentsResponse);
          setDesignations(designationsResponse);
          setManagers(managersResponse);
          setShifts(shiftsResponse);
          setLevels(levelsResponse);
        },
      )
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void load();

    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearFilters = async () => {
    setStatus("");
    setDepartmentId(null);
    setDesignationId(null);
    setManagerId(null);
    setShiftId(null);
    setLevelId(null);

    setLoading(true);
    setError("");

    try {
      setData(
        await employeeService.list({
          search: search.trim(),
          page: 0,
          size: 100,
        }),
      );
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  const saveStatus = async (nextStatus: string) => {
    if (!statusEmployee) {
      return;
    }

    try {
      await employeeService.changeStatus(statusEmployee.id, nextStatus);

      setStatusEmployee(null);

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const archive = async () => {
    if (!archiveEmployee) {
      return;
    }

    setArchiving(true);
    setError("");

    try {
      await employeeService.archive(archiveEmployee.id);

      setArchiveEmployee(null);

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setArchiving(false);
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
          <div className="flex flex-wrap items-center gap-2">
            <ReportExportButton type="EMPLOYEES" />
            {canManageDrafts && (
              <Link className="btn-primary" to="/employees/new">
                <Plus size={17} /> Add employee
              </Link>
            )}
          </div>
        }
      />

      <ErrorAlert message={error} />

      {canManageDrafts && (
        <section className="card mb-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Unfinished employee registrations
                <span className="ml-2 rounded-lg bg-violet-50 px-2 py-1 text-xs font-bold text-violet-700 dark:bg-violet-950/30 dark:text-violet-200">
                  {drafts.length}
                </span>
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Saved in this company. Resume from the next pending section.
              </p>
            </div>
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <div className="relative min-w-[180px] flex-1 sm:max-w-[270px]">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={draftSearch}
                  onChange={(event) => setDraftSearch(event.target.value)}
                  placeholder="Search drafts"
                  aria-label="Search employee drafts"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <button
                className="btn-secondary"
                type="button"
                onClick={() => void loadDrafts()}
                disabled={draftsLoading}
              >
                <RefreshCw size={15} /> Refresh
              </button>
            </div>
          </div>
          <ErrorAlert message={draftError} />
          {draftsLoading ? (
            <p className="px-5 py-5 text-sm text-slate-500">
              Loading unfinished registrations…
            </p>
          ) : drafts.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-5 text-sm text-slate-500">
              <FileText size={18} /> No unfinished registrations saved by your
              account.
            </div>
          ) : visibleDrafts.length === 0 ? (
            <p className="px-5 py-5 text-sm text-slate-500">
              No matching drafts.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-900">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Progress</th>
                    <th className="px-4 py-3">Next section</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleDrafts.map((draft) => {
                    const done = draftTabs.filter((tab) =>
                      draft.completedSections.includes(tab.value),
                    ).length;
                    const next = nextDraftSection(draft);
                    const nextLabel =
                      draftTabs.find((tab) => tab.value === next)?.label ??
                      "Personal Info";
                    const step =
                      draftTabs.findIndex((tab) => tab.value === next) + 1;
                    const record = draft.payload?.form as
                      | { employeeCode?: string; officialEmail?: string }
                      | undefined;
                    const name = draftEmployeeLabel(draft);
                    const expanded = expandedDraftId === draft.id;
                    return (
                      <tr
                        key={draft.id}
                        className="align-top hover:bg-violet-50/20 dark:hover:bg-slate-900/30"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-black text-violet-700 dark:bg-violet-900 dark:text-white">
                              {name.slice(0, 1).toUpperCase()}
                            </span>
                            <div>
                              <p className="font-bold text-slate-900 dark:text-white">
                                {name}
                              </p>
                              {record?.officialEmail && (
                                <p className="max-w-[200px] truncate text-xs text-slate-500">
                                  {record.officialEmail}
                                </p>
                              )}
                            </div>
                          </div>
                          {expanded && (
                            <div className="mt-3 flex max-w-[400px] flex-wrap gap-1.5">
                              {draftTabs.map((tab) => (
                                <span
                                  key={tab.value}
                                  className={`rounded-full px-2 py-1 text-[11px] ${draft.completedSections.includes(tab.value) ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40" : "bg-slate-100 text-slate-500 dark:bg-slate-800"}`}
                                >
                                  {draft.completedSections.includes(tab.value)
                                    ? "✓ "
                                    : "○ "}
                                  {tab.label}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {record?.employeeCode?.trim() || "—"}
                        </td>
                        <td className="px-4 py-4">
                          <div
                            className="h-2 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"
                            role="progressbar"
                            aria-label={`${name}: completed sections`}
                            aria-valuemin={0}
                            aria-valuemax={8}
                            aria-valuenow={done}
                          >
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${(done / 8) * 100}%` }}
                            />
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {done} of 8 completed
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-200">
                            <Clock3 size={13} />
                            {nextLabel}
                          </span>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Section {step} of 8
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                              aria-expanded={expanded}
                              onClick={() =>
                                setExpandedDraftId(expanded ? null : draft.id)
                              }
                            >
                              {expanded ? "Less" : "Details"}
                            </button>
                            <Link
                              className="btn-primary !px-3 !py-2 !text-xs"
                              to={`/employees/new?draft=${encodeURIComponent(draft.id)}`}
                            >
                              Resume
                            </Link>
                            <button
                              type="button"
                              className="rounded-lg border border-rose-200 px-2.5 py-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                              disabled={deletingDraftId === draft.id}
                              onClick={() => void deleteDraft(draft)}
                              aria-label={`Delete draft for ${name}`}
                              title="Delete draft"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 dark:border-slate-800">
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
                placeholder="Search name, code, email, department, designation or level…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void load();
                  }
                }}
              />
            </div>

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
                options={lifecycleStatuses.map((value) => ({
                  value,
                  label: value || "All statuses",
                }))}
              />

              <FilterSelect
                label="Department"
                value={departmentId ? String(departmentId) : ""}
                onChange={(value) =>
                  setDepartmentId(value ? Number(value) : null)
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

                  ...designations.map((designation) => ({
                    value: String(designation.id),
                    label: designation.designationName,
                  })),
                ]}
              />

              <FilterSelect
                label="Level"
                value={levelId ? String(levelId) : ""}
                onChange={(value) => setLevelId(value ? Number(value) : null)}
                options={[
                  {
                    value: "",
                    label: "All levels",
                  },

                  ...levels.map((level) => ({
                    value: String(level.id),
                    label: `${level.levelCode} · ${level.levelName}`,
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
        </div>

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

        {loading ? (
          <div className="p-5">
            <LoadingBlock label="Loading employees…" />
          </div>
        ) : !data?.content?.length ? (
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
                  <th className="px-5 py-4">Employee</th>

                  <th className="px-5 py-4">Department</th>

                  <th className="px-5 py-4">Designation</th>

                  <th className="px-5 py-4">Level</th>

                  <th className="px-5 py-4">Manager</th>

                  <th className="px-5 py-4">Status</th>

                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.content.map((employee) => (
                  <tr
                    key={employee.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                  >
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
                      {employee.employment?.levelName ?? "—"}
                    </td>

                    <td className="px-5 py-4">
                      {employee.employment?.managerName ?? "—"}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={employee.employmentStatus} />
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

                        {canEdit && (
                          <Link
                            title="Edit employee"
                            className="icon-action"
                            to={`/employees/${employee.id}/edit`}
                          >
                            <Edit3 size={16} />
                          </Link>
                        )}

                        {canEdit && (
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

                        {canManageStatus && (
                          <button
                            type="button"
                            title="Change lifecycle status"
                            className="icon-action"
                            onClick={() => setStatusEmployee(employee)}
                          >
                            <SlidersHorizontal size={16} />
                          </button>
                        )}

                        {canArchive && (
                          <button
                            type="button"
                            title="Delete/archive employee"
                            className="icon-action text-rose-500"
                            onClick={() => setArchiveEmployee(employee)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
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
              {data.totalElements} employee
              {data.totalElements === 1 ? "" : "s"}
            </div>

            <div>Archived employees are hidden from the normal directory.</div>
          </div>
        )}
      </section>

      <EmployeeStatusDialog
        open={Boolean(statusEmployee)}
        currentStatus={statusEmployee?.employmentStatus ?? "ACTIVE"}
        onClose={() => setStatusEmployee(null)}
        onSave={saveStatus}
      />

      {archiveEmployee && (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="text-xl font-black">Delete employee?</h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {archiveEmployee.fullName} will be archived and login access will
              be disabled. HR history, payroll and audit data are preserved.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setArchiveEmployee(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={archiving}
                className="btn-primary bg-rose-600 hover:bg-rose-700"
                onClick={() => void archive()}
              >
                <Trash2 size={16} />

                {archiving ? "Deleting…" : "Delete"}
              </button>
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
