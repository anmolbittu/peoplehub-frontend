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
import { employeeLevelService } from "../services/employeeLevelService";
import type { Department, Designation, EmployeeLevel } from "../types";

interface DesignationFormState {
  designationCode: string;
  designationName: string;
  departmentId: number | null;
  minimumLevelId: number | null;
  maximumLevelId: number | null;
  description: string;
}

const emptyForm: DesignationFormState = {
  designationCode: "",
  designationName: "",
  departmentId: null,
  minimumLevelId: null,
  maximumLevelId: null,
  description: "",
};

export default function DesignationsPage() {
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [levels, setLevels] = useState<EmployeeLevel[]>([]);
  const [form, setForm] = useState<DesignationFormState>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [designationToDelete, setDesignationToDelete] =
    useState<Designation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [designationResult, departmentResult, levelResult] =
        await Promise.allSettled([
          designationService.list(),
          departmentService.list(),
          employeeLevelService.active(),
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
      if (levelResult.status === "fulfilled") {
        setLevels(levelResult.value);
      } else {
        setLevels([]);
        if (designationResult.status === "fulfilled")
          setError(
            "Designations loaded, but employee levels failed: " +
              apiErrorMessage(levelResult.reason),
          );
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeDepartments = useMemo(
    () => departments.filter((department) => department.status === "ACTIVE"),
    [departments],
  );

  const sortedLevels = useMemo(
    () => [...levels].sort((a, b) => a.rankOrder - b.rankOrder),
    [levels],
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
    setEditingId(null);
    setForm(emptyForm);
  };

  const edit = (designation: Designation) => {
    setEditingId(designation.id);
    setForm({
      designationCode: designation.designationCode,
      designationName: designation.designationName,
      departmentId: designation.departmentId ?? null,
      minimumLevelId: designation.minimumLevelId ?? null,
      maximumLevelId: designation.maximumLevelId ?? null,
      description: designation.description ?? "",
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (!form.departmentId || !form.minimumLevelId || !form.maximumLevelId) {
        throw new Error(
          "Department, minimum level and maximum level are required.",
        );
      }

      const minLevel = levels.find((item) => item.id === form.minimumLevelId);
      const maxLevel = levels.find((item) => item.id === form.maximumLevelId);
      if (minLevel && maxLevel && minLevel.rankOrder > maxLevel.rankOrder) {
        throw new Error("Minimum level cannot be higher than maximum level.");
      }

      const payload = {
        designationCode: form.designationCode.trim().toUpperCase(),
        designationName: form.designationName.trim(),
        departmentId: form.departmentId,
        minimumLevelId: form.minimumLevelId,
        maximumLevelId: form.maximumLevelId,
        description: form.description.trim() || undefined,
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
      />

      <ErrorAlert message={error} />
      {notice && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[430px_1fr]">
        <form onSubmit={save} className="card h-fit p-6">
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
                  Department, title, code and allowed level range are editable.
                </p>
              </div>
            </div>

            {editingId && (
              <button
                type="button"
                className="icon-button"
                onClick={resetForm}
                title="Cancel edit"
              >
                <X size={16} />
              </button>
            )}
          </div>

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

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">Minimum level</span>
              <select
                required
                className="select"
                value={form.minimumLevelId ?? ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    minimumLevelId: event.target.value
                      ? Number(event.target.value)
                      : null,
                  }))
                }
              >
                <option value="">Select</option>
                {sortedLevels.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.levelCode} - {level.levelName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="label">Maximum level</span>
              <select
                required
                className="select"
                value={form.maximumLevelId ?? ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    maximumLevelId: event.target.value
                      ? Number(event.target.value)
                      : null,
                  }))
                }
              >
                <option value="">Select</option>
                {sortedLevels.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.levelCode} - {level.levelName}
                  </option>
                ))}
              </select>
            </label>
          </div>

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

          <button disabled={saving} className="btn-primary mt-5 w-full">
            {editingId ? <Edit3 size={16} /> : <Plus size={16} />}
            {saving
              ? "Saving…"
              : editingId
                ? "Update designation"
                : "Add designation"}
          </button>
        </form>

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
                    <th className="px-4 py-4">Allowed Levels</th>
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
                        {designation.minimumLevelCode &&
                        designation.maximumLevelCode ? (
                          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                            {designation.minimumLevelCode} →{" "}
                            {designation.maximumLevelCode}
                          </span>
                        ) : (
                          <span className="text-slate-400">Not configured</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={designation.status} />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="icon-button"
                            title="Edit designation"
                            onClick={() => edit(designation)}
                          >
                            <Edit3 size={16} />
                          </button>
                          {designation.status === "ACTIVE" && (
                            <button
                              type="button"
                              className="icon-button text-rose-600"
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
