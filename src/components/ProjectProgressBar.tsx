interface ProjectProgressBarProps {
  value: number;
  timeValue?: number;
  behindSchedule?: boolean;
  compact?: boolean;
}

function clamp(value: number) {
  return Math.max(0, Math.min(100, Math.round(value || 0)));
}

export function ProjectProgressBar({
  value,
  timeValue,
  behindSchedule = false,
  compact = false,
}: ProjectProgressBarProps) {
  const progress = clamp(value);
  const timeProgress = timeValue == null ? null : clamp(timeValue);

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2.5"}>
      <div className="flex items-center justify-between gap-3 text-xs font-bold">
        <span className="text-slate-500">Project completion</span>
        <span className={behindSchedule ? "text-amber-600" : "text-violet-700"}>
          {progress}%
        </span>
      </div>

      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {!compact && timeProgress != null && (
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>Time used: {timeProgress}%</span>
          {behindSchedule && (
            <span className="font-bold text-amber-600">Behind schedule</span>
          )}
        </div>
      )}
    </div>
  );
}
