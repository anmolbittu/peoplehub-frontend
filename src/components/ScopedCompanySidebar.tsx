import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Gauge,
  IdCard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { navGroups } from "./PlatformSidebar";
import { API_ORIGIN } from "../services/api";

export function ScopedCompanySidebar({
  companyName,
  companySlug,
  role,
  module,
  onModule,
  onLogout,
}: {
  companyName: string;
  companySlug: string;
  role: string;
  module: string;
  onModule: (value: string) => void;
  onLogout: () => void;
}) {
  const [opened, setOpened] = useState<Record<string, boolean>>({
    People: true,
  });
  const [logoError, setLogoError] = useState<string | null>(null);
  const isAdmin = ["ADMIN", "HR"].includes(role);
  const buttons = isAdmin ? navGroups : [];
  const menu = (label: string, Icon: typeof Gauge) => (
    <button
      type="button"
      key={label}
      onClick={() => onModule(label)}
      className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition-all ${module === label ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-950/30" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}
    >
      <Icon size={18} />
      {label}
    </button>
  );
  return (
    <aside className="sidebar-panel flex w-full shrink-0 flex-col border-r border-white/10 px-4 py-5 text-white shadow-2xl md:sticky md:top-0 md:h-screen md:w-72">
      <div className="mb-5 border-b border-white/10 px-2 pb-5">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-lg shadow-violet-950/30">
            {logoError !== companySlug ? (
              <img
                src={`${API_ORIGIN}/api/v1/branding/${companySlug}/logo`}
                alt={`${companyName} logo`}
                className="h-full w-full object-contain"
                onError={() => setLogoError(companySlug)}
              />
            ) : (
              <ShieldCheck size={23} />
            )}
          </span>
          <div>
            <p className="font-black tracking-tight">{companyName}</p>
            <p className="text-xs font-semibold text-slate-400">
              {role} · Iiiqbets HRMS
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Company code: {companySlug}
        </p>
      </div>
      <nav
        aria-label="Company HRMS navigation"
        className="min-h-0 flex-1 overflow-y-auto pr-1"
      >
        {menu("Company Dashboard", Gauge)}
        {menu("My Attendance", Gauge)}
        {menu("My Leave", Gauge)}
        {menu("My Payslips", Gauge)}
        {buttons.map((group) => {
          const Icon = group.icon;
          const active = group.items.some((item) => item.label === module);
          const expanded = opened[group.label] ?? active;
          return (
            <div key={group.label}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() =>
                  setOpened((v) => ({ ...v, [group.label]: !expanded }))
                }
                className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition ${active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}
              >
                <Icon size={18} />
                <span className="flex-1">{group.label}</span>
                {expanded ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronRight size={16} />
                )}
              </button>
              {expanded && (
                <div className="ml-3 mt-1 border-l border-white/10 pl-3">
                  {group.items.map((item) => menu(item.label, item.icon))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="sidebar-user-card mt-4 rounded-3xl p-3">
        <div className="flex items-center gap-3 p-1">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600">
            <IdCard size={19} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{companyName}</p>
            <p className="truncate text-xs text-slate-400">{role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
