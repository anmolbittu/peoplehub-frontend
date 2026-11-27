import { useEffect, useState, type FormEvent } from "react";
import { apiErrorMessage } from "../services/api";
import {
  saasService,
  companySlugFromHost,
  type TenantContext,
} from "../services/saasService";
import { CompanyLogoEditor } from "../components/CompanyLogoEditor";
import { TenantSidebar } from "../components/TenantSidebar";
import { useCompanyBranding } from "../context/CompanyBrandingContext";

type Employee = { id: number; code: string; name: string; email: string };
type Department = { id: number; code: string; name: string };

export default function CompanyWorkspacePage() {
  const { logoUrl, brand } = useCompanyBranding();
  const [tenant, setTenant] = useState<TenantContext | null>(null);
  const [people, setPeople] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [myName, setMyName] = useState("");
  const [error, setError] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<
    "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE"
  >("HR");
  const [inviteUrl, setInviteUrl] = useState("");
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const context = await saasService.myTenant();
        if (!live) return;
        setTenant(context);
        const deps = await saasService.departments();
        if (!live) return;
        setDepartments(deps);
        try {
          const my = await saasService.myProfile();
          if (live) setMyName(`${my.firstName} ${my.lastName}`);
        } catch {
          // Historical system ADMIN accounts may not yet be linked to an employee.
          if (live) setMyName("Employee profile not yet linked");
        }
        if (["ADMIN", "HR"].includes(context.membershipRole)) {
          const employees = await saasService.employees();
          if (live) setPeople(employees);
        }
      } catch (ex) {
        if (live) setError(apiErrorMessage(ex));
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, []);
  const invite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setInviteUrl("");
    try {
      const result = await saasService.inviteMember(inviteEmail, inviteRole);
      setInviteUrl(result.url);
    } catch {
      setError("Failed to invite user. Only a company Admin may do this.");
    }
  };
  if (!companySlugFromHost())
    return (
      <div className="p-8">
        Open your company subdomain, e.g. abc.localhost:5173/workspace.
      </div>
    );
  if (error)
    return (
      <div role="alert" className="p-8 text-red-700">
        {error}
      </div>
    );
  if (!tenant) return <p className="p-8">Checking company membership…</p>;
  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <TenantSidebar tenant={tenant} />
      <main className="mx-auto w-full max-w-5xl space-y-5 p-6 text-slate-900">
        <div id="workspace-profile" className="rounded-xl border bg-white p-5">
          <div className="flex items-center gap-4">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`${tenant.companyName} logo`}
                className="h-14 w-14 rounded-xl bg-white object-contain"
              />
            ) : (
              <div className="grid h-14 w-14 place-items-center rounded-xl bg-indigo-100 text-2xl font-bold text-indigo-700">
                {tenant.companyName.trim().charAt(0).toUpperCase()}
              </div>
            )}
            <h1 className="text-2xl font-bold">
              {brand?.companyName || tenant.companyName}
            </h1>
          </div>
          <p>
            Signed in as {myName} · {tenant.membershipRole}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Company data is filtered by verified membership and company ID.
          </p>
        </div>
        <section
          id="workspace-departments"
          className="rounded-xl border bg-white p-5"
        >
          <h2 className="font-semibold">Departments</h2>
          {departments.map((d) => (
            <p key={d.id} className="py-1">
              {d.code} · {d.name}
            </p>
          ))}
        </section>
        {["ADMIN", "HR"].includes(tenant.membershipRole) && (
          <section
            id="workspace-employees"
            className="rounded-xl border bg-white p-5"
          >
            <h2 className="font-semibold">Employees (up to 200)</h2>
            {people.map((e) => (
              <p key={e.id} className="py-1">
                {e.code} · {e.name} · {e.email}
              </p>
            ))}
          </section>
        )}
        {tenant.membershipRole === "ADMIN" && (
          <div id="workspace-branding">
            <CompanyLogoEditor companyName={tenant.companyName} />
          </div>
        )}
        {tenant.membershipRole === "ADMIN" && (
          <form
            onSubmit={(e) => void invite(e)}
            id="workspace-invitations"
            className="space-y-3 rounded-xl border bg-white p-5"
          >
            <h2 className="font-semibold">Invite a company member</h2>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@company.example"
              className="w-full rounded-lg border p-2"
            />
            <select
              className="w-full rounded-lg border p-2"
              value={inviteRole}
              onChange={(e) =>
                setInviteRole(e.target.value as typeof inviteRole)
              }
            >
              {(["ADMIN", "HR", "MANAGER", "EMPLOYEE"] as const).map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white">
              Generate invitation
            </button>
            {inviteUrl && (
              <p className="break-all text-sm">
                Private invitation link: {inviteUrl}
              </p>
            )}
          </form>
        )}
        <p className="text-sm text-amber-700">
          Legacy payroll, attendance, leave, document, project and other
          endpoints remain blocked in SaaS lockdown until tenant-scoped API
          migration is completed.
        </p>
      </main>
    </div>
  );
}
