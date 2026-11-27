import {
  Building2,
  ClipboardList,
  Image as ImageIcon,
  Users,
} from "lucide-react";
import type { TenantContext } from "../services/saasService";

/** Sidebar for tenant-safe workspace sections only. Never links to legacy HRMS routes. */
export function TenantSidebar({ tenant }: { tenant: TenantContext }) {
  const name = tenant.companyName;
  const isHr =
    tenant.membershipRole === "ADMIN" || tenant.membershipRole === "HR";
  const isAdmin = tenant.membershipRole === "ADMIN";
  const links = [
    { to: "#workspace-departments", text: "Departments", icon: Building2 },
    ...(isHr
      ? [{ to: "#workspace-employees", text: "Employees", icon: Users }]
      : []),
    ...(isAdmin
      ? [
          {
            to: "#workspace-branding",
            text: "Company branding",
            icon: ImageIcon,
          },
          {
            to: "#workspace-invitations",
            text: "Invite members",
            icon: ClipboardList,
          },
        ]
      : []),
  ];
  return (
    <aside className="w-full shrink-0 bg-slate-900 p-5 text-white md:min-h-screen md:w-64">
      <div className="mb-6 flex items-center gap-3 border-b border-slate-700 pb-5">
        <div className="grid h-12 w-12 place-items-center rounded-lg bg-indigo-600 font-bold text-xl">
          {name.trim().charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="truncate font-bold" title={name}>
            {name}
          </div>
          <p className="text-xs text-slate-300">
            {tenant.membershipRole} · Iiiqbets HRMS
          </p>
        </div>
      </div>
      <nav
        aria-label="Company workspace"
        className="flex flex-wrap gap-2 md:flex-col"
      >
        {links.map((link) => (
          <a
            key={link.to}
            href={link.to}
            className="inline-flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            <link.icon size={18} />
            {link.text}
          </a>
        ))}
      </nav>
    </aside>
  );
}
