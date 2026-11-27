import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: "violet" | "emerald" | "rose" | "amber" | "cyan";
  helper?: string;
}

const toneClasses = {
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  cyan: "bg-cyan-50 text-cyan-600 ring-cyan-100",
};

/** KPI card used on the dashboard. */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "violet",
  helper,
}: StatCardProps) {
  return (
    <div className="card group p-5 transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(15,23,42,0.09)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-black tracking-tight text-slate-950">
            {value}
          </p>
          {helper && (
            <p className="mt-2 text-xs font-medium text-slate-400">{helper}</p>
          )}
        </div>

        <div
          className={`rounded-2xl p-3 ring-1 transition group-hover:scale-105 ${toneClasses[tone]}`}
        >
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}
