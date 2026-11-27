import { useEffect, useMemo, useState } from "react";
import { API_ORIGIN } from "../services/api";
import { Navigate, useNavigate } from "react-router-dom";
import { ScopedCompanySidebar } from "../components/ScopedCompanySidebar";
import { TenantModulePanel } from "../components/TenantModulePanel";
import { useAuth } from "../context/AuthContext";

/** Safe company console: uses only company-verified /tenant/* APIs. */
export default function CompanyConsolePage() {
  const { accountScope, logout } = useAuth();
  const navigate = useNavigate();
  const activeCompanies = useMemo(
    () => accountScope?.companies.filter((c) => c.status === "ACTIVE") ?? [],
    [accountScope],
  );
  const [requestedCompany, setRequestedCompany] = useState<string | null>(null);
  const [module, setModule] = useState("Company Dashboard");
  const chosen =
    activeCompanies.find((c) => c.slug === requestedCompany) ??
    activeCompanies[0];
  useEffect(() => {
    if (!chosen) return;
    document.title = `${chosen.companyName} · PeopleHub`;
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) icon.href = `${API_ORIGIN}/api/v1/branding/${chosen.slug}/logo`;
    return () => {
      document.title = "PeopleHub";
      if (icon) icon.href = "/favicon.png";
    };
  }, [chosen]);
  if (!chosen) return <Navigate to="/company-pending" replace />;
  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <ScopedCompanySidebar
        companyName={chosen.companyName}
        companySlug={chosen.slug}
        role={chosen.role}
        module={module}
        onModule={setModule}
        onLogout={() =>
          void logout().then(() => navigate("/login", { replace: true }))
        }
      />
      <main className="min-w-0 flex-1 p-4 sm:p-7">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5">
            <div>
              <p className="text-sm font-black text-slate-950">
                {chosen.companyName} · PeopleHub
              </p>
              <p className="text-xs text-slate-500">
                Verified company account · {chosen.role}
              </p>
            </div>
            {activeCompanies.length > 1 && (
              <label className="text-sm">
                Company{" "}
                <select
                  className="ml-2 rounded-xl border p-2"
                  value={chosen.slug}
                  onChange={(e) => {
                    setRequestedCompany(e.target.value);
                    setModule("Company Dashboard");
                  }}
                >
                  {activeCompanies.map((c) => (
                    <option key={c.companyId} value={c.slug}>
                      {c.companyName}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </header>
          <TenantModulePanel
            companySlug={chosen.slug}
            companyName={chosen.companyName}
            role={chosen.role}
            module={module}
          />
        </div>
      </main>
    </div>
  );
}
