import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { Link, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ActionDialog } from "../components/ActionDialog";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { designationService } from "../services/designationService";
import type { Department, Designation } from "../types";

interface DesignationFormState {
  designationCode: string;
  designationName: string;
  departmentId: number | null;
  description: string;
  reactivate: boolean;
}

const emptyForm: DesignationFormState = {
  designationCode: "",
  designationName: "",
  departmentId: null,
  description: "",
  reactivate: false,
};

export default function DesignationsPage() {
  const { navigation } = useWorkspaceAccess();
  const canCreate = navigation?.permissions["DESIGNATIONS.CREATE"] === true;
  const canEdit = navigation?.permissions["DESIGNATIONS.EDIT"] === true;
  const canDelete = navigation?.permissions["DESIGNATIONS.DELETE"] === true;
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [form, setForm] = useState<DesignationFormState>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [params] = useSearchParams();
  const [departmentFilter, setDepartmentFilter] = useState(
    params.get("departmentId") ?? "ALL",
  );
  const [designationToDelete, setDesignationToDelete] =
    useState<Designation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [designationResult, departmentResult] = await Promise.allSettled([
        designationService.list(),
        departmentService.list(),
      ]);
      if (designationResult.status === "fulfilled") {
        setDesignations(designationResult.value);
      } else {
        setDesignations([]);
        setError(apiErrorMessage(designationResult.reason));
      }
      if (departmentResult.status === "fulfilled") {
        setDepartments(departmentResult.value);
      } else {
        setDepartments([]);
        if (designationResult.status === "fulfilled")
          setError(
            "Designations loaded, but departments failed: " +
              apiErrorMessage(departmentResult.reason),
          );
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const dep = params.get("departmentId");
    setDepartmentFilter(dep ?? "ALL");
    if (dep && Number.isSafeInteger(Number(dep)) && Number(dep) > 0) {
      setEditingId(null);
      setForm({ ...emptyForm, departmentId: Number(dep) });
    }
  }, [params]);
  useEffect(() => {
    void load();
  }, [load]);

  const activeDepartments = useMemo(
    () => departments.filter((department) => department.status === "ACTIVE"),
    [departments],
  );

  const filteredDesignations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return designations.filter((designation) => {
      if (statusFilter !== "ALL" && designation.status !== statusFilter) {
        return false;
      }

      if (
        departmentFilter !== "ALL" &&
        String(designation.departmentId ?? "") !== departmentFilter
      ) {
        return false;
      }

      if (!query) return true;

      return `${designation.designationCode} ${designation.designationName} ${
        designation.departmentName ?? ""
      } ${designation.description ?? ""}`
        .toLowerCase()
        .includes(query);
    });
  }, [departmentFilter, designations, search, statusFilter]);

  const resetForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm({
      ...emptyForm,
      departmentId:
        departmentFilter === "ALL" ? null : Number(departmentFilter),
    });
  };

  const edit = (designation: Designation) => {
    setEditingId(designation.id);
    setForm({
      designationCode: designation.designationCode,
      designationName: designation.designationName,
      departmentId: designation.departmentId ?? null,
      description: designation.description ?? "",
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
      if (!form.departmentId) throw new Error("Department is required.");
      const payload = {
        designationCode: form.designationCode.trim().toUpperCase(),
        designationName: form.designationName.trim(),
        departmentId: form.departmentId,
        description: form.description.trim() || undefined,
        reactivate: form.reactivate,
      };

      if (editingId) {
        await designationService.update(editingId, payload);
        setNotice("Designation updated successfully.");
      } else {
        await designationService.create(payload);
        setNotice("Designation created successfully.");
      }

      resetForm();
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const deleteDesignation = async () => {
    if (!designationToDelete) return;

    setDeleting(true);
    setError("");
    setNotice("");

    try {
      await designationService.deactivate(designationToDelete.id);
      if (editingId === designationToDelete.id) resetForm();
      setNotice(
        `${designationToDelete.designationName} deleted from active designations.`,
      );
      setDesignationToDelete(null);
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
        title="Designations"
        description="Create, edit and safely delete department-linked job titles."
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
            <Plus size={16} /> Add Designation
          </button>
        ) : undefined}
      />

      <ErrorAlert message={error} />
      {notice && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {notice}
        </div>
      )}

      <div className="grid gap-6">
        {formOpen && (
          <div
            className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-slate-950/55 p-4 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-label="Manage designation"
          >
            <form
              onSubmit={save}
              className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-cyan-50 p-3 text-cyan-600">
                    <BriefcaseBusiness size={20} />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900">
                      {editingId ? "Edit designation" : "Add designation"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Department, title, code and description are editable.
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
              <label className="label mt-5" htmlFor="designationCode">
                Designation code
              </label>
              <input
                id="designationCode"
                required
                className="input"
                value={form.designationCode}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    designationCode: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="JAVA_DEV"
              />

              <label className="label mt-4" htmlFor="designationName">
                Designation name
              </label>
              <input
                id="designationName"
                required
                className="input"
                value={form.designationName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    designationName: event.target.value,
                  }))
                }
                placeholder="Java Developer"
              />

              <label className="label mt-4" htmlFor="designationDepartment">
                Department
              </label>
              <select
                id="designationDepartment"
                required
                className="select"
                value={form.departmentId ?? ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    departmentId: event.target.value
                      ? Number(event.target.value)
                      : null,
                  }))
                }
              >
                <option value="">Select department</option>
                {activeDepartments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.departmentName}
                  </option>
                ))}
              </select>

              <label className="label mt-4" htmlFor="designationDescription">
                Description
              </label>
              <textarea
                id="designationDescription"
                className="input min-h-24 resize-y"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Optional responsibilities / job family note"
              />

              {editingId &&
                designations.find((d) => d.id === editingId)?.status ===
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
                    Reactivate this designation
                  </label>
                )}
              <button disabled={saving} className="btn-primary mt-5 w-full">
                {editingId ? <Edit3 size={16} /> : <Plus size={16} />}
                {saving
                  ? "Saving…"
                  : editingId
                    ? "Update designation"
                    : "Add designation"}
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
                placeholder="Search designation, code or department..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <select
              className="select w-auto min-w-[170px]"
              value={departmentFilter}
              onChange={(event) => setDepartmentFilter(event.target.value)}
            >
              <option value="ALL">All Departments</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.departmentName}
                </option>
              ))}
            </select>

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
            <LoadingBlock label="Loading designations…" />
          ) : designations.length === 0 ? (
            <EmptyState
              title="No designations yet"
              description="Create department-aware job titles using the form."
            />
          ) : filteredDesignations.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No designations match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-4">Code</th>
                    <th className="px-4 py-4">Designation</th>
                    <th className="px-4 py-4">Department</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDesignations.map((designation) => (
                    <tr
                      key={designation.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4 font-mono text-xs font-bold text-cyan-700">
                        {designation.designationCode}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-bold text-slate-800">
                          {designation.designationName}
                        </div>
                        <Link
                          className="mt-1 block text-xs font-semibold text-violet-600"
                          to={`/job-roles?designationId=${designation.id}`}
                        >
                          View job roles →
                        </Link>
                        {designation.description && (
                          <div className="mt-1 max-w-sm text-xs text-slate-500">
                            {designation.description}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {designation.departmentName ?? "Legacy / not assigned"}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={designation.status} />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="icon-button"
                            disabled={!canEdit}
                            title="Edit designation"
                            onClick={() => edit(designation)}
                          >
                            <Edit3 size={16} />
                          </button>
                          {designation.status === "ACTIVE" && (
                            <button
                              type="button"
                              className="icon-button text-rose-600"
                              disabled={!canDelete}
                              title="Delete designation"
                              onClick={() =>
                                setDesignationToDelete(designation)
                              }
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
        open={Boolean(designationToDelete)}
        title="Delete designation?"
        description={
          designationToDelete
            ? `${designationToDelete.designationName} will be removed from active designation lists. Existing employee/history references are preserved.`
            : undefined
        }
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        onCancel={() => setDesignationToDelete(null)}
        onConfirm={() => void deleteDesignation()}
      />
    </>
  );
}
