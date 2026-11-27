import { useEffect, useState } from "react";

const statuses = ["ACTIVE", "DEACTIVATED", "RESIGNED", "TERMINATED"] as const;

export function EmployeeStatusDialog({
  open,
  currentStatus,
  onClose,
  onSave,
}: {
  open: boolean;
  currentStatus: string;
  onClose: () => void;
  onSave: (status: string) => Promise<void>;
}) {
  const [status, setStatus] = useState(currentStatus || "ACTIVE");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setStatus(currentStatus || "ACTIVE");
  }, [currentStatus, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900">
        <h2 className="text-xl font-black">Change employee status</h2>
        <p className="mt-1 text-sm text-slate-500">
          Non-active employees lose login access and disappear from active
          dashboard counts.
        </p>

        <label className="mt-5 block">
          <span className="label">Status</span>
          <select
            className="select"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {statuses.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            onClick={() => {
              setSaving(true);
              void onSave(status).finally(() => setSaving(false));
            }}
          >
            {saving ? "Saving…" : "Save status"}
          </button>
        </div>
      </div>
    </div>
  );
}
