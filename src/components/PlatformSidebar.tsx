import { useState } from "react";
import {
  BadgeIndianRupee,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CirclePlus,
  Clock3,
  FileText,
  Gauge,
  IdCard,
  Layers3,
  LogOut,
  Settings2,
  ShieldCheck,
  Star,
  UsersRound,
} from "lucide-react";
import type { Company } from "../services/saasService";

type Menu = { label: string; icon: typeof Gauge };
type MenuGroup = { label: string; icon: typeof Gauge; items: Menu[] };

export const navGroups: MenuGroup[] = [
  {
    label: "People",
    icon: UsersRound,
    items: [
      { label: "Employees", icon: UsersRound },
      { label: "Departments", icon: Building2 },
      { label: "Designations", icon: IdCard },
      { label: "Employee Levels", icon: Gauge },
      { label: "Shifts", icon: Clock3 },
    ],
  },
  {
    label: "Attendance & Leave",
    icon: CalendarDays,
    items: [
      { label: "Attendance & Leave", icon: CalendarDays },
      { label: "Leave Approvals", icon: CalendarDays },
    ],
  },
  {
    label: "Work",
    icon: BriefcaseBusiness,
    items: [{ label: "Projects & Tasks", icon: BriefcaseBusiness }],
  },
  {
    label: "Performance",
    icon: Star,
    items: [{ label: "Performance", icon: Star }],
  },
  {
    label: "Payroll",
    icon: BadgeIndianRupee,
    items: [
      { label: "Payroll", icon: BadgeIndianRupee },
      { label: "Allowances & Deductions", icon: BadgeIndianRupee },
    ],
  },
  {
    label: "Company",
    icon: Settings2,
    items: [
      { label: "Documents", icon: FileText },
      { label: "Company Settings", icon: Settings2 },
      { label: "Invite members", icon: UsersRound },
    ],
  },
];

interface Props {
  companies: Company[];
  selectedCompanyId: number | null;
  loading: boolean;
  checkingCompany: boolean;
  view: "dashboard" | "companies" | "company";
  activeModule: string;
  onCompanyChange: (value: string) => void;
  onDashboard: () => void;
  onCompanies: () => void;
  onCreateCompany: () => void;
  onModule: (name: string) => void;
  onLogout: () => void;
}

const inactiveClass = "text-slate-300 hover:bg-white/10 hover:text-white";
const activeClass =
  "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-950/30";

export function PlatformSidebar({
  companies,
  selectedCompanyId,
  loading,
  checkingCompany,
  view,
  activeModule,
  onCompanyChange,
  onDashboard,
  onCompanies,
  onCreateCompany,
  onModule,
  onLogout,
}: Props) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    People: true,
  });
  const [loggingOut, setLoggingOut] = useState(false);
  const linkClass = (active: boolean) =>
    `mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition-all ${active ? activeClass : inactiveClass}`;

  return (
    <aside className="sidebar-panel flex w-full shrink-0 flex-col border-r border-white/10 px-4 py-5 text-white shadow-2xl shadow-slate-950/25 md:sticky md:top-0 md:h-screen md:w-72">
      <div className="mb-5 border-b border-white/10 px-2 pb-5">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-lg shadow-violet-950/30">
            <Layers3 size={24} />
          </span>
          <div>
            <div className="font-black tracking-tight">Iiiqbets</div>
            <div className="text-xs font-semibold text-slate-400">
              SUPER ADMIN
            </div>
          </div>
        </div>
      </div>

      <label
        htmlFor="platform-company-selector"
        className="mb-2 px-2 text-xs font-bold uppercase tracking-widest text-slate-400"
      >
        Select company
      </label>
      <select
        id="platform-company-selector"
        value={selectedCompanyId ?? "all"}
        onChange={(event) => onCompanyChange(event.target.value)}
        disabled={loading || checkingCompany}
        className="mb-5 w-full rounded-xl border border-white/15 bg-slate-800 px-3 py-3 text-sm text-white outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/30 disabled:opacity-60"
      >
        <option value="all">All Companies</option>
        {companies.map((company) => (
          <option key={company.id} value={company.id}>
            {company.companyName} ({company.status})
          </option>
        ))}
      </select>

      <nav
        aria-label="Super Admin navigation"
        className="min-h-0 flex-1 overflow-y-auto pr-1"
      >
        <button
          type="button"
          onClick={onDashboard}
          className={linkClass(view === "dashboard")}
        >
          <Gauge size={18} /> Dashboard
        </button>
        <button
          type="button"
          onClick={onCompanies}
          className={linkClass(view === "companies")}
        >
          <Building2 size={18} /> Companies
        </button>
        <button
          type="button"
          onClick={onCreateCompany}
          className={linkClass(false)}
        >
          <CirclePlus size={18} /> Create Company
        </button>

        {selectedCompanyId != null && (
          <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
            <p className="px-3 text-xs font-extrabold uppercase tracking-widest text-slate-400">
              Company HRMS
            </p>
            <button
              type="button"
              onClick={() => onModule("Company Dashboard")}
              className={linkClass(
                view === "company" && activeModule === "Company Dashboard",
              )}
            >
              <Gauge size={18} /> Company Dashboard
            </button>
            {navGroups.map((group) => {
              const Icon = group.icon;
              const opened =
                openGroups[group.label] ??
                group.items.some((i) => i.label === activeModule);
              const active =
                view === "company" &&
                group.items.some((i) => i.label === activeModule);
              return (
                <div key={group.label}>
                  <button
                    type="button"
                    aria-expanded={opened}
                    onClick={() =>
                      setOpenGroups((current) => ({
                        ...current,
                        [group.label]: !opened,
                      }))
                    }
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition ${active ? "bg-white/10 text-white" : inactiveClass}`}
                  >
                    <Icon size={18} />
                    <span className="flex-1">{group.label}</span>
                    {opened ? (
                      <ChevronDown size={16} />
                    ) : (
                      <ChevronRight size={16} />
                    )}
                  </button>
                  {opened && (
                    <div className="ml-3 mt-1 border-l border-white/10 pl-3">
                      {group.items.map((item) => {
                        const ItemIcon = item.icon;
                        return (
                          <button
                            type="button"
                            key={item.label}
                            onClick={() => onModule(item.label)}
                            className={linkClass(
                              view === "company" && activeModule === item.label,
                            )}
                          >
                            <ItemIcon size={16} /> {item.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </nav>

      <div className="sidebar-user-card mt-4 rounded-3xl p-3">
        <div className="flex items-center gap-3 p-1">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600">
            <ShieldCheck size={19} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">Platform Owner</p>
            <p className="truncate text-xs text-slate-400">SUPER ADMIN</p>
          </div>
        </div>
        <button
          type="button"
          disabled={loggingOut}
          onClick={() => {
            setLoggingOut(true);
            onLogout();
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-60"
        >
          <LogOut size={16} /> {loggingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </aside>
  );
}
