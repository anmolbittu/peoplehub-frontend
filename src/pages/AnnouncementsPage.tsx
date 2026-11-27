import { useEffect, useState, type FormEvent } from "react";
import { Edit3, Megaphone, Plus, Trash2 } from "lucide-react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import {
  announcementService,
  type AnnouncementPayload,
} from "../services/announcementService";
import { apiErrorMessage } from "../services/api";
import type { Announcement } from "../types";
import { dateTime } from "../utils/format";

function localDateTimeValue(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function initialForm(): AnnouncementPayload {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return {
    title: "",
    message: "",
    audienceType: "ALL",
    audienceValue: "",
    priority: "NORMAL",
    publishFrom: new Date(now.getTime() - offset * 60_000)
      .toISOString()
      .slice(0, 16),
    publishUntil: "",
    status: "PUBLISHED",
  };
}

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const [items, setItems] = useState<Announcement[]>([]);
  const [form, setForm] = useState<AnnouncementPayload>(initialForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setError("");
    try {
      setItems(
        canManage
          ? await announcementService.all()
          : await announcementService.visible(),
      );
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [canManage]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const payload: AnnouncementPayload = {
      ...form,
      audienceValue: form.audienceType === "ALL" ? "" : form.audienceValue,
      publishUntil: form.publishUntil || undefined,
    };
    try {
      if (editingId) await announcementService.update(editingId, payload);
      else await announcementService.create(payload);
      setEditingId(null);
      setForm(initialForm());
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const edit = (item: Announcement) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      message: item.message,
      audienceType: item.audienceType,
      audienceValue: item.audienceValue ?? "",
      priority: item.priority,
      publishFrom: localDateTimeValue(item.publishFrom),
      publishUntil: localDateTimeValue(item.publishUntil),
      status: item.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Admin/HR can create, schedule, edit and archive targeted company announcements."
      />
      <ErrorAlert message={error} />

      {canManage && (
        <form onSubmit={submit} className="card mb-6 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <Megaphone size={20} className="text-violet-600" />
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                {editingId ? "Edit announcement" : "Publish announcement"}
              </h2>
              <p className="text-sm text-slate-500">
                Target everyone, a role, department, designation, location or
                one employee.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label className="xl:col-span-2">
              <span className="label">Title</span>
              <input
                required
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              <span className="label">Audience</span>
              <select
                className="select"
                value={form.audienceType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    audienceType: e.target.value,
                    audienceValue: "",
                  })
                }
              >
                <option value="ALL">Everyone</option>
                <option value="ROLE">Role</option>
                <option value="DEPARTMENT">Department</option>
                <option value="DESIGNATION">Designation</option>
                <option value="LOCATION">Location</option>
                <option value="EMPLOYEE">Employee</option>
              </select>
            </label>
            <label>
              <span className="label">Priority</span>
              <select
                className="select"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option>NORMAL</option>
                <option>HIGH</option>
                <option>URGENT</option>
              </select>
            </label>
            {form.audienceType === "ROLE" && (
              <label>
                <span className="label">Role</span>
                <select
                  required
                  className="select"
                  value={form.audienceValue}
                  onChange={(e) =>
                    setForm({ ...form, audienceValue: e.target.value })
                  }
                >
                  <option value="">Select role</option>
                  <option>ADMIN</option>
                  <option>HR</option>
                  <option>MANAGER</option>
                  <option>EMPLOYEE</option>
                </select>
              </label>
            )}
            {form.audienceType !== "ALL" && form.audienceType !== "ROLE" && (
              <label>
                <span className="label">
                  {form.audienceType === "EMPLOYEE"
                    ? "Employee code / email"
                    : form.audienceType.charAt(0) +
                      form.audienceType.slice(1).toLowerCase()}
                </span>
                <input
                  required
                  className="input"
                  value={form.audienceValue}
                  onChange={(e) =>
                    setForm({ ...form, audienceValue: e.target.value })
                  }
                  placeholder={
                    form.audienceType === "EMPLOYEE"
                      ? "EMP005 or work email"
                      : "Name, code or ID"
                  }
                />
              </label>
            )}
            <label>
              <span className="label">Publish from</span>
              <input
                required
                type="datetime-local"
                className="input"
                value={form.publishFrom}
                onChange={(e) =>
                  setForm({ ...form, publishFrom: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">Publish until</span>
              <input
                type="datetime-local"
                className="input"
                value={form.publishUntil ?? ""}
                onChange={(e) =>
                  setForm({ ...form, publishUntil: e.target.value })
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
          </div>
          <label className="mt-4 block">
            <span className="label">Message</span>
            <textarea
              required
              className="input min-h-28"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </label>
          <div className="mt-5 flex gap-2">
            <button className="btn-primary">
              <Plus size={16} />
              {editingId ? "Save changes" : "Publish"}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(initialForm());
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {loading ? (
        <LoadingBlock label="Loading announcements…" />
      ) : items.length === 0 ? (
        <EmptyState
          title="No announcements"
          description="Published company messages will appear here."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <span
                      className={`badge ${item.priority === "URGENT" ? "bg-rose-50 text-rose-700" : item.priority === "HIGH" ? "bg-amber-50 text-amber-700" : "bg-violet-50 text-violet-700"}`}
                    >
                      {item.priority}
                    </span>
                    <span className="badge bg-slate-100 text-slate-600">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.audienceType}
                    {item.audienceValue
                      ? ` · ${item.audienceValue}`
                      : ""} · {dateTime(item.publishFrom)}
                  </p>
                </div>
                {canManage && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => edit(item)}
                    >
                      <Edit3 size={16} />
                    </button>
                    {item.status !== "ARCHIVED" && (
                      <button
                        type="button"
                        className="icon-button text-rose-600"
                        onClick={() =>
                          void announcementService
                            .archive(item.id)
                            .then(load)
                            .catch((e) => setError(apiErrorMessage(e)))
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                )}
              </div>
              <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-600 dark:text-slate-300">
                {item.message}
              </p>
              <p className="mt-4 text-xs text-slate-400">
                Published by {item.publishedBy}
              </p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
