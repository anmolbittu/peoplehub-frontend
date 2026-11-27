import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Plus, Sparkles } from "lucide-react";
import { ErrorAlert, EmptyState, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { holidayService } from "../services/holidayService";
import type { Holiday } from "../types";
import { shortDate } from "../utils/format";

const emptyHoliday = {
  holidayDate: "",
  name: "",
  description: "",
  holidayType: "PUBLIC",
};

export default function HolidaysPage() {
  const { user } = useAuth();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [form, setForm] = useState(emptyHoliday);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const canEdit = user?.role === "ADMIN" || user?.role === "HR";

  const load = useCallback(async () => {
    setLoading(true);

    try {
      setHolidays(await holidayService.list());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addHoliday = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      if (editingId !== null) await holidayService.update(editingId, form);
      else await holidayService.create(form);
      setForm(emptyHoliday);
      setEditingId(null);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Holiday calendar"
        description="Public/company dates apply to everyone; optional dates must be requested and approved by each employee."
      />

      <div className="mb-5">
        <a href="/optional-holidays" className="btn-secondary">
          Optional holiday requests &amp; policy
        </a>
      </div>

      <ErrorAlert message={error} />

      {canEdit && (
        <form
          onSubmit={addHoliday}
          className="card mb-6 grid gap-3 p-5 md:grid-cols-[180px_1fr_1fr_150px_auto]"
        >
          <input
            required
            type="date"
            className="input"
            value={form.holidayDate}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                holidayDate: event.target.value,
              }))
            }
          />

          <input
            required
            className="input"
            placeholder="Holiday name"
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
          />

          <input
            className="input"
            placeholder="Description"
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
          />

          <select
            className="select"
            value={form.holidayType}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                holidayType: event.target.value,
              }))
            }
          >
            <option value="PUBLIC">Public</option>
            <option value="COMPANY">Company</option>
            <option value="OPTIONAL">Optional</option>
          </select>

          <button disabled={saving} className="btn-primary">
            <Plus size={16} />
            {saving ? "Saving…" : editingId !== null ? "Save Changes" : "Add"}
          </button>
          {editingId !== null && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setEditingId(null);
                setForm(emptyHoliday);
              }}
            >
              Cancel
            </button>
          )}
        </form>
      )}

      {loading ? (
        <LoadingBlock label="Loading holidays…" />
      ) : holidays.length === 0 ? (
        <EmptyState
          title="No holidays configured"
          description="HR can create company holidays from this page."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {holidays.map((holiday) => (
            <article key={holiday.id} className="card p-5">
              <div className="flex items-start gap-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600">
                  <Sparkles />
                </div>

                <div className="min-w-0">
                  <div className="font-bold text-slate-900">{holiday.name}</div>
                  <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                    <CalendarDays size={14} />
                    {shortDate(holiday.holidayDate)}
                  </div>
                  <div className="mt-2 inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                    {holiday.holidayType ?? "PUBLIC"}
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    {holiday.description || "No description."}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {holiday.status}
                  </p>
                  {canEdit && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        className="btn-secondary"
                        onClick={() => {
                          setEditingId(holiday.id);
                          setForm({
                            holidayDate: holiday.holidayDate,
                            name: holiday.name,
                            description: holiday.description ?? "",
                            holidayType: holiday.holidayType ?? "COMPANY",
                          });
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        disabled={saving}
                        className="btn-secondary"
                        onClick={async () => {
                          setSaving(true);
                          setError("");
                          try {
                            await holidayService.setStatus(
                              holiday.id,
                              holiday.status === "ACTIVE"
                                ? "INACTIVE"
                                : "ACTIVE",
                            );
                            await load();
                          } catch (e) {
                            setError(apiErrorMessage(e));
                          } finally {
                            setSaving(false);
                          }
                        }}
                      >
                        {holiday.status === "ACTIVE"
                          ? "Deactivate"
                          : "Activate"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
