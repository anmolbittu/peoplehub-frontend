import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { Plus, X } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { jobRoleService, type JobRole } from "../services/jobRoleService";
import { departmentService } from "../services/departmentService";
import { designationService } from "../services/designationService";
import { apiErrorMessage } from "../services/api";
import type { Department, Designation } from "../types";
export default function JobRolesPage() {
  const { navigation } = useWorkspaceAccess();
  const canCreate = navigation?.permissions["DESIGNATIONS.CREATE"] === true;
  const canEdit = navigation?.permissions["DESIGNATIONS.EDIT"] === true;
  const canDelete = navigation?.permissions["DESIGNATIONS.DELETE"] === true;
  const [params, setParams] = useSearchParams();
  const filterId = params.get("designationId");
  const [formOpen, setFormOpen] = useState(false);
  const [rows, setRows] = useState<JobRole[]>([]),
    [departments, setDepartments] = useState<Department[]>([]),
    [designations, setDesignations] = useState<Designation[]>([]);
  const [department, setDepartment] = useState(""),
    [designation, setDesignation] = useState(""),
    [code, setCode] = useState(""),
    [name, setName] = useState(""),
    [responsibilities, setResponsibilities] = useState(""),
    [search, setSearch] = useState(""),
    [error, setError] = useState(""),
    [editing, setEditing] = useState<number | null>(null),
    [busy, setBusy] = useState(false),
    [reactivate, setReactivate] = useState(false);
  async function load() {
    try {
      const [r, d, p] = await Promise.allSettled([
        jobRoleService.list(),
        departmentService.list(),
        designationService.list(),
      ]);
      setRows(r.status === "fulfilled" ? r.value : []);
      setDepartments(d.status === "fulfilled" ? d.value : []);
      setDesignations(p.status === "fulfilled" ? p.value : []);
      setError(
        [r, d, p]
          .map((v, i) =>
            v.status === "rejected"
              ? ["Job roles", "Departments", "Designations"][i] +
                ": " +
                apiErrorMessage(v.reason)
              : "",
          )
          .filter(Boolean)
          .join("; "),
      );
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (!filterId) return;
    const d = designations.find((d) => String(d.id) === filterId);
    if (d) {
      setDepartment(String(d.departmentId ?? ""));
      setDesignation(String(d.id));
    }
  }, [filterId, designations]);
  function reset() {
    setFormOpen(false);
    setReactivate(false);
    setEditing(null);
    setDepartment("");
    setDesignation("");
    setCode("");
    setName("");
    setResponsibilities("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        designationId: Number(designation),
        roleCode: code.trim(),
        roleName: name.trim(),
        responsibilities,
        reactivate,
      };
      if (editing) await jobRoleService.update(editing, payload);
      else await jobRoleService.create(payload);
      reset();
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function deactivate(id: number) {
    if (!window.confirm("Deactivate this job role?")) return;
    setBusy(true);
    setError("");
    try {
      await jobRoleService.deactivate(id);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Job Roles"
        description="Manage responsibilities linked to departments and designations."
        actions={canCreate ? (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              reset();
              setError("");
              const d = designations.find((d) => String(d.id) === filterId);
              if (d) {
                setDepartment(String(d.departmentId ?? ""));
                setDesignation(String(d.id));
              }
              setFormOpen(true);
            }}
          >
            <Plus size={16} /> Add Job Role
          </button>
        ) : undefined}
      />
      {error && (
        <p role="alert" className="text-rose-600">
          {error}
        </p>
      )}
      {formOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-slate-950/55 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Manage job role"
        >
          <form
            onSubmit={save}
            className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-3"
          >
            <div className="flex justify-between">
              <h2 className="font-semibold">
                {editing ? "Edit Job Role" : "Add Job Role"}
              </h2>
              <button
                type="button"
                disabled={busy}
                onClick={reset}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            {error && (
              <p role="alert" className="text-rose-600">
                {error}
              </p>
            )}
            <label className="label">
              Department
              <select
                required
                className="select"
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setDesignation("");
                }}
              >
                <option value="">Select department</option>
                {departments
                  .filter((d) => d.status === "ACTIVE")
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.departmentName}
                    </option>
                  ))}
              </select>
            </label>
            <label className="label">
              Designation
              <select
                required
                className="select"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              >
                <option value="">Select designation</option>
                {designations
                  .filter(
                    (d) =>
                      d.status === "ACTIVE" &&
                      String(d.departmentId) === department,
                  )
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.designationName}
                    </option>
                  ))}
              </select>
            </label>
            <label className="label">
              Code
              <input
                required
                maxLength={40}
                className="input"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <label className="label">
              Name
              <input
                required
                maxLength={120}
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="label">
              Responsibilities
              <textarea
                className="input"
                value={responsibilities}
                onChange={(e) => setResponsibilities(e.target.value)}
              />
            </label>
            {editing &&
              rows.find((r) => r.id === editing)?.status === "INACTIVE" && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={reactivate}
                    onChange={(e) => setReactivate(e.target.checked)}
                  />{" "}
                  Reactivate this job role
                </label>
              )}
            <button
              className="btn-primary"
              disabled={busy || !designation || !code.trim() || !name.trim()}
            >
              Save
            </button>{" "}
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={reset}
            >
              Cancel
            </button>
          </form>
        </div>
      )}
      <section className="table-shell p-4 overflow-x-auto">
        {filterId && (
          <button
            type="button"
            className="btn-secondary mb-3"
            onClick={() => setParams({})}
          >
            Show all job roles
          </button>
        )}
        <input
          className="input mb-3"
          placeholder="Search job role, designation or department"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {[
                "Code",
                "Job role",
                "Designation",
                "Department",
                "Status",
                "Actions",
              ].map((h) => (
                <th key={h} className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((r) => !filterId || String(r.designationId) === filterId)
              .filter((r) =>
                [r.roleCode, r.roleName, r.designationName, r.departmentName]
                  .join(" ")
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-3">{r.roleCode}</td>
                  <td>{r.roleName}</td>
                  <td>{r.designationName}</td>
                  <td>{r.departmentName}</td>
                  <td>{r.status}</td>
                  <td>
                    <button
                      type="button"
                      disabled={busy || !canEdit}
                      onClick={() => {
                        setReactivate(false);
                        setEditing(r.id);
                        setFormOpen(true);
                        setError("");
                        setDepartment(String(r.departmentId ?? ""));
                        setDesignation(String(r.designationId));
                        setCode(r.roleCode);
                        setName(r.roleName);
                        setResponsibilities(r.responsibilities ?? "");
                      }}
                    >
                      Edit
                    </button>
                    {r.status === "ACTIVE" && (
                      <button
                        type="button"
                        className="ml-3 text-rose-600"
                        disabled={busy || !canDelete}
                        onClick={() => void deactivate(r.id)}
                      >
                        Deactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
