export interface ProjectProgress {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionPercentage: number;
}

export function ProjectProgressCard({
  projectName,
  progress,
}: {
  projectName: string;
  progress: ProjectProgress;
}) {
  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-violet-600">
            Project progress
          </p>
          <h3 className="mt-1 text-lg font-black text-slate-900 dark:text-white">
            {projectName}
          </h3>
        </div>

        <strong className="text-2xl font-black text-violet-600">
          {progress.completionPercentage}%
        </strong>
      </div>

      <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-violet-600 transition-all"
          style={{ width: `${progress.completionPercentage}%` }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Stat label="Total" value={progress.totalTasks} />
        <Stat label="Completed" value={progress.completedTasks} />
        <Stat label="In progress" value={progress.inProgressTasks} />
        <Stat label="Overdue" value={progress.overdueTasks} />
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 font-black">{value}</div>
    </div>
  );
}
