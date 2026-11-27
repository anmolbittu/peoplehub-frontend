import { useEffect, useState, type FormEvent } from "react";
import { BookOpenCheck, CheckCircle2, Edit3, Plus, Trash2 } from "lucide-react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { policyService, type PolicyPayload } from "../services/policyService";
import type { Policy } from "../types";
import { shortDate } from "../utils/format";

const emptyForm: PolicyPayload = {
  title: "",
  category: "GENERAL",
  version: "1.0",
  effectiveDate: new Date().toISOString().slice(0, 10),
  description: "",
  attachmentUrl: "",
  acknowledgementRequired: false,
  status: "PUBLISHED",
};

export default function PoliciesPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN";
  const canReadAll = user?.role === "ADMIN" || user?.role === "HR";
  const [items, setItems] = useState<Policy[]>([]);
  const [form, setForm] = useState<PolicyPayload>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setItems(
        canReadAll ? await policyService.all() : await policyService.visible(),
      );
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, [canReadAll]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) await policyService.update(editingId, form);
      else await policyService.create(form);
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (ex) {
      setError(apiErrorMessage(ex));
    }
  };
  const edit = (item: Policy) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      version: item.version,
      effectiveDate: item.effectiveDate,
      description: item.description ?? "",
      attachmentUrl: item.attachmentUrl ?? "",
      acknowledgementRequired: item.acknowledgementRequired,
      status: item.status,
    });
  };

  return (
    <>
      <PageHeader
        title="Policies"
        description="Company policies, effective dates and employee acknowledgements."
      />
      <ErrorAlert message={error} />
      {canManage && (
        <form onSubmit={submit} className="card mb-6 p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label>
              <span className="label">Title</span>
              <input
                required
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              <span className="label">Category</span>
              <input
                required
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </label>
            <label>
              <span className="label">Version</span>
              <input
                required
                className="input"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
              />
            </label>
            <label>
              <span className="label">Effective date</span>
              <input
                required
                type="date"
                className="input"
                value={form.effectiveDate}
                onChange={(e) =>
                  setForm({ ...form, effectiveDate: e.target.value })
                }
              />
            </label>
            <label className="md:col-span-2">
              <span className="label">Attachment URL</span>
              <input
                className="input"
                value={form.attachmentUrl ?? ""}
                onChange={(e) =>
                  setForm({ ...form, attachmentUrl: e.target.value })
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
                <option>DRAFT</option>
                <option>PUBLISHED</option>
                <option>ARCHIVED</option>
              </select>
            </label>
            <label className="flex items-end gap-2 pb-2">
              <input
                type="checkbox"
                checked={form.acknowledgementRequired}
                onChange={(e) =>
                  setForm({
                    ...form,
                    acknowledgementRequired: e.target.checked,
                  })
                }
              />
              Acknowledgement required
            </label>
          </div>
          <label className="mt-4 block">
            <span className="label">Description</span>
            <textarea
              className="input min-h-28"
              value={form.description ?? ""}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </label>
          <div className="mt-4 flex gap-2">
            <button className="btn-primary">
              <Plus size={16} />
              {editingId ? "Update policy" : "Add policy"}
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
        </form>
      )}
      {loading ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <EmptyState
          title="No policies"
          description="Published policies will appear here."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <BookOpenCheck className="text-violet-600" size={20} />
                  <div>
                    <h2 className="font-black text-slate-900 dark:text-white">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.category} · v{item.version} · Effective{" "}
                      {shortDate(item.effectiveDate)}
                    </p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex gap-2">
                    <button className="icon-button" onClick={() => edit(item)}>
                      <Edit3 size={16} />
                    </button>
                    <button
                      className="icon-button text-rose-600"
                      onClick={() =>
                        void policyService
                          .remove(item.id)
                          .then(load)
                          .catch((e) => setError(apiErrorMessage(e)))
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">
                {item.description || "No description."}
              </p>
              {item.acknowledgementRequired && !canManage && (
                <button
                  className="btn-secondary mt-4"
                  onClick={() =>
                    void policyService
                      .acknowledge(item.id)
                      .then(load)
                      .catch((e) => setError(apiErrorMessage(e)))
                  }
                >
                  <CheckCircle2 size={16} />
                  Acknowledge
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
