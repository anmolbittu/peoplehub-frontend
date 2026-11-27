import { AlertTriangle, CheckCircle2, X } from "lucide-react";

export type ActionDialogTone = "primary" | "success" | "danger";

interface ActionDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ActionDialogTone;
  busy?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
  inputValue?: string;
  inputRequired?: boolean;
  confirmDisabled?: boolean;
  multiline?: boolean;
  onInputChange?: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ActionDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  busy = false,
  inputLabel,
  inputPlaceholder,
  inputValue = "",
  inputRequired = false,
  confirmDisabled: blockConfirmation = false,
  multiline = false,
  onInputChange,
  onCancel,
  onConfirm,
}: ActionDialogProps) {
  if (!open) return null;

  const confirmDisabled =
    busy || blockConfirmation || (inputRequired && !inputValue.trim());

  const iconClass =
    tone === "danger"
      ? "bg-rose-50 text-rose-600 dark:bg-rose-500/10"
      : tone === "success"
        ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
        : "bg-violet-50 text-violet-600 dark:bg-violet-500/10";

  const confirmClass =
    tone === "danger"
      ? "bg-rose-600 hover:bg-rose-700"
      : tone === "success"
        ? "bg-emerald-600 hover:bg-emerald-700"
        : "bg-violet-600 hover:bg-violet-700";

  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-dialog-title"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target && !busy) onCancel();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-7">
        <div className="flex items-start gap-4">
          <div
            className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${iconClass}`}
          >
            {tone === "danger" ? (
              <AlertTriangle size={21} />
            ) : (
              <CheckCircle2 size={21} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="action-dialog-title"
                  className="text-lg font-black text-slate-900 dark:text-white"
                >
                  {title}
                </h2>
                {description && (
                  <p className="mt-1.5 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    {description}
                  </p>
                )}
              </div>

              <button
                type="button"
                className="icon-button shrink-0"
                onClick={onCancel}
                disabled={busy}
                aria-label="Close dialog"
              >
                <X size={16} />
              </button>
            </div>

            {inputLabel && (
              <label className="mt-5 block">
                <span className="label">{inputLabel}</span>
                {multiline ? (
                  <textarea
                    autoFocus
                    className="input min-h-24 resize-y"
                    value={inputValue}
                    placeholder={inputPlaceholder}
                    onChange={(event) => onInputChange?.(event.target.value)}
                  />
                ) : (
                  <input
                    autoFocus
                    className="input"
                    value={inputValue}
                    placeholder={inputPlaceholder}
                    onChange={(event) => onInputChange?.(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !confirmDisabled)
                        onConfirm();
                    }}
                  />
                )}
              </label>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                className="btn-secondary"
                onClick={onCancel}
                disabled={busy}
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${confirmClass}`}
                onClick={onConfirm}
                disabled={confirmDisabled}
              >
                {busy ? "Please wait…" : confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
