import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import {
  projectAdvancedApi as advanced,
  type Candidate,
  type Member,
  type ProjectSettings,
} from "../services/projectAdvancedApi";
import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { projectService } from "../services/projectService";
import type { Department } from "../types";

const input =
  "w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const DEFAULT_ROLES = [
  "PROJECT_MANAGER",
  "TEAM_LEAD",
  "DEVELOPER",
  "TESTER",
  "REVIEWER",
  "DESIGNER",
  "DEVOPS",
  "REPORTER",
  "OBSERVER",
];
const PAGE_SIZE = 12;
const displayRole = (role: string) => role.replaceAll("_", " ");

type EmployeeLabel = Pick<Candidate, "employee_code" | "employee_name">;

export default function ProjectSetupPage() {
  const { id } = useParams();
  const projectId = Number(id);
  const [settings, setSettings] = useState<ProjectSettings | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [deptSearch, setDeptSearch] = useState("");
  const [departmentIds, setDepartmentIds] = useState<number[]>([]);

  // Key every pending assignment by employee ID, never by display name.
  const [assignments, setAssignments] = useState<Record<number, string[]>>({});
  const [selectedLabels, setSelectedLabels] = useState<
    Record<number, EmployeeLabel>
  >({});
  const [focusedEmployeeId, setFocusedEmployeeId] = useState<number | null>(
    null,
  );
  const [newMemberRoles, setNewMemberRoles] = useState<string[]>(["DEVELOPER"]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [departmentError, setDepartmentError] = useState("");
  const [candidateError, setCandidateError] = useState("");
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [retryCandidates, setRetryCandidates] = useState(0);
  const [retryMembers, setRetryMembers] = useState(0);

  const roles = settings?.roles?.length ? settings.roles : DEFAULT_ROLES;
  const canManage = settings?.canManage === true;
  const selectedIds = useMemo(
    () => Object.keys(assignments).map(Number),
    [assignments],
  );
  const activeEmployeeId =
    focusedEmployeeId !== null && Object.hasOwn(assignments, focusedEmployeeId)
      ? focusedEmployeeId
      : (selectedIds[0] ?? null);
  const activeRoles =
    activeEmployeeId === null ? [] : (assignments[activeEmployeeId] ?? []);
  const activeEmployee =
    activeEmployeeId === null ? null : selectedLabels[activeEmployeeId];
  const hasEmptyAssignments = selectedIds.some(
    (employeeId) => !(assignments[employeeId] ?? []).length,
  );

  async function refresh() {
    const [s, m] = await Promise.all([
      advanced.settings(projectId),
      advanced.members(projectId),
    ]);
    setSettings(s);
    setMembers(m);
    setRetryCandidates((x) => x + 1);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setNotice("");
    setSettings(null);
    setMembers([]);
    setDepartments([]);
    setDepartmentIds([]);
    setCandidates([]);
    setAssignments({});
    setSelectedLabels({});
    setFocusedEmployeeId(null);
    setCandidateError("");
    setDepartmentError("");
    setPage(0);
    if (!Number.isSafeInteger(projectId) || projectId < 1) {
      setLoading(false);
      return;
    }
    // Read-only project members must not need company-wide directory access.
    Promise.all([advanced.settings(projectId), advanced.members(projectId)])
      .then(([s, m]) => {
        if (cancelled) return;
        setSettings(s);
        setMembers(m);
        setLoading(false);
        if (s.canManage) {
          void departmentService
            .list()
            .then((d) => {
              if (!cancelled) setDepartments(d);
            })
            .catch((e) => {
              if (!cancelled) setDepartmentError(apiErrorMessage(e));
            });
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(apiErrorMessage(e));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, retryMembers]);

  useEffect(() => {
    setPage(0);
  }, [search, departmentIds]);
  useEffect(() => {
    if (!canManage || !Number.isSafeInteger(projectId) || projectId < 1) return;
    let cancelled = false;
    setCandidateLoading(true);
    setCandidateError("");
    setCandidates([]);
    setTotal(0);
    const timer = setTimeout(() => {
      void advanced
        .candidates(projectId, {
          search,
          departmentIds: departmentIds.length
            ? departmentIds.join(",")
            : undefined,
          page,
          size: PAGE_SIZE,
        })
        .then((r) => {
          if (!cancelled) {
            setCandidates(r.items);
            setTotal(r.total);
            setCandidateError("");
          }
        })
        .catch((e) => {
          if (!cancelled) {
            setCandidateError(apiErrorMessage(e));
            setCandidates([]);
            setTotal(0);
          }
        })
        .finally(() => {
          if (!cancelled) setCandidateLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [projectId, canManage, search, departmentIds, page, retryCandidates]);

  const visibleDepartments = departments.filter((d) =>
    d.departmentName.toLowerCase().includes(deptSearch.toLowerCase()),
  );
  // Repeated backend rows with the SAME employee ID are one candidate. Identical
  // names with DIFFERENT IDs/codes are intentionally kept as distinct employees.
  const visibleCandidates = useMemo(() => {
    const byId = new Map<number, Candidate>();
    for (const candidate of candidates) {
      if (
        (!departmentIds.length ||
          departmentIds.includes(candidate.department_id ?? -1)) &&
        !byId.has(candidate.id)
      ) {
        byId.set(candidate.id, candidate);
      }
    }
    return [...byId.values()];
  }, [candidates, departmentIds]);

  function choose(candidate: Candidate, checked: boolean) {
    if (checked) {
      const existing = members.find((m) => m.employee_id === candidate.id);
      const previous = (existing?.role_codes || existing?.project_role || "")
        .split(/[,;|\s]+/)
        .filter((r) => roles.includes(r));
      setAssignments((old) => ({
        ...old,
        [candidate.id]: Object.hasOwn(old, candidate.id)
          ? old[candidate.id]
          : previous.length
            ? previous
            : [...newMemberRoles],
      }));
      setSelectedLabels((old) => ({
        ...old,
        [candidate.id]: {
          employee_name: candidate.employee_name,
          employee_code: candidate.employee_code,
        },
      }));
      setFocusedEmployeeId(candidate.id);
    } else {
      setAssignments((old) => {
        const next = { ...old };
        delete next[candidate.id];
        return next;
      });
      setSelectedLabels((old) => {
        const next = { ...old };
        delete next[candidate.id];
        return next;
      });
      setFocusedEmployeeId((old) => (old === candidate.id ? null : old));
    }
  }

  function toggleFocusedRole(role: string, checked: boolean) {
    if (activeEmployeeId === null) return;
    setAssignments((old) => ({
      ...old,
      [activeEmployeeId]: checked
        ? [...new Set([...(old[activeEmployeeId] ?? []), role])]
        : (old[activeEmployeeId] ?? []).filter((r) => r !== role),
    }));
  }

  function applyRolesToSelected() {
    if (activeEmployeeId === null || !activeRoles.length) return;
    setAssignments((old) =>
      Object.fromEntries(Object.keys(old).map((id) => [id, [...activeRoles]])),
    );
    setNewMemberRoles([...activeRoles]);
    setNotice(
      `Applied ${activeRoles.length} role(s) to ${selectedIds.length} selected employees. Click Save Assignments to persist.`,
    );
  }

  function clearSelection() {
    setAssignments({});
    setSelectedLabels({});
    setFocusedEmployeeId(null);
    setNotice("");
  }

  async function save() {
    if (!selectedIds.length || hasEmptyAssignments) return;
    const payload = selectedIds.map((employeeId) => ({
      employeeId,
      roles: assignments[employeeId],
    }));
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await advanced.saveMembers(projectId, payload);
      await refresh();
      clearSelection();
      setNotice(`Saved ${result.saved} project membership assignment(s).`);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove(memberId: number) {
    if (!window.confirm("Remove this employee from the project?")) return;
    setSaving(true);
    setError("");
    try {
      await projectService.removeMember(projectId, memberId);
      await refresh();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!Number.isSafeInteger(projectId) || projectId < 1)
    return <p role="alert">Invalid project ID.</p>;

  return (
    <main className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold">Members & Project Roles</h2>
          <p className="text-sm text-slate-500">
            Select employees once, then assign roles in one panel. HRMS login
            roles stay unchanged.
          </p>
        </div>
        <Link
          to={`/projects/${projectId}/issues`}
          className="btn btn-secondary"
        >
          Open Issues
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span>{error}</span>
          {!settings && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRetryMembers((x) => x + 1)}
            >
              Retry loading members
            </button>
          )}
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </p>
      )}

      <details className="card p-4">
        <summary className="cursor-pointer font-bold">
          <UsersRound size={18} className="mr-2 inline" />
          Current project members ({members.length})
        </summary>
        {loading ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : members.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No employee members yet. The project owner can be a system admin
            without an employee profile.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-700">
            {members.map((m) => (
              <div
                key={m.employee_id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {m.employee_name}{" "}
                    <span className="font-normal text-slate-500">
                      ({m.employee_code})
                    </span>
                  </p>
                  <p className="text-xs text-violet-600">
                    {String(
                      m.role_codes || m.project_role || "No project roles",
                    ).replaceAll(",", " · ")}
                  </p>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => remove(m.employee_id)}
                    disabled={saving}
                    className="rounded-lg border px-3 py-1.5 text-xs text-red-600"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </details>

      {!loading && settings && !canManage && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <ShieldCheck size={16} className="mr-1 inline" /> Read-only membership
          view. Only an authorized company Admin, project owner or Project
          Manager can update members.
        </p>
      )}

      {canManage && (
        <>
          <details className="card p-4">
            <summary className="cursor-pointer font-bold">
              Filter by department{" "}
              {departmentIds.length
                ? `(${departmentIds.length} selected)`
                : "(optional)"}
            </summary>
            <p className="mt-2 text-xs text-slate-500">
              Department filters narrow the employee list; they don't
              automatically add everyone.
            </p>
            {departmentError && (
              <p
                role="alert"
                className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
              >
                Department filters could not load: {departmentError}. Name and
                code search still work.
              </p>
            )}
            <input
              className={`${input} mt-3`}
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
              placeholder="Search departments"
            />
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {visibleDepartments.map((d) => (
                <label className="flex items-center gap-2 text-sm" key={d.id}>
                  <input
                    type="checkbox"
                    checked={departmentIds.includes(d.id)}
                    onChange={(e) =>
                      setDepartmentIds((o) =>
                        e.target.checked
                          ? [...o, d.id]
                          : o.filter((x) => x !== d.id),
                      )
                    }
                  />
                  {d.departmentName}
                </label>
              ))}
            </div>
          </details>

          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(310px,1fr)] lg:items-start">
            <section className="card min-w-0 space-y-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold">1. Choose employees</h3>
                <span className="text-xs text-slate-500">
                  {selectedIds.length} selected
                </span>
              </div>
              <label className="relative block">
                <Search
                  size={17}
                  className="absolute left-3 top-3 text-slate-400"
                />
                <input
                  className={`${input} pl-9`}
                  placeholder="Search employee name or code"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div
                className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                aria-label="Employee candidates"
              >
                {visibleCandidates.map((c) => {
                  const selected = Object.hasOwn(assignments, c.id);
                  const focused = activeEmployeeId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`rounded-lg border p-3 text-sm ${selected ? "border-violet-400 bg-violet-50 dark:bg-violet-950/30" : "border-slate-200 dark:border-slate-700"}`}
                    >
                      <label className="flex cursor-pointer items-start gap-2">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(e) => choose(c, e.target.checked)}
                          className="mt-1"
                          aria-label={`Select ${c.employee_name}, ${c.employee_code}`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">
                            {c.employee_name}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {c.employee_code} ·{" "}
                            {c.department_name || "Unassigned"}
                          </span>
                          {!!c.already_member && (
                            <span className="block text-xs text-violet-600">
                              Already a project member
                            </span>
                          )}
                        </span>
                      </label>
                      {selected && (
                        <button
                          type="button"
                          className={`mt-2 text-xs font-semibold ${focused ? "text-violet-700 dark:text-violet-300" : "text-slate-600 dark:text-slate-300"}`}
                          onClick={() => setFocusedEmployeeId(c.id)}
                        >
                          {focused ? "Editing roles" : "Edit roles"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {candidateLoading ? (
                <p className="text-sm text-slate-500">Loading employees…</p>
              ) : candidateError ? (
                <div role="alert" className="space-y-2 text-sm text-red-700">
                  <p>Could not load employee candidates: {candidateError}</p>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setRetryCandidates((x) => x + 1)}
                  >
                    Retry employee search
                  </button>
                </div>
              ) : (
                visibleCandidates.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No matching employees. Check the filters or search text.
                  </p>
                )
              )}
              <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
                <span>
                  Page {page + 1} · {total} employee records
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label="Previous page"
                    className="btn btn-secondary"
                    disabled={
                      candidateLoading || !!candidateError || page === 0
                    }
                    onClick={() => setPage((x) => Math.max(0, x - 1))}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    className="btn btn-secondary"
                    disabled={
                      candidateLoading ||
                      !!candidateError ||
                      (page + 1) * PAGE_SIZE >= total
                    }
                    onClick={() => setPage((x) => x + 1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </section>

            <section className="card min-w-0 space-y-4 p-4 lg:sticky lg:top-24">
              <h3 className="font-bold">2. Assign project roles</h3>
              <p className="text-xs text-slate-500">
                Roles are edited here only—not repeated under every employee.
                Multiple roles per person are supported.
              </p>
              {selectedIds.length === 0 ? (
                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800">
                  Select one or more employees on the left to assign their
                  project roles.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Selected employees ({selectedIds.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selectedIds.map((employeeId) => {
                        const label = selectedLabels[employeeId];
                        return (
                          <button
                            key={employeeId}
                            type="button"
                            onClick={() => setFocusedEmployeeId(employeeId)}
                            aria-pressed={activeEmployeeId === employeeId}
                            className={`rounded-full border px-3 py-1.5 text-xs ${activeEmployeeId === employeeId ? "border-violet-500 bg-violet-100 font-semibold text-violet-900 dark:bg-violet-900 dark:text-violet-100" : "border-slate-200 dark:border-slate-700"}`}
                          >
                            {label?.employee_name || "Employee"} ·{" "}
                            {label?.employee_code || employeeId}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-700">
                    <p className="mb-3 text-sm font-semibold">
                      Roles for {activeEmployee?.employee_name || "employee"} (
                      {activeEmployee?.employee_code || activeEmployeeId})
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                      {roles.map((role) => (
                        <label
                          key={role}
                          className="flex items-center gap-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={activeRoles.includes(role)}
                            onChange={(e) =>
                              toggleFocusedRole(role, e.target.checked)
                            }
                          />
                          {displayRole(role)}
                        </label>
                      ))}
                    </div>
                    {!activeRoles.length && (
                      <p role="alert" className="mt-2 text-xs text-amber-700">
                        Choose at least one role for this employee before
                        saving.
                      </p>
                    )}
                  </div>
                  {selectedIds.length > 1 && (
                    <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                      <p className="text-xs text-slate-500">
                        Want the same roles for everyone selected?
                      </p>
                      <button
                        type="button"
                        className="btn btn-secondary w-full"
                        onClick={applyRolesToSelected}
                        disabled={!activeRoles.length}
                      >
                        Apply these roles to all {selectedIds.length} selected
                      </button>
                    </div>
                  )}
                  {hasEmptyAssignments && (
                    <p role="alert" className="text-xs text-amber-700">
                      Every selected employee needs at least one project role.
                    </p>
                  )}
                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={clearSelection}
                      disabled={saving}
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={save}
                      disabled={
                        saving || hasEmptyAssignments || candidateLoading
                      }
                    >
                      {saving
                        ? "Saving…"
                        : `Save ${selectedIds.length} Assignment${selectedIds.length === 1 ? "" : "s"}`}
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
