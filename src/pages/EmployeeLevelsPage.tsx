import { useEffect, useState, type FormEvent } from "react";
import { Edit3, Plus, Trash2 } from "lucide-react";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { apiErrorMessage } from "../services/api";
import {
  employeeLevelService,
  type EmployeeLevelPayload,
} from "../services/employeeLevelService";
import type { EmployeeLevel } from "../types";

const emptyForm: EmployeeLevelPayload = {
  levelCode: "",
  levelName: "",
  rankOrder: 1,
  description: "",
  status: "ACTIVE",
};

export default function EmployeeLevelsPage() {
  const [items, setItems] = useState<EmployeeLevel[]>([]);
  const [form, setForm] = useState<EmployeeLevelPayload>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setItems(await employeeLevelService.list());
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      if (editingId) await employeeLevelService.update(editingId, form);
      else await employeeLevelService.create(form);
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const edit = (item: EmployeeLevel) => {
    setEditingId(item.id);
    setForm({
      levelCode: item.levelCode,
      levelName: item.levelName,
      rankOrder: item.rankOrder,
      description: item.description ?? "",
      status: item.status,
    });
  };

  return (
    <>
      <PageHeader
        title="Employee Levels"
        description="Maintain L1, L2, L3 and other employee grades independently from department and designation."
      />
      <ErrorAlert message={error} />
      <form onSubmit={submit} className="card mb-6 p-5 sm:p-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <label>
            <span className="label">Level code</span>
            <input
              className="input"
              required
              value={form.levelCode}
              onChange={(e) =>
                setForm({ ...form, levelCode: e.target.value.toUpperCase() })
              }
            />
          </label>
          <label>
            <span className="label">Level name</span>
            <input
              className="input"
              required
              value={form.levelName}
              onChange={(e) => setForm({ ...form, levelName: e.target.value })}
            />
          </label>
          <label>
            <span className="label">Rank</span>
            <input
              className="input"
              min={0}
              type="number"
              required
              value={form.rankOrder}
              onChange={(e) =>
                setForm({ ...form, rankOrder: Number(e.target.value) })
              }
            />
          </label>
          <label>
            <span className="label">Status</span>
            <select
              className="select"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option>ACTIVE</option>
              <option>INACTIVE</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button className="btn-primary" type="submit">
              <Plus size={16} />
              {editingId ? "Update" : "Add"}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </div>
        <label className="mt-4 block">
          <span className="label">Description</span>
          <input
            className="input"
            value={form.description ?? ""}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
      </form>
      {loading ? (
        <LoadingBlock />
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table min-w-[700px]">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Rank</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="font-bold">{item.levelCode}</td>
                    <td>{item.levelName}</td>
                    <td>{item.rankOrder}</td>
                    <td>
                      <span className="badge bg-violet-50 text-violet-700">
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex gap-2">
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() => edit(item)}
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          className="icon-button text-rose-600"
                          type="button"
                          onClick={() =>
                            void employeeLevelService
                              .deactivate(item.id)
                              .then(load)
                              .catch((e) => setError(apiErrorMessage(e)))
                          }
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
        </section>
      )}
    </>
  );
}
