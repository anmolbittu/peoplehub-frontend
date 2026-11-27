import { Laptop, PackagePlus, RotateCcw, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { EmployeePicker } from "../components/EmployeePicker";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { assetService } from "../services/assetService";
import type { Asset, AssetAssignment, Employee } from "../types";
import { money, shortDate } from "../utils/format";

export default function AssetsPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assignments, setAssignments] = useState<AssetAssignment[]>([]);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    assetCode: "",
    assetName: "",
    assetType: "Laptop",
    serialNumber: "",
    purchaseDate: "",
    purchaseCost: "",
    notes: "",
  });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      if (canManage) {
        setAssets(await assetService.list());
        if (employee)
          setAssignments(await assetService.forEmployee(employee.id));
      } else if (user?.employeeId) {
        setAssignments(await assetService.mine());
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [canManage, employee?.id, user?.employeeId]);

  const createAsset = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await assetService.create({
        ...form,
        purchaseCost: form.purchaseCost ? Number(form.purchaseCost) : undefined,
      });
      setForm({
        assetCode: "",
        assetName: "",
        assetType: "Laptop",
        serialNumber: "",
        purchaseDate: "",
        purchaseCost: "",
        notes: "",
      });
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const assign = async () => {
    if (!employee || !selectedAssetId) return;
    try {
      await assetService.assign(Number(selectedAssetId), {
        employeeId: employee.id,
        assignedDate: new Date().toISOString().slice(0, 10),
        conditionOnAssignment: "GOOD",
      });
      setSelectedAssetId("");
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const returnAsset = async (assignmentId: number) => {
    const condition = window.prompt("Condition on return", "GOOD") ?? "GOOD";
    try {
      await assetService.returnAsset(assignmentId, {
        conditionOnReturn: condition,
      });
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title={canManage ? "Assets" : "My Assets"}
        description={
          canManage
            ? "Track company equipment and complete assignment/return history."
            : "View equipment currently or previously assigned to you."
        }
      />
      <ErrorAlert message={error} />

      {canManage && (
        <div className="space-y-5">
          <form
            className="card p-5 sm:p-6"
            onSubmit={(event) => void createAsset(event)}
          >
            <div className="mb-5 flex items-center gap-3">
              <div className="phase2-icon">
                <PackagePlus size={19} />
              </div>
              <div>
                <h2 className="section-title">Add asset</h2>
                <p className="text-sm text-slate-500">
                  Create inventory before assigning equipment.
                </p>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <label>
                <span className="label">Asset code</span>
                <input
                  required
                  className="input"
                  value={form.assetCode}
                  onChange={(e) =>
                    setForm({ ...form, assetCode: e.target.value })
                  }
                  placeholder="LAP-001"
                />
              </label>
              <label>
                <span className="label">Asset name</span>
                <input
                  required
                  className="input"
                  value={form.assetName}
                  onChange={(e) =>
                    setForm({ ...form, assetName: e.target.value })
                  }
                  placeholder="Dell Latitude 7450"
                />
              </label>
              <label>
                <span className="label">Type</span>
                <input
                  required
                  className="input"
                  value={form.assetType}
                  onChange={(e) =>
                    setForm({ ...form, assetType: e.target.value })
                  }
                />
              </label>
              <label>
                <span className="label">Serial number</span>
                <input
                  className="input"
                  value={form.serialNumber}
                  onChange={(e) =>
                    setForm({ ...form, serialNumber: e.target.value })
                  }
                />
              </label>
              <label>
                <span className="label">Purchase date</span>
                <input
                  type="date"
                  className="input"
                  value={form.purchaseDate}
                  onChange={(e) =>
                    setForm({ ...form, purchaseDate: e.target.value })
                  }
                />
              </label>
              <label>
                <span className="label">Purchase cost</span>
                <input
                  type="number"
                  className="input"
                  value={form.purchaseCost}
                  onChange={(e) =>
                    setForm({ ...form, purchaseCost: e.target.value })
                  }
                />
              </label>
              <label className="md:col-span-2">
                <span className="label">Notes</span>
                <input
                  className="input"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </label>
            </div>
            <button className="btn-primary mt-5">
              <PackagePlus size={16} />
              Create asset
            </button>
          </form>

          <EmployeePicker
            value={employee?.id}
            onChange={setEmployee}
            label="Assign asset to employee"
          />

          {employee && (
            <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-end">
              <label className="flex-1">
                <span className="label">Available asset</span>
                <select
                  className="select"
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                >
                  <option value="">Select available asset</option>
                  {assets
                    .filter((asset) => asset.status === "AVAILABLE")
                    .map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.assetCode} · {asset.assetName}
                      </option>
                    ))}
                </select>
              </label>
              <button
                type="button"
                className="btn-primary"
                disabled={!selectedAssetId}
                onClick={() => void assign()}
              >
                <UserPlus size={16} />
                Assign
              </button>
            </div>
          )}
        </div>
      )}

      <section className="mt-6">
        {loading ? (
          <LoadingBlock />
        ) : canManage && !employee ? (
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {assets.map((asset) => (
              <article key={asset.id} className="card p-5">
                <div className="flex justify-between gap-3">
                  <div className="phase2-icon">
                    <Laptop size={20} />
                  </div>
                  <StatusBadge status={asset.status} />
                </div>
                <p className="mt-4 text-xs font-bold uppercase tracking-wider text-violet-600">
                  {asset.assetCode}
                </p>
                <h3 className="mt-1 text-lg font-black text-slate-900">
                  {asset.assetName}
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  {asset.assetType} · {asset.serialNumber || "No serial"}
                </p>
                <p className="mt-4 font-bold text-slate-800">
                  {asset.purchaseCost
                    ? money(asset.purchaseCost)
                    : "Cost not recorded"}
                </p>
              </article>
            ))}
          </div>
        ) : assignments.length === 0 ? (
          <EmptyState title="No asset assignments" />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {assignments.map((assignment) => (
              <article key={assignment.id} className="card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-violet-600">
                      {assignment.assetCode}
                    </p>
                    <h3 className="mt-1 text-lg font-black text-slate-900">
                      {assignment.assetName}
                    </h3>
                    <p className="mt-2 text-sm text-slate-500">
                      {assignment.employeeCode} · {assignment.employeeName}
                    </p>
                  </div>
                  <StatusBadge
                    status={assignment.active ? "ASSIGNED" : "RETURNED"}
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <span className="text-slate-400">Assigned</span>
                    <p className="mt-1 font-bold text-slate-700">
                      {shortDate(assignment.assignedDate)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <span className="text-slate-400">Returned</span>
                    <p className="mt-1 font-bold text-slate-700">
                      {shortDate(assignment.returnedDate)}
                    </p>
                  </div>
                </div>
                {canManage && assignment.active && (
                  <button
                    type="button"
                    className="btn-secondary mt-4"
                    onClick={() => void returnAsset(assignment.id)}
                  >
                    <RotateCcw size={15} />
                    Return asset
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
