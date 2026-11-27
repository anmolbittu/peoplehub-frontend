import { ActionDialog } from "../components/ActionDialog";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  ClipboardList,
  FileBadge,
  ImagePlus,
  Layers3,
  Pencil,
  Save,
  Users,
  X,
} from "lucide-react";
import { CompanyLogoEditor } from "../components/CompanyLogoEditor";
import { apiErrorMessage } from "../services/api";
import {
  saasService,
  type Company,
  type CompanyProfileInput,
} from "../services/saasService";
import PlatformAdministrationPage from "./PlatformAdministrationPage";

type Tab = "profile" | "admins" | "modules" | "branding";
type Module = { code: string; enabled: boolean };
type Props = {
  company: Company;
  onBack: () => void;
  onOpenHRMS: (company: Company) => void;
  onUpdated: () => Promise<void>;
};
const blank: CompanyProfileInput = {
  legalName: "",
  industry: "",
  companyEmail: "",
  phone: "",
  website: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  stateName: "",
  postalCode: "",
  countryCode: "IN",
  pan: "",
  gstin: "",
  tan: "",
  cin: "",
  currencyCode: "INR",
};
const card = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const button =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-violet-300 hover:text-violet-700 disabled:opacity-50";
const purple =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-700 disabled:opacity-50";
const tabs: { key: Tab; label: string; icon: typeof Building2 }[] = [
  { key: "profile", label: "Company profile", icon: FileBadge },
  { key: "admins", label: "Administrators", icon: Users },
  { key: "modules", label: "HRMS modules", icon: Layers3 },
  { key: "branding", label: "Branding", icon: ImagePlus },
];

export default function CompanyDetailsPage({
  company,
  onBack,
  onOpenHRMS,
  onUpdated,
}: Props) {
  const [tab, setTab] = useState<Tab>("profile");
  const [profile, setProfile] = useState<CompanyProfileInput>(blank);
  const [companyName, setCompanyName] = useState(company.companyName);
  const [moduleToDisable, setModuleToDisable] = useState<Module | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setCompanyName(company.companyName);
  }, [company.companyName, company.id]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    setEditing(false);
    Promise.allSettled([
      saasService.companyProfile(company.id),
      saasService.modules(company.id),
    ])
      .then(([profileResult, moduleResult]) => {
        if (!live) return;
        if (profileResult.status === "fulfilled") {
          const { companyId: _companyId, ...values } = profileResult.value;
          // Some older records predate the optional profile table.
          setProfile({
            ...blank,
            ...Object.fromEntries(
              Object.entries(values).map(([key, value]) => [key, value ?? ""]),
            ),
          });
        } else {
          setProfile(blank);
          const status = (
            profileResult.reason as { response?: { status?: number } }
          )?.response?.status;
          if (status !== 404)
            setError(
              `Could not load company profile: ${apiErrorMessage(profileResult.reason)}`,
            );
        }
        if (moduleResult.status === "fulfilled") setModules(moduleResult.value);
        else
          setError(
            (old) =>
              `${old ? old + " " : ""}Could not load modules: ${apiErrorMessage(moduleResult.reason)}`,
          );
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [company.id]);

  const editField = (field: keyof CompanyProfileInput, value: string) => {
    setProfile((old) => ({ ...old, [field]: value }));
    setError("");
  };
  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = companyName.trim();
    if (!name || name.length > 180) {
      setError("Company name must contain 1–180 characters.");
      return;
    }
    if (
      profile.companyEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.companyEmail.trim())
    ) {
      setError("Enter a valid company email.");
      return;
    }
    if (profile.website && !/^https?:\/\/\S+$/i.test(profile.website.trim())) {
      setError("Enter a website starting with https:// or http://.");
      return;
    }
    const clean = {
      ...profile,
      pan: profile.pan.trim().toUpperCase(),
      gstin: profile.gstin.trim().toUpperCase(),
      tan: profile.tan.trim().toUpperCase(),
      cin: profile.cin.trim().toUpperCase(),
      countryCode: profile.countryCode.trim().toUpperCase(),
      currencyCode: profile.currencyCode.trim().toUpperCase(),
    };
    if (
      !/^[A-Z]{2}$/.test(clean.countryCode) ||
      !/^[A-Z]{3}$/.test(clean.currencyCode)
    ) {
      setError(
        "Enter valid ISO country (2 letters) and currency (3 letters) codes.",
      );
      return;
    }
    if (clean.countryCode === "IN") {
      if (clean.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(clean.pan)) {
        setError("Company PAN must follow ABCDE1234F format.");
        return;
      }
      if (
        clean.gstin &&
        !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(clean.gstin)
      ) {
        setError("GSTIN must be 15 characters in the correct format.");
        return;
      }
      if (clean.tan && !/^[A-Z]{4}[0-9]{5}[A-Z]$/.test(clean.tan)) {
        setError("TAN must follow ABCD12345E format.");
        return;
      }
      if (clean.cin && !/^[A-Z0-9]{21}$/.test(clean.cin)) {
        setError("CIN must contain 21 letters or digits.");
        return;
      }
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      // Save profile and display name through their existing platform endpoints.
      // These requests are separate: report partial success accurately if one fails.
      await saasService.saveCompanyProfile(company.id, clean);
      if (name !== company.companyName)
        await saasService.renameCompany(company.id, name);
      await onUpdated();
      setProfile(clean);
      setEditing(false);
      setNotice("Company information saved.");
    } catch (cause) {
      setError(
        `${apiErrorMessage(cause)}. If the profile was saved but renaming failed, refresh before retrying.`,
      );
    } finally {
      setBusy(false);
    }
  };
  const setModule = async (item: Module) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await saasService.setModule(company.id, item.code, !item.enabled);
      setModules((old) =>
        old.map((m) =>
          m.code === item.code ? { ...m, enabled: !m.enabled } : m,
        ),
      );
      setNotice(`${item.code} ${item.enabled ? "disabled" : "enabled"}.`);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };
  const field = (
    key: keyof CompanyProfileInput,
    label: string,
    options: { type?: string; placeholder?: string; hint?: string } = {},
  ) => (
    <label key={key} className="block text-sm font-semibold text-slate-700">
      {label}
      <input
        value={profile[key]}
        disabled={!editing || busy}
        type={options.type ?? "text"}
        placeholder={options.placeholder}
        onChange={(event) => editField(key, event.target.value)}
        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-violet-500 disabled:bg-slate-50 disabled:text-slate-600"
      />
      {options.hint && (
        <span className="mt-1 block text-xs font-normal text-slate-500">
          {options.hint}
        </span>
      )}
    </label>
  );

  return (
    <div className="space-y-5">
      <section className={`${card} p-5 sm:p-6`}>
        <button
          type="button"
          className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-violet-700 hover:underline"
          onClick={onBack}
        >
          <ArrowLeft size={16} /> All companies
        </button>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-100 text-2xl font-black text-violet-700">
            {company.companyName.trim().charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-black tracking-tight">
                {company.companyName}
              </h2>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${company.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
              >
                {company.status}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Company ID {company.id} · Code{" "}
              <code className="font-bold">{company.slug}</code> ·{" "}
              {company.employeeCount ?? "—"} active employees
            </p>
          </div>
          <button
            type="button"
            className={purple}
            onClick={() => onOpenHRMS(company)}
            disabled={company.status !== "ACTIVE"}
          >
            Open HRMS <ArrowUpRight size={16} />
          </button>
        </div>
      </section>
      <div
        className={`${card} flex flex-wrap gap-1 p-2`}
        role="tablist"
        aria-label="Company detail sections"
      >
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${tab === item.key ? "bg-violet-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
            onClick={() => {
              setTab(item.key);
              setError("");
              setNotice("");
            }}
          >
            <item.icon size={16} />
            {item.label}
          </button>
        ))}
      </div>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          <Check size={17} />
          {notice}
        </div>
      )}
      {tab === "profile" && (
        <form
          className={`${card} space-y-6 p-5 sm:p-7`}
          onSubmit={(e) => void saveProfile(e)}
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black">Company profile</h3>
              <p className="mt-1 text-sm text-slate-500">
                Identity, address and verified legal details. The company code
                stays unchanged.
              </p>
            </div>
            {!editing ? (
              <button
                type="button"
                className={button}
                disabled={loading}
                onClick={() => setEditing(true)}
              >
                <Pencil size={16} /> Edit details
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  className={button}
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setCompanyName(company.companyName);
                    void saasService
                      .companyProfile(company.id)
                      .then((p) => {
                        const { companyId: _id, ...rest } = p;
                        setProfile({
                          ...blank,
                          ...Object.fromEntries(
                            Object.entries(rest).map(([k, v]) => [k, v ?? ""]),
                          ),
                        });
                      })
                      .catch(() => setProfile(blank));
                  }}
                >
                  {" "}
                  <X size={16} />
                  Cancel
                </button>
                <button type="submit" className={purple} disabled={busy}>
                  <Save size={16} />
                  {busy ? "Saving…" : "Save changes"}
                </button>
              </div>
            )}
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">
              Loading company information…
            </p>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-sm font-semibold text-slate-700">
                  Company display name
                  <input
                    value={companyName}
                    disabled={!editing || busy}
                    maxLength={180}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal disabled:bg-slate-50"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Permanent company code
                  <input
                    value={company.slug}
                    disabled
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-normal text-slate-500"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Do not change this code through profile editing.
                  </span>
                </label>
                {field("legalName", "Registered legal name")}
                {field("industry", "Industry / sector")}
                {field("companyEmail", "Company email", { type: "email" })}
                {field("phone", "Office phone", { type: "tel" })}
                <div className="md:col-span-2">
                  {field("website", "Company website", {
                    type: "url",
                    placeholder: "https://example.com",
                  })}
                </div>
              </div>
              <div>
                <h4 className="mb-3 flex items-center gap-2 border-b pb-2 text-base font-black">
                  <Building2 size={18} className="text-violet-600" />
                  Registered address
                </h4>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    {field("addressLine1", "Address line 1")}
                  </div>
                  <div className="md:col-span-2">
                    {field("addressLine2", "Address line 2")}
                  </div>
                  {field("city", "City")}
                  {field("stateName", "State / province")}
                  {field("postalCode", "PIN / postal code")}
                  {field("countryCode", "ISO country code", {
                    hint: "Example: IN, US, GB",
                  })}
                  {field("currencyCode", "ISO currency code", {
                    hint: "Example: INR, USD, GBP",
                  })}
                </div>
              </div>
              <div>
                <h4 className="mb-3 flex items-center gap-2 border-b pb-2 text-base font-black">
                  <ClipboardList size={18} className="text-violet-600" />
                  Tax and registration
                </h4>
                <div className="grid gap-4 md:grid-cols-2">
                  {field("pan", "PAN")}
                  {field("gstin", "GSTIN")}
                  {field("tan", "TAN")}
                  {field("cin", "CIN / registration number")}
                </div>
              </div>
              {editing && (
                <div className="flex justify-end">
                  <button type="submit" className={purple} disabled={busy}>
                    <Save size={16} />
                    {busy ? "Saving…" : "Save company details"}
                  </button>
                </div>
              )}
            </>
          )}
        </form>
      )}
      {tab === "admins" && (
        <PlatformAdministrationPage
          key={company.id}
          companies={[company]}
          selectedCompanyId={company.id}
          onUpdated={onUpdated}
        />
      )}
      {moduleToDisable && (
        <ActionDialog
          open
          title={`Disable ${moduleToDisable.code.replaceAll("_", " ")}?`}
          description={`Users in ${company.companyName} will lose access to this module until you enable it again.`}
          confirmLabel="Disable module"
          tone="danger"
          busy={busy}
          onCancel={() => setModuleToDisable(null)}
          onConfirm={() =>
            void setModule(moduleToDisable).finally(() =>
              setModuleToDisable(null),
            )
          }
        />
      )}
      {tab === "modules" && (
        <section className={`${card} p-5 sm:p-7`}>
          <h3 className="text-lg font-black">HRMS module access</h3>
          <p className="mt-1 text-sm text-slate-500">
            New companies have all original modules enabled by default.
            Explicitly disable a module only when access must be restricted.
          </p>
          {loading ? (
            <p className="mt-5 text-sm text-slate-500">Loading modules…</p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {modules.map((m) => (
                <label
                  key={m.code}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm font-semibold"
                >
                  <span>{m.code.replaceAll("_", " ")}</span>
                  <input
                    type="checkbox"
                    aria-label={`Enable ${m.code}`}
                    checked={m.enabled}
                    disabled={busy}
                    onChange={() => {
                      if (m.enabled) setModuleToDisable(m);
                      else void setModule(m);
                    }}
                    className="h-5 w-5 accent-violet-600"
                  />
                </label>
              ))}
            </div>
          )}
          {!loading && modules.length === 0 && (
            <p className="mt-5 text-sm text-slate-500">
              No module settings were returned.
            </p>
          )}
        </section>
      )}
      {tab === "branding" && (
        <div className="space-y-4">
          <CompanyLogoEditor
            key={company.id}
            companyId={company.id}
            companyName={company.companyName}
          />
          <p className="text-xs text-slate-500">
            Logo changes apply to the selected company only. The original
            company HRMS layout is preserved.
          </p>
        </div>
      )}
    </div>
  );
}
