import { ActionDialog } from "../components/ActionDialog";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Trash2,
  RotateCcw,
  Building2,
  CheckCircle2,
  CirclePlus,
  Gauge,
  Layers3,
  LogOut,
  Power,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { selectCompany } from "../context/SelectedCompany";
import { PlatformWorkspaceSwitcher } from "../components/PlatformWorkspaceSwitcher";
import CompanyDetailsPage from "./CompanyDetailsPage";
import {
  saasService,
  type Company,
  type CreatedCompany,
} from "../services/saasService";
import { apiErrorMessage } from "../services/api";
import CreateCompanyPage from "./CreateCompanyPage";
import { AccountMenu } from "../components/AccountMenu";

type View = "dashboard" | "companies" | "details" | "create";
const surface =
  "rounded-[22px] border border-slate-200/90 bg-white shadow-[0_10px_35px_-28px_rgba(18,25,52,0.55)]";
const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-50";

export default function SuperAdminPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [view, setView] = useState<View>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("view");
    return fromUrl === "companies" ||
      fromUrl === "create" ||
      fromUrl === "details"
      ? fromUrl
      : "dashboard";
  });
  const [allCompanies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const id = Number(
      new URLSearchParams(window.location.search).get("company"),
    );
    return id > 0 ? id : null;
  });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const reloadVersion = useRef(0);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const [confirmSlug, setConfirmSlug] = useState("");
  const [statusTarget, setStatusTarget] = useState<Company | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [created, setCreated] = useState<CreatedCompany | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const requested = params.get("view");
    setView(
      requested === "companies" ||
        requested === "create" ||
        requested === "details"
        ? requested
        : "dashboard",
    );
    const id = Number(params.get("company"));
    setSelectedId(id > 0 ? id : null);
  }, [location.search]);

  const companies = useMemo(
    () => allCompanies.filter((company) => company.status !== "ARCHIVED"),
    [allCompanies],
  );
  const selected = companies.find((company) => company.id === selectedId);
  const activeCount = companies.filter(
    (company) => company.status === "ACTIVE",
  ).length;
  const filtered = useMemo(
    () =>
      allCompanies.filter((company) => {
        const searchMatch = `${company.companyName} ${company.slug}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        return (
          searchMatch &&
          (statusFilter === "ALL"
            ? company.status !== "ARCHIVED"
            : company.status === statusFilter)
        );
      }),
    [allCompanies, query, statusFilter],
  );

  const reload = async () => {
    const version = ++reloadVersion.current;
    try {
      const next = await saasService.companies();
      if (version === reloadVersion.current) setCompanies(next);
    } catch (cause) {
      if (version === reloadVersion.current) setError(apiErrorMessage(cause));
    } finally {
      if (version === reloadVersion.current) setLoading(false);
    }
  };
  useEffect(() => {
    void reload();
    const refreshOnFocus = () => void reload();
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      reloadVersion.current++;
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [location.search]);
  const openHrms = (company: Company) => {
    if (company.status !== "ACTIVE") {
      setError("Activate this company before opening its HRMS.");
      return;
    }
    selectCompany(company);
    navigate("/");
  };
  const afterCreated = async (company: CreatedCompany, companyName: string) => {
    setCreated(company);
    navigateView("companies");
    await reload();
    setNotice(`${companyName} created successfully.`);
  };
  const updateStatus = async (company: Company) => {
    const status = company.status === "INACTIVE" ? "ACTIVE" : "INACTIVE";
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await saasService.setCompanyStatus(company.id, status);
      setStatusTarget(null);
      setCompanies((current) =>
        current.map((item) =>
          item.id === company.id ? { ...item, status } : item,
        ),
      );
      setNotice(`${company.companyName} is now ${status.toLowerCase()}.`);
      await reload();
    } catch (cause) {
      setStatusTarget(null);
      setError(apiErrorMessage(cause));
    } finally {
      setPending(false);
    }
  };
  const deleteCompany = async () => {
    if (!deleteTarget || pending || confirmSlug !== deleteTarget.slug) return;
    setPending(true);
    setError("");
    try {
      await saasService.archiveCompany(deleteTarget.id, confirmSlug);
      setCompanies((current) =>
        current.map((company) =>
          company.id === deleteTarget.id
            ? { ...company, status: "ARCHIVED" }
            : company,
        ),
      );
      setNotice(`${deleteTarget.companyName} moved to Deleted companies.`);
      await reload();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setDeleteTarget(null);
      setPending(false);
    }
  };
  const openCompany = (company: Company) => {
    if (company.status === "ACTIVE") openHrms(company);
    else navigateView("details", company.id);
  };
  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };
  const navigateView = (next: View, companyId?: number) => {
    setView(next);
    setSelectedId(next === "details" ? (companyId ?? null) : null);
    setError("");
    setNotice("");
    navigate(
      `/super-admin?view=${next}${next === "details" && companyId ? `&company=${companyId}` : ""}`,
    );
  };
  const menuClass = (active: boolean) =>
    `mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-semibold transition ${active ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-950/30" : "text-slate-300 hover:bg-white/10 hover:text-white"}`;
  const title =
    view === "dashboard"
      ? "Platform Dashboard"
      : view === "companies"
        ? "Companies"
        : view === "create"
          ? "Create Company"
          : (selected?.companyName ?? "Company Details");

  return (
    <div className="min-h-screen bg-[#f6f8fd] text-slate-950 md:flex">
      <aside className="sidebar-panel flex w-full shrink-0 flex-col border-r border-white/10 px-4 py-5 text-white shadow-2xl md:sticky md:top-0 md:h-screen md:w-72">
        <div className="mb-5 border-b border-white/10 px-2 pb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-lg shadow-violet-950/40">
              <Layers3 size={25} />
            </span>
            <div>
              <p className="text-lg font-black tracking-tight">Iiiqbets</p>
              <p className="text-[11px] font-semibold tracking-[0.1em] text-slate-400">
                SUPER ADMIN
              </p>
            </div>
          </div>
        </div>
        <PlatformWorkspaceSwitcher
          companies={companies}
          onPlatform={() => navigateView("companies")}
        />
        <nav
          className="min-h-0 flex-1 overflow-y-auto pr-1"
          aria-label="Super Admin navigation"
        >
          <button
            className={menuClass(view === "dashboard")}
            onClick={() => navigateView("dashboard")}
          >
            <Gauge size={18} />
            Platform Dashboard
          </button>
          <button
            className={menuClass(view === "companies" || view === "details")}
            onClick={() => navigateView("companies")}
          >
            <Building2 size={18} />
            Companies
          </button>
          <button
            className={menuClass(view === "create")}
            onClick={() => navigateView("create")}
          >
            <CirclePlus size={18} />
            Create Company
          </button>
          {view === "details" && selected && (
            <p className="ml-5 mt-2 border-l border-violet-300/40 py-1 pl-3 text-xs font-semibold text-violet-200">
              Company: {selected.companyName}
            </p>
          )}
        </nav>
        <div className="sidebar-user-card mt-4 rounded-3xl border border-white/10 p-3">
          <div className="flex items-center gap-3 p-1">
            <span className="rounded-xl bg-violet-600 p-2">
              <ShieldCheck size={20} />
            </span>
            <div>
              <p className="text-sm font-bold">Platform Owner</p>
              <p className="text-xs text-slate-400">SUPER ADMIN</p>
            </div>
          </div>
          <button
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/10"
            onClick={() => void signOut()}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-7 sm:px-6 xl:px-10">
        <div className="mx-auto max-w-[1500px]">
          <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-violet-600">
                Platform administration
              </p>
              <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
                {title}
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                Manage your company workspaces while keeping every HRMS and its
                data independent.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AccountMenu />
            </div>
          </header>

          {deleteTarget && (
            <ActionDialog
              open
              tone="danger"
              busy={pending}
              title={`Delete ${deleteTarget.companyName}?`}
              description={`Workspace access will stop. Employee and payroll records are preserved. Type ${deleteTarget.slug} to confirm.`}
              inputLabel="Company slug"
              inputValue={confirmSlug}
              inputRequired
              onInputChange={setConfirmSlug}
              confirmDisabled={confirmSlug !== deleteTarget.slug}
              confirmLabel="Delete company"
              onCancel={() => setDeleteTarget(null)}
              onConfirm={() => void deleteCompany()}
            />
          )}

          {statusTarget && (
            <ActionDialog
              open
              title={`${statusTarget.status === "ACTIVE" ? "Deactivate" : statusTarget.status === "ARCHIVED" ? "Restore" : "Activate"} ${statusTarget.companyName}?`}
              description={
                statusTarget.status === "ACTIVE"
                  ? "Company users will lose workspace access until you reactivate it. Employee records are preserved."
                  : statusTarget.status === "ARCHIVED"
                    ? "The company will return to the directory as inactive. Activate it to restore workspace access."
                    : "Company users will regain workspace access according to their permissions."
              }
              confirmLabel={
                statusTarget.status === "ACTIVE"
                  ? "Deactivate company"
                  : statusTarget.status === "ARCHIVED"
                    ? "Restore company"
                    : "Activate company"
              }
              tone={statusTarget.status === "ACTIVE" ? "danger" : "success"}
              busy={pending}
              onCancel={() => setStatusTarget(null)}
              onConfirm={() => void updateStatus(statusTarget)}
            />
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              <span>{error}</span>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div
              role="status"
              className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            >
              <span>{notice}</span>
              <button aria-label="Dismiss notice" onClick={() => setNotice("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {created && (
            <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <b>New company Admin credentials — display only once</b>
              <p className="mt-2">
                Login: <b>{created.adminLoginId}</b> · Code:{" "}
                <b>{created.adminEmployeeCode}</b>
              </p>
              <p>
                Temporary password:{" "}
                <code className="break-all font-bold">
                  {created.temporaryPassword}
                </code>
              </p>
              <p className="mt-1 text-xs">
                Copy securely. Never share a screenshot of this password.
              </p>
              <button
                className={secondaryButton + " mt-3"}
                onClick={() => setCreated(null)}
              >
                Dismiss credentials
              </button>
            </div>
          )}

          {(view === "dashboard" || view === "companies") && (
            <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  filter: "ALL",
                  label: "Total companies",
                  count: companies.length,
                  icon: Building2,
                  tint: "bg-violet-100 text-violet-700",
                },
                {
                  filter: "ACTIVE",
                  label: "Active companies",
                  count: activeCount,
                  icon: CheckCircle2,
                  tint: "bg-emerald-100 text-emerald-700",
                },
                {
                  filter: "INACTIVE",
                  label: "Inactive companies",
                  count: companies.length - activeCount,
                  icon: Power,
                  tint: "bg-amber-100 text-amber-700",
                },
                {
                  label: "Employees",
                  count: companies.reduce(
                    (sum, company) => sum + (company.employeeCount ?? 0),
                    0,
                  ),
                  icon: Users,
                  tint: "bg-indigo-100 text-indigo-700",
                },
              ].map((stat) => {
                const Card = stat.filter ? "button" : "div";
                return (
                  <Card
                    key={stat.label}
                    onClick={
                      stat.filter
                        ? () => {
                            setQuery("");
                            setStatusFilter(stat.filter ?? "ALL");
                            navigateView("companies");
                          }
                        : undefined
                    }
                    className={`${surface} flex items-center gap-4 p-5 text-left ${stat.filter ? "hover:border-violet-300" : ""}`}
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${stat.tint}`}
                    >
                      <stat.icon size={22} />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        {stat.label}
                      </p>
                      <p className="mt-0.5 text-3xl font-black tabular-nums text-slate-900">
                        {loading ? "—" : stat.count}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {view === "create" && (
            <CreateCompanyPage
              onCancel={() => navigateView("companies")}
              onCreated={afterCreated}
            />
          )}

          {view === "dashboard" && (
            <section className={`${surface} p-6`}>
              <h2 className="text-lg font-black">Company workspaces</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">
                Switch directly to an active company's full original HRMS, or
                manage the company from the list.
              </p>
              <div className="grid gap-3 lg:grid-cols-3">
                {companies.map((company) => (
                  <div
                    key={company.id}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-lg font-black text-violet-700">
                        {company.companyName.trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="text-left font-bold text-violet-700 hover:underline"
                          disabled={company.status === "ARCHIVED"}
                          onClick={() => openCompany(company)}
                          title={
                            company.status === "ACTIVE"
                              ? "Open company HRMS"
                              : "Company details"
                          }
                        >
                          {company.companyName}
                        </button>
                        <p className="text-xs text-slate-500">
                          {company.slug} · {company.status}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button
                        className={secondaryButton}
                        onClick={() => navigateView("details", company.id)}
                        aria-label={`Details for ${company.companyName}`}
                        title="Company details"
                      >
                        <Settings2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {!loading && companies.length === 0 && (
                <p className="py-6 text-center text-slate-500">
                  No companies created yet.
                </p>
              )}
              <button
                className="mt-5 text-sm font-bold text-violet-700 hover:underline"
                onClick={() => navigateView("companies")}
              >
                View company directory{" "}
                <ArrowUpRight size={14} className="inline" />
              </button>
            </section>
          )}

          {view === "companies" && (
            <section className={`${surface} overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-lg font-black">
                    Company directory{" "}
                    <span className="ml-1 text-sm font-medium text-slate-400">
                      ({filtered.length})
                    </span>
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Open a company's HRMS, adjust settings, or change its active
                    status.
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
                  <div className="relative min-w-[190px] flex-1 lg:w-72 lg:flex-none">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                      aria-label="Search companies"
                      placeholder="Search company name or slug"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Filter companies by status"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="ALL">All status</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="ARCHIVED">Deleted companies</option>
                  </select>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50/90 text-[11px] uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="px-6 py-3.5">Company</th>
                      <th className="px-5 py-3.5">Code / Slug</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Employees</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((company, index) => (
                      <tr
                        key={company.id}
                        className="transition hover:bg-violet-50/30"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-black ${index % 3 === 0 ? "bg-violet-100 text-violet-700" : index % 3 === 1 ? "bg-cyan-100 text-cyan-700" : "bg-fuchsia-100 text-fuchsia-700"}`}
                            >
                              {company.companyName
                                .trim()
                                .charAt(0)
                                .toUpperCase()}
                            </span>
                            <div>
                              <button
                                type="button"
                                className="text-left font-bold text-violet-700 enabled:hover:underline disabled:text-slate-900"
                                disabled={company.status === "ARCHIVED"}
                                onClick={() => openCompany(company)}
                              >
                                {company.companyName}
                              </button>
                              <p className="text-xs text-slate-500">
                                Company ID: {company.id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <code className="rounded-lg bg-slate-100 px-2 py-1.5 text-xs text-slate-700">
                            {company.slug}
                          </code>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${company.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${company.status === "ACTIVE" ? "bg-emerald-500" : "bg-amber-500"}`}
                            />
                            {company.status === "ARCHIVED"
                              ? "DELETED"
                              : company.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 font-semibold tabular-nums text-slate-700">
                          {company.employeeCount ?? "—"}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            {company.status === "ARCHIVED" ? (
                              <button
                                type="button"
                                className={secondaryButton}
                                disabled={pending}
                                title="Restore company"
                                aria-label={`Restore ${company.companyName}`}
                                onClick={() => setStatusTarget(company)}
                              >
                                <RotateCcw size={16} />
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className={secondaryButton}
                                  title="Company details"
                                  aria-label={`Details for ${company.companyName}`}
                                  onClick={() =>
                                    navigateView("details", company.id)
                                  }
                                >
                                  <Settings2 size={16} />
                                </button>
                                <button
                                  type="button"
                                  className={secondaryButton}
                                  disabled={pending}
                                  title={
                                    company.status === "ACTIVE"
                                      ? "Deactivate company"
                                      : "Activate company"
                                  }
                                  aria-label={`${company.status === "ACTIVE" ? "Deactivate" : "Activate"} ${company.companyName}`}
                                  onClick={() => setStatusTarget(company)}
                                >
                                  <Power size={16} />
                                </button>
                                <button
                                  type="button"
                                  className={
                                    secondaryButton + " !text-rose-600"
                                  }
                                  disabled={pending}
                                  title="Delete company"
                                  aria-label={`Delete ${company.companyName}`}
                                  onClick={() => {
                                    setConfirmSlug("");
                                    setDeleteTarget(company);
                                  }}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!loading && filtered.length === 0 && (
                  <p className="py-12 text-center text-sm text-slate-500">
                    No matching companies.
                  </p>
                )}
                {loading && (
                  <p className="py-12 text-center text-sm text-slate-500">
                    Loading companies…
                  </p>
                )}
              </div>
            </section>
          )}

          {view === "details" && selected && (
            <CompanyDetailsPage
              key={selected.id}
              company={selected}
              onBack={() => navigateView("companies")}
              onOpenHRMS={openHrms}
              onUpdated={reload}
            />
          )}
          {view === "details" && !selected && !loading && (
            <div className={`${surface} p-8 text-sm text-slate-600`}>
              This company could not be found.{" "}
              <button
                type="button"
                className="font-bold text-violet-700 underline"
                onClick={() => navigateView("companies")}
              >
                Open company directory
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
