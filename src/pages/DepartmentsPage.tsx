import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { Link } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Edit3, Plus, Search, Trash2, X } from "lucide-react";
import { ActionDialog } from "../components/ActionDialog";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { apiErrorMessage } from "../services/api";
import {
  departmentService,
  type HeadOption,
} from "../services/departmentService";

import type { Department } from "../types";

interface DepartmentFormState {
  departmentCode: string;
  departmentName: string;
  parentDepartmentId: number | null;
  departmentHeadEmployeeId: number | null;
  description: string;
  reactivate: boolean;
}

const emptyForm: DepartmentFormState = {
  departmentCode: "",
  departmentName: "",
  parentDepartmentId: null,
  departmentHeadEmployeeId: null,
  description: "",
  reactivate: false,
};

export default function DepartmentsPage() {
  const { navigation } = useWorkspaceAccess();
  const canCreate = navigation?.permissions["DEPARTMENTS.CREATE"] === true;
  const canEdit = navigation?.permissions["DEPARTMENTS.EDIT"] === true;
  const canDelete = navigation?.permissions["DEPARTMENTS.DELETE"] === true;
  const [departments, setDepartments] = useState<Department[]>([]);
  const [headOptions, setHeadOptions] = useState<HeadOption[]>([]);
  const [headSearch, setHeadSearch] = useState("");
  const [headError, setHeadError] = useState("");
  const [headLoading, setHeadLoading] = useState(false);
  const [form, setForm] = useState<DepartmentFormState>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [departmentToDelete, setDepartmentToDelete] =
    useState<Department | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setDepartments(await departmentService.list());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const parentOptions = useMemo(
    () =>
      departments.filter(
        (department) =>
          department.status === "ACTIVE" && department.id !== editingId,
      ),
    [departments, editingId],
  );

  useEffect(() => {
    setHeadOptions([]);
    setHeadError("");
    if (!formOpen) {
      setHeadLoading(false);
      return;
    }
    setHeadLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      departmentService
        .headOptions(headSearch, controller.signal)
        .then((rows) => {
          if (!controller.signal.aborted) setHeadOptions(rows);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setHeadError(apiErrorMessage(e));
        })
        .finally(() => {
          if (!controller.signal.aborted) setHeadLoading(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [formOpen, editingId, headSearch]);

  const filteredDepartments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return departments.filter((department) => {
      if (statusFilter !== "ALL" && department.status !== statusFilter) {
        return false;
      }

      if (!query) return true;

      return `${department.departmentCode} ${department.departmentName} ${
        department.parentDepartmentName ?? ""
      } ${department.departmentHeadName ?? ""} ${department.description ?? ""}`
        .toLowerCase()
        .includes(query);
    });
  }, [departments, search, statusFilter]);

  const resetForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setHeadSearch("");
    setForm(emptyForm);
  };

  const edit = (department: Department) => {
    setEditingId(department.id);
    setHeadSearch("");
    setForm({
      departmentCode: department.departmentCode,
      departmentName: department.departmentName,
      parentDepartmentId: department.parentDepartmentId ?? null,
      departmentHeadEmployeeId: department.departmentHeadEmployeeId ?? null,
      description: department.description ?? "",
      reactivate: false,
    });
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const payload = {
        departmentCode: form.departmentCode.trim().toUpperCase(),
        departmentName: form.departmentName.trim(),
        parentDepartmentId: form.parentDepartmentId,
        departmentHeadEmployeeId: form.departmentHeadEmployeeId,
        description: form.description.trim() || undefined,
        reactivate: form.reactivate,
      };

      if (editingId) {
        await departmentService.update(editingId, payload);
        setNotice("Department updated successfully.");
      } else {
        await departmentService.create(payload);
        setNotice("Department created successfully.");
      }

      resetForm();
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const deleteDepartment = async () => {
    if (!departmentToDelete) return;

    setDeleting(true);
    setError("");
    setNotice("");

    try {
      await departmentService.deactivate(departmentToDelete.id);
      if (editingId === departmentToDelete.id) resetForm();
      setNotice(
        `${departmentToDelete.departmentName} deleted from active departments.`,
      );
      setDepartmentToDelete(null);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Departments"
        description="Create, edit and safely delete departments while preserving employee history."
        actions={canCreate ? (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              resetForm();
              setError("");
              setFormOpen(true);
            }}
          >
            <Plus size={16} /> Add Department
          </button>
        ) : undefined}
      />

      <ErrorAlert message={error} />
      {notice && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {notice}
        </div>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          ["Departments", departments.length],
          ["Active", departments.filter((d) => d.status === "ACTIVE").length],
          [
            "Without head",
            departments.filter(
              (d) => d.status === "ACTIVE" && !d.departmentHeadEmployeeId,
            ).length,
          ],
        ].map(([label, count]) => (
          <div key={label} className="card p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-2xl font-bold">{count}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6">
        {formOpen && (
          <div
            className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-slate-950/55 p-4 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-label="Manage department"
          >
            <form
              onSubmit={save}
              className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-violet-50 p-3 text-violet-600">
                    <Building2 size={20} />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900">
                      {editingId ? "Edit department" : "Add department"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Department code, hierarchy, head and description are
                      editable.
                    </p>
                  </div>
                </div>

                {
                  <button
                    type="button"
                    className="icon-button"
                    onClick={resetForm}
                    disabled={saving}
                    title="Close form"
                  >
                    <X size={16} />
                  </button>
                }
              </div>

              <ErrorAlert message={error} />
              <label className="label mt-5" htmlFor="departmentCode">
                Department code
              </label>
              <input
                id="departmentCode"
                required
                className="input"
                value={form.departmentCode}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    departmentCode: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="ENG"
              />

              <label className="label mt-4" htmlFor="departmentName">
                Department name
              </label>
              <input
                id="departmentName"
                required
                className="input"
                value={form.departmentName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    departmentName: event.target.value,
                  }))
                }
                placeholder="Engineering"
              />

              <label className="label mt-4" htmlFor="parentDepartment">
                Parent department
              </label>
              <select
                id="parentDepartment"
                className="select"
                value={form.parentDepartmentId ?? ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    parentDepartmentId: event.target.value
                      ? Number(event.target.value)
                      : null,
                  }))
                }
              >
                <option value="">Top-level department</option>
                {parentOptions.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.departmentName}
                  </option>
                ))}
              </select>

              <label className="label mt-4" htmlFor="headSearch">
                Department head
              </label>
              <input
                id="headSearch"
                className="input"
                value={headSearch}
                onChange={(e) => setHeadSearch(e.target.value)}
                placeholder="Search employee name, code, email, designation or job role"
                aria-label="Search department head"
              />
              <div
                id="departmentHead"
                className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700"
                aria-label="Department head options"
              >
                <button
                  type="button"
                  className={`block w-full rounded-lg p-2 text-left text-sm ${form.departmentHeadEmployeeId === null ? "bg-violet-50 text-violet-700 dark:bg-slate-800" : ""}`}
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      departmentHeadEmployeeId: null,
                    }))
                  }
                >
                  Not assigned
                </button>
                {form.departmentHeadEmployeeId != null &&
                  !headOptions.some(
                    (e) => e.id === form.departmentHeadEmployeeId,
                  ) && (
                    <p className="p-2 text-xs text-slate-500">
                      Selected:{" "}
                      {departments.find((d) => d.id === editingId)
                        ?.departmentHeadEmployeeId ===
                      form.departmentHeadEmployeeId
                        ? departments.find((d) => d.id === editingId)
                            ?.departmentHeadName
                        : `Employee #${form.departmentHeadEmployeeId}`}
                    </p>
                  )}
                {headOptions.map((e) => (
                  <button
                    type="button"
                    key={e.id}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        departmentHeadEmployeeId: e.id,
                      }))
                    }
                    className={`block w-full rounded-lg p-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ${form.departmentHeadEmployeeId === e.id ? "bg-violet-50 text-violet-700 dark:bg-slate-800" : ""}`}
                  >
                    <span className="block font-semibold">
                      {e.fullName} · {e.employeeCode}
                      {form.departmentHeadEmployeeId === e.id ? " ✓" : ""}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {e.designationName ?? "No designation"}
                      {e.jobRoleName ? ` · ${e.jobRoleName}` : ""} ·{" "}
                      {e.officialEmail}
                    </span>
                  </button>
                ))}
                {headLoading && (
                  <p className="p-2 text-xs text-slate-500">
                    Loading employees...
                  </p>
                )}
                {!headLoading && !headOptions.length && !headError && (
                  <p className="p-2 text-xs text-slate-500">
                    No active employees match your search.
                  </p>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Any active employee in this company may be assigned. Search to
                narrow the first 100 matches.
              </p>
              {headError && (
                <p role="alert" className="text-sm text-rose-600">
                  {headError}
                </p>
              )}

              <label className="label mt-4" htmlFor="departmentDescription">
                Description
              </label>
              <textarea
                id="departmentDescription"
                className="input min-h-24 resize-y"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Optional description"
              />

              {editingId &&
                departments.find((d) => d.id === editingId)?.status ===
                  "INACTIVE" && (
                  <label className="mt-4 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.reactivate}
                      onChange={(e) =>
                        setForm((current) => ({
                          ...current,
                          reactivate: e.target.checked,
                        }))
                      }
                    />{" "}
                    Reactivate this department
                  </label>
                )}
              <button disabled={saving} className="btn-primary mt-5 w-full">
                {editingId ? <Edit3 size={16} /> : <Plus size={16} />}
                {saving
                  ? "Saving…"
                  : editingId
                    ? "Update department"
                    : "Add department"}
              </button>
            </form>
          </div>
        )}

        <section className="table-shell overflow-hidden">
          <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
            <div className="relative min-w-[240px] flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input pl-9"
                placeholder="Search department, code or head..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <select
              className="select w-auto min-w-[150px]"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Deleted / Inactive</option>
              <option value="ALL">All</option>
            </select>
          </div>

          {loading ? (
            <LoadingBlock label="Loading departments…" />
          ) : departments.length === 0 ? (
            <EmptyState
              title="No departments yet"
              description="Create your first department using the form."
            />
          ) : filteredDepartments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No departments match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-4">Code</th>
                    <th className="px-4 py-4">Department</th>
                    <th className="px-4 py-4">Parent</th>
                    <th className="px-4 py-4">Department Head</th>
                    <th className="px-4 py-4">Employees</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDepartments.map((department) => (
                    <tr
                      key={department.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4 font-mono text-xs font-bold text-violet-600">
                        {department.departmentCode}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-bold text-slate-800">
                          {department.departmentName}
                        </div>
                        <Link
                          className="mt-1 block text-xs font-semibold text-violet-600"
                          to={`/designations?departmentId=${department.id}`}
                        >
                          View designations →
                        </Link>
                        {department.description && (
                          <div className="mt-1 max-w-sm text-xs text-slate-500">
                            {department.description}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {department.parentDepartmentName ?? "—"}
                      </td>
                      <td className="px-4 py-4">
                        {department.departmentHeadName ? (
                          <>
                            <div className="font-semibold text-slate-700">
                              {department.departmentHeadName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {department.departmentHeadEmployeeCode}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">Not assigned</span>
                        )}
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-600">
                        {department.employeeCount}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={department.status} />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="icon-button"
                            disabled={!canEdit}
                            title="Edit department"
                            onClick={() => edit(department)}
                          >
                            <Edit3 size={16} />
                          </button>
                          {department.status === "ACTIVE" && (
                            <button
                              type="button"
                              className="icon-button text-rose-600"
                              disabled={!canDelete}
                              title="Delete department"
                              onClick={() => setDepartmentToDelete(department)}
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
        </section>
      </div>

      <ActionDialog
        open={Boolean(departmentToDelete)}
        title="Delete department?"
        description={
          departmentToDelete
            ? `${departmentToDelete.departmentName} will be removed from active department lists. Historical employee records are preserved. If employees or child departments still use it, the backend will block deletion.`
            : undefined
        }
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        onCancel={() => setDepartmentToDelete(null)}
        onConfirm={() => void deleteDepartment()}
      />
    </>
  );
}
