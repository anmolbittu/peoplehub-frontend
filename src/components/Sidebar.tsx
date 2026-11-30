import {
  BadgeIndianRupee,
  Bell,
  BookOpenCheck,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Database,
  FileSignature,
  Gauge,
  GaugeCircle,
  HandCoins,
  IdCard,
  Laptop,
  ListChecks,
  ListTodo,
  LogOut,
  Megaphone,
  MonitorSmartphone,
  ReceiptIndianRupee,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  UsersRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { useWorkspaceAccess, navigationAllowed } from "../hooks/useWorkspaceAccess";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { PlatformWorkspaceSwitcher } from "./PlatformWorkspaceSwitcher";
import type { Role } from "../types";
import { Avatar } from "./Avatar";
import { BrandLogo } from "./BrandLogo";

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}
type IconType = typeof Gauge;
interface Item {
  label: string;
  to: string;
  icon: IconType;
  roles?: Role[];
}
interface Group {
  key: string;
  label: string;
  icon: IconType;
  items: Item[];
  defaultOpen?: boolean;
}


// Navigation visibility only; routes and backend permissions stay configured.
const hiddenSidebarGroups = new Set(["performance"]);
const hiddenSidebarPaths = new Set(["/policies", "/admin/test-data"]);

const mainItems: Item[] = [
  { label: "Dashboard", to: "/", icon: Gauge },
];

const groups: Group[] = [
  {
    key: "people",
    label: "People",
    icon: UsersRound,
    items: [
      {
        label: "Employees",
        to: "/employees",
        icon: UsersRound,
        roles: ["ADMIN", "HR", "MANAGER"],
      },
      { label: "Scoped Directory", to: "/scoped-directory", icon: UsersRound },
      { label: "Organization Chart", to: "/organization-chart", icon: UsersRound, roles: ["ADMIN", "HR", "MANAGER"] },
      {
        label: "Departments",
        to: "/departments",
        icon: Building2,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "Designations",
        to: "/designations",
        icon: IdCard,
        roles: ["ADMIN", "HR"],
      },
      { label: "Job Roles", to: "/job-roles", icon: IdCard, roles: ["ADMIN", "HR"] },
      { label: "Shifts", to: "/shifts", icon: Clock3, roles: ["ADMIN", "HR"] },
    ],
  },
  {
    key: "attendance",
    label: "Attendance & Leave",
    icon: CalendarDays,
    items: [
      { label: "Attendance", to: "/attendance", icon: ClipboardCheck },
      { label: "Leave", to: "/leave", icon: CalendarDays },
      {
        label: "Leave Types",
        to: "/leave-types",
        icon: Settings2,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "Leave Approvals",
        to: "/leave-approvals",
        icon: ListChecks,
        roles: ["ADMIN", "MANAGER"],
      },
      { label: "Holidays", to: "/holidays", icon: Sparkles },
    ],
  },
  {
    key: "work",
    label: "Work Management",
    icon: BriefcaseBusiness,
    // Shared by ADMIN, HR, MANAGER, and EMPLOYEE. Backend permissions still apply.
    items: [
      { label: "Projects", to: "/projects", icon: BriefcaseBusiness },
      { label: "Issues", to: "/work/issues", icon: ListTodo },
      { label: "Workflow", to: "/work/admin", icon: Settings2, roles: ["ADMIN"] },
    ],
  },
  {
    key: "performance",
    label: "Performance",
    icon: Star,
    items: [
      { label: "Performance", to: "/performance", icon: Star },
      {
        label: "Performance Cycles",
        to: "/performance-cycles",
        icon: GaugeCircle,
        roles: ["ADMIN", "HR", "MANAGER"],
      },
    ],
  },
  {
    key: "my-payroll",
    label: "My Payroll",
    icon: BadgeIndianRupee,
    items: [
      {
        label: "My Payslips",
        to: "/my-payslips",
        icon: BadgeIndianRupee,
        roles: ["ADMIN", "EMPLOYEE", "MANAGER", "HR"],
      },
    ],
  },
  {
    key: "payroll",
    label: "Payroll",
    icon: BadgeIndianRupee,
    defaultOpen: true,
    items: [
      { label: "Dashboard", to: "/payroll-dashboard", icon: Gauge },
      { label: "Payslips", to: "/payroll", icon: BadgeIndianRupee },
      {
        label: "Allowances",
        to: "/allowances",
        icon: BadgeIndianRupee,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "Deductions",
        to: "/deductions",
        icon: HandCoins,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "TDS / Income Tax",
        to: "/tax-tds",
        icon: ReceiptIndianRupee,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "Contracts",
        to: "/contracts",
        icon: FileSignature,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "Payroll Settings",
        to: "/payroll-settings",
        icon: Settings2,
        roles: ["ADMIN", "HR"],
      },
    ],
  },
  {
    key: "services",
    label: "Employee Services",
    icon: HandCoins,
    items: [
      {label: "Insurance", to: "/insurance", icon: ShieldCheck},
      {
        label: "Assets",
        to: "/assets",
        icon: Laptop,
      },

      {
        label: "My Reimbursements",
        to: "/reimbursements",
        icon: ReceiptIndianRupee,
        roles: ["EMPLOYEE", "MANAGER"],
      },
      {
        label: "My Encashments",
        to: "/encashments",
        icon: BadgeIndianRupee,
        roles: ["EMPLOYEE", "MANAGER"],
      },
      {
        label: "My Loans",
        to: "/loans",
        icon: HandCoins,
        roles: ["EMPLOYEE", "MANAGER"],
      },

      {
        label: "Loans & Advances",
        to: "/loans",
        icon: HandCoins,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "Reimbursements",
        to: "/reimbursements",
        icon: ReceiptIndianRupee,
        roles: ["ADMIN", "HR"],
      },
      {
        label: "Encashments",
        to: "/encashments",
        icon: BadgeIndianRupee,
        roles: ["ADMIN", "HR"],
      },
    ],
  },
  {
    key: "communication",
    label: "Announcements & Messages",
    icon: Megaphone,
    items: [
      { label: "Announcements", to: "/announcements", icon: Megaphone },
      { label: "Notifications", to: "/notifications", icon: Bell },
    ],
  },
  {
    key: "system",
    label: "System",
    icon: MonitorSmartphone,
    items: [
      { label: "Policies", to: "/policies", icon: BookOpenCheck },
      { label: "Permissions", to: "/settings/user-permissions", icon: ShieldCheck, roles: ["ADMIN"] },
      { label: "My Delegations", to: "/my-delegations", icon: ShieldCheck },
      {
        label: "Test Data / Maintenance",
        to: "/admin/test-data",
        icon: Database,
        roles: ["ADMIN"],
      },
    ],
  },
];

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { user, logout, accountScope } = useAuth();
  const selectedCompany = useSelectedCompany();
  const { navigation, loading, error } = useWorkspaceAccess();
  const role = navigation?.role;
  const navigate = useNavigate();
  const location = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [manualOpen, setManualOpen] = useState<Record<string, boolean>>({});
  if (!user) return null;

  const visibleMain = mainItems.filter((item) =>
    navigationAllowed(item.to, navigation, item.roles) && !hiddenSidebarPaths.has(item.to),
  );
  const visibleGroups = groups
    .filter((group) => !hiddenSidebarGroups.has(group.key))
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => navigationAllowed(item.to, navigation, item.roles) && !hiddenSidebarPaths.has(item.to),
      ),
    }))
    .filter((group) => group.items.length);
  const activeGroup = visibleGroups.find(group => group.items.some(item => item.to !== "/" && (location.pathname === item.to || location.pathname.startsWith(item.to + "/"))))?.key;
  const isOpen = (group: Group) =>
    manualOpen[group.key] ??
    (activeGroup === group.key ||
      Boolean(group.defaultOpen && group.key === "payroll"));

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebarClasses = [
    "sidebar-panel fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-white/10 px-4 py-5 text-white shadow-2xl shadow-slate-950/25 transition-transform duration-300 lg:translate-x-0",
    mobileOpen ? "translate-x-0" : "-translate-x-full",
  ].join(" ");
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    [
      "group mb-1 flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all",
      isActive
        ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-950/30"
        : "text-slate-300 hover:bg-white/10 hover:text-white",
    ].join(" ");

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-sm lg:hidden"
        />
      )}
      <aside className={sidebarClasses}>
        <div className="relative mb-5 border-b border-white/10 px-2 pb-5">
          <BrandLogo />
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="absolute right-1 top-1 rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        {accountScope?.platformAdmin && selectedCompany && (
          <PlatformWorkspaceSwitcher onSwitched={onClose} />
        )}
        <nav className="min-h-0 flex-1 overflow-y-auto pr-1">
          {loading && <p className="px-3 py-2 text-xs text-slate-400">Loading authorized modules…</p>}
          {error && <p role="alert" className="px-3 py-2 text-xs text-amber-300">Unable to verify module access. Refresh to retry.</p>}
          {visibleMain.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={onClose}
                className={linkClass}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          <div className="mt-4 space-y-2">
            {visibleGroups.map((group) => {
              const GroupIcon = group.icon;
              const open = isOpen(group);
              const groupActive = activeGroup === group.key;
              return (
                <div key={group.key} className="rounded-2xl">
                  <button
                    type="button"
                    onClick={() =>
                      setManualOpen((current) => ({
                        ...current,
                        [group.key]: !open,
                      }))
                    }
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition ${groupActive ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/8 hover:text-white"}`}
                  >
                    <GroupIcon size={18} />
                    <span className="flex-1">{group.label}</span>
                    {open ? (
                      <ChevronDown size={16} />
                    ) : (
                      <ChevronRight size={16} />
                    )}
                  </button>
                  {open && (
                    <div className="ml-3 mt-1 border-l border-white/10 pl-3">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={onClose}
                            className={linkClass}
                          >
                            <Icon size={16} />
                            <span>{item.label}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>
        <div className="sidebar-user-card mt-4 rounded-3xl p-3">
          <div className="flex w-full items-center gap-3 rounded-2xl p-1 text-left">
            <Avatar name={user.fullName} src={user.profilePhoto} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{user.fullName}</div>
              <div className="truncate text-xs text-slate-400">
                {accountScope?.platformAdmin && selectedCompany ? "SUPER ADMIN" : (role ?? user.role)} · {user.employeeCode ?? "System"}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-60"
          >
            <LogOut size={16} />
            {loggingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>
    </>
  );
}