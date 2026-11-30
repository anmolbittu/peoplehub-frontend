import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Save,
  Settings2,
  TimerReset,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useWorkspaceAccess } from "../hooks/useWorkspaceAccess";
import { apiErrorMessage } from "../services/api";
import { holidayService } from "../services/holidayService";
import { payrollService } from "../services/payrollService";
import type { Holiday, PayrollSetting } from "../types";
import { shortDate } from "../utils/format";

export default function PayrollSettingsPage() {
  const { navigation } = useWorkspaceAccess();
  const isAdmin = navigation?.role === "ADMIN" && navigation.permissions["PAYROLL_SETTINGS.EDIT"] === true;
  const currentYear = new Date().getFullYear();

  const [setting, setSetting] = useState<PayrollSetting | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [holidayYear, setHolidayYear] = useState(currentYear);
  const [loading, setLoading] = useState(true);
  const [holidayLoading, setHolidayLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    payrollService
      .settings()
      .then(setSetting)
      .catch((exception) => setError(apiErrorMessage(exception)))
      .finally(() => setLoading(false));
  }, []);

  const loadHolidays = useCallback(async () => {
    setHolidayLoading(true);
    try {
      setHolidays(await holidayService.list(holidayYear));
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setHolidayLoading(false);
    }
  }, [holidayYear]);

  useEffect(() => {
    void loadHolidays();
  }, [loadHolidays]);

  const activeHolidays = useMemo(
    () =>
      holidays
        .filter((holiday) => holiday.status === "ACTIVE")
        .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate)),
    [holidays],
  );

  const save = async () => {
    if (!setting || !isAdmin) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { id: _, ...payload } = setting;
      const saved = await payrollService.updateSettings({
        ...payload,
        holidayCalendarCode: "HOLIDAYS_MODULE",
      });
      setSetting(saved);
      setSuccess("Payroll settings saved successfully.");
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Payroll Settings"
        description="Configure payroll timing, shift hours, hour/day LOP, paid leave, overtime and rounding rules."
      />

      <ErrorAlert message={error} />

      {success && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {loading || !setting ? (
        <LoadingBlock />
      ) : (
        <div className="space-y-3">
          <section className="card p-4">
            <SectionTitle
              icon={<Settings2 size={19} />}
              title="General payroll calendar"
              description="Creation day means the day the payroll run is generated. Cutoff day is the attendance/leave cut-off."
            />

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Select
                label="Payroll frequency"
                disabled={!isAdmin}
                value={setting.payrollFrequency}
                onChange={(value) =>
                  setSetting({ ...setting, payrollFrequency: value })
                }
                options={[{ value: "MONTHLY", label: "Monthly" }]}
              />

              <NumberField
                label="Attendance cutoff day"
                value={setting.cutoffDay}
                min={1}
                max={28}
                disabled={!isAdmin}
                onChange={(value) =>
                  setSetting({ ...setting, cutoffDay: value })
                }
              />

              <NumberField
                label="Payroll generation day"
                value={setting.creationDay}
                min={1}
                max={28}
                disabled={!isAdmin}
                onChange={(value) =>
                  setSetting({ ...setting, creationDay: value })
                }
              />

              <NumberField
                label="Salary payment day"
                value={setting.salaryPaymentDay}
                min={1}
                max={31}
                disabled={!isAdmin}
                onChange={(value) =>
                  setSetting({ ...setting, salaryPaymentDay: value })
                }
              />

              <Select
                label="Proration method"
                disabled={!isAdmin}
                value={setting.prorationMethod}
                onChange={(value) =>
                  setSetting({ ...setting, prorationMethod: value })
                }
                options={[
                  { value: "WORKING_DAYS", label: "Actual working days" },
                  { value: "CALENDAR_DAYS", label: "Calendar days" },
                  { value: "FIXED_30", label: "Fixed 30-day divisor" },
                  { value: "FIXED_26", label: "Fixed 26-day divisor" },
                ]}
              />

              <Select
                label="Weekly-off policy"
                disabled={!isAdmin}
                value={setting.weeklyOffPolicy}
                onChange={(value) =>
                  setSetting({ ...setting, weeklyOffPolicy: value })
                }
                options={[
                  { value: "SAT_SUN", label: "Saturday & Sunday" },
                  { value: "SUNDAY_ONLY", label: "Sunday only" },
                  {
                    value: "ALTERNATE_SATURDAY_SUNDAY",
                    label: "Alternate Saturday + Sunday",
                  },
                  { value: "NONE", label: "No fixed weekly off" },
                ]}
              />

              <ToggleCard
                label="Paid holidays"
                description="ACTIVE holidays are paid non-working days and do not create LOP."
                checked={setting.includeHolidaysAsPaid}
                disabled={!isAdmin}
                onChange={(checked) =>
                  setSetting({ ...setting, includeHolidaysAsPaid: checked })
                }
              />

              <ToggleCard
                label="Auto-generate payroll"
                description="Use only after your payroll configuration and readiness checks are stable."
                checked={setting.autoGenerate}
                disabled={!isAdmin}
                onChange={(checked) =>
                  setSetting({ ...setting, autoGenerate: checked })
                }
              />
            </div>
          </section>

          <section className="card p-4">
            <SectionTitle
              icon={<Clock3 size={19} />}
              title="Working hours & LOP"
              description="For your policy, keep 8 hours/day, use employee shift hours when available, and use Working Hours LOP."
            />

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <label>
                <span className="label">Default hours / day</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={24}
                  step="0.25"
                  disabled={!isAdmin}
                  value={setting.defaultHoursPerDay}
                  onChange={(event) =>
                    setSetting({
                      ...setting,
                      defaultHoursPerDay: Number(event.target.value),
                    })
                  }
                />
                <span className="mt-1 block text-xs text-slate-500">
                  Used when no valid shift hours are available.
                </span>
              </label>

              <ToggleCard
                label="Use employee shift hours"
                description="Shift duration overrides the fallback hours, capped at the configured regular day."
                checked={setting.useShiftHours}
                disabled={!isAdmin}
                onChange={(checked) =>
                  setSetting({ ...setting, useShiftHours: checked })
                }
              />

              <Select
                label="LOP calculation"
                disabled={!isAdmin}
                value={setting.lopCalculationMethod}
                onChange={(value) =>
                  setSetting({ ...setting, lopCalculationMethod: value })
                }
                options={[
                  {
                    value: "WORKING_HOURS",
                    label: "Working hours (recommended)",
                  },
                  { value: "PAYABLE_DAYS", label: "Payable days" },
                ]}
              />

              <Select
                label="LOP rounding"
                disabled={!isAdmin}
                value={setting.lopRoundingMethod}
                onChange={(value) =>
                  setSetting({ ...setting, lopRoundingMethod: value })
                }
                options={[
                  { value: "EXACT", label: "Exact hours/minutes" },
                  { value: "MIN_15", label: "Round up to 15 minutes" },
                  { value: "MIN_30", label: "Round up to 30 minutes" },
                  { value: "HOUR_1", label: "Round up to 1 hour" },
                  { value: "HALF_DAY", label: "Round up to half day" },
                ]}
              />

              <ToggleCard
                label="Paid leave = paid hours"
                description="Approved paid leave protects salary and does not create LOP."
                checked={setting.paidLeaveCountsAsPaidHours}
                disabled={!isAdmin}
                onChange={(checked) =>
                  setSetting({
                    ...setting,
                    paidLeaveCountsAsPaidHours: checked,
                  })
                }
              />

              <ToggleCard
                label="Unpaid leave = LOP"
                description="Approved unpaid leave reduces payable hours/days."
                checked={setting.unpaidLeaveCountsAsLop}
                disabled={!isAdmin}
                onChange={(checked) =>
                  setSetting({ ...setting, unpaidLeaveCountsAsLop: checked })
                }
              />

              <Select
                label="Overtime treatment"
                disabled={!isAdmin}
                value={setting.overtimeTreatment}
                onChange={(value) =>
                  setSetting({ ...setting, overtimeTreatment: value })
                }
                options={[
                  {
                    value: "IGNORE",
                    label: "Track only / ignore for regular salary",
                  },
                  {
                    value: "PAY_SEPARATELY",
                    label: "Pay separately (future/custom component)",
                  },
                  { value: "COMP_OFF", label: "Comp-off" },
                ]}
              />

              <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-800 dark:border-violet-900 dark:bg-violet-950/30 dark:text-violet-200">
                <div className="mb-2 flex items-center gap-2 font-black">
                  <TimerReset size={17} /> Example
                </div>
                <p>8h scheduled · 6h worked → 2h LOP.</p>
                <p>8h scheduled · 10h worked → 8h regular + 2h overtime.</p>
              </div>
            </div>
          </section>

          <section className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle
                icon={<CalendarDays size={18} />}
                title="Holidays used by payroll"
                description="Payroll reads ACTIVE holidays directly from the Holidays module."
                compact
              />

              <div className="flex items-center gap-2">
                <select
                  className="select min-w-28"
                  value={holidayYear}
                  onChange={(event) =>
                    setHolidayYear(Number(event.target.value))
                  }
                >
                  {[
                    currentYear - 1,
                    currentYear,
                    currentYear + 1,
                    currentYear + 2,
                  ].map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
                <Link className="btn-secondary" to="/holidays">
                  Manage holidays
                </Link>
              </div>
            </div>

            {holidayLoading ? (
              <div className="mt-4 text-sm text-slate-500">
                Loading holidays…
              </div>
            ) : activeHolidays.length === 0 ? (
              <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:bg-slate-900">
                No active holidays are configured for {holidayYear}.
              </div>
            ) : (
              <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {activeHolidays.map((holiday) => (
                  <div
                    key={holiday.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-slate-900 dark:text-slate-100">
                        {holiday.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {holiday.holidayType ?? "PUBLIC"}
                      </div>
                    </div>
                    <div className="shrink-0 text-sm font-bold text-slate-700 dark:text-slate-300">
                      {shortDate(holiday.holidayDate)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {isAdmin ? (
            <button
              className="btn-primary"
              onClick={() => void save()}
              disabled={saving}
            >
              <Save size={16} />
              {saving ? "Saving…" : "Save payroll settings"}
            </button>
          ) : (
            <p className="text-sm text-slate-500">
              HR can view these settings. Only Admin can change them.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SectionTitle({
  icon,
  title,
  description,
  compact = false,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "" : "mb-6"}>
      <div className="flex items-center gap-3">
        <div className="phase2-icon">{icon}</div>
        <div>
          <h2 className="section-title">{title}</h2>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type="number"
        min={min}
        max={max}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Select({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <select
        className="select"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ToggleCard({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-bold text-slate-900 dark:text-slate-100">
            {label}
          </div>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <input
          type="checkbox"
          className="mt-1 h-5 w-5"
          disabled={disabled}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
      </div>
    </label>
  );
}
