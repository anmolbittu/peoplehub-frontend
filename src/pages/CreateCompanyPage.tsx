import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CircleAlert,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  Globe2,
  ImagePlus,
  Mail,
  MapPin,
  ShieldCheck,
  UploadCloud,
  UserRound,
  X,
} from "lucide-react";
import { apiErrorMessage } from "../services/api";
import {
  saasService,
  type CompanyCreateRequest,
  type CreatedCompany,
} from "../services/saasService";

type Draft = {
  companyName: string;
  slug: string;
  adminEmail: string;
  adminFirstName: string;
  adminLastName: string;
  legalName: string;
  industry: string;
  companyEmail: string;
  phone: string;
  website: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateName: string;
  postalCode: string;
  countryCode: string;
  pan: string;
  gstin: string;
  tan: string;
  cin: string;
  currencyCode: string;
};
type FieldName = keyof Draft;
type Errors = Partial<Record<FieldName | "logo" | "adminPassword", string>>;
type Props = {
  onCancel: () => void;
  onCreated: (
    company: CreatedCompany,
    companyName: string,
  ) => void | Promise<void>;
};

const INITIAL: Draft = {
  companyName: "",
  slug: "",
  adminEmail: "",
  adminFirstName: "",
  adminLastName: "",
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
const STEPS = [
  {
    title: "Company identity",
    caption: "Brand, legal name and logo",
    icon: Building2,
  },
  {
    title: "Contact & address",
    caption: "Office, email and region",
    icon: MapPin,
  },
  {
    title: "Legal & tax",
    caption: "Applicable registrations",
    icon: FileCheck2,
  },
  {
    title: "Company Admin",
    caption: "Login and initial password",
    icon: UserRound,
  },
  {
    title: "Review & create",
    caption: "Confirm company setup",
    icon: BadgeCheck,
  },
] as const;
const COUNTRIES = [
  { value: "IN", label: "India", currency: "INR" },
  { value: "US", label: "United States", currency: "USD" },
  { value: "GB", label: "United Kingdom", currency: "GBP" },
  { value: "AE", label: "United Arab Emirates", currency: "AED" },
  { value: "SG", label: "Singapore", currency: "SGD" },
  { value: "AU", label: "Australia", currency: "AUD" },
  { value: "CA", label: "Canada", currency: "CAD" },
] as const;
const INDIA_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Jammu and Kashmir",
  "Ladakh",
  "Puducherry",
  "Chandigarh",
  "Lakshadweep",
  "Andaman and Nicobar Islands",
  "Dadra and Nagar Haveli and Daman and Diu",
];
const fieldClass =
  "mt-1.5 w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const slugPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const reservedSlugs = new Set(["api", "www", "localhost", "platform", "admin"]);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63);
}

function SectionHeading({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-3 border-b border-slate-100 pb-5">
      <div className="rounded-xl bg-violet-50 p-3 text-violet-600">{icon}</div>
      <div>
        <h2 className="text-xl font-black text-slate-950">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

export default function CreateCompanyPage({ onCancel, onCreated }: Props) {
  const [form, setForm] = useState<Draft>(INITIAL);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [submissionError, setSubmissionError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [useCustomPassword, setUseCustomPassword] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [requirePasswordChange, setRequirePasswordChange] = useState(false);

  useEffect(() => {
    if (!logo) {
      setLogoPreview(null);
      return;
    }
    const url = URL.createObjectURL(logo);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  const companyInitial = useMemo(
    () => form.companyName.trim().charAt(0).toUpperCase() || "C",
    [form.companyName],
  );

  const update = (key: FieldName, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setSubmissionError("");
    setAccepted(false);
  };
  const updateName = (value: string) => {
    setForm((previous) => ({
      ...previous,
      companyName: value,
      ...(!slugTouched ? { slug: slugify(value) } : {}),
    }));
    setErrors((previous) => ({
      ...previous,
      companyName: undefined,
      slug: undefined,
    }));
    setAccepted(false);
  };

  function validate(index: number): Errors {
    const e: Errors = {};
    const required = (key: FieldName, label: string) => {
      if (!form[key].trim()) e[key] = `${label} is required.`;
    };
    switch (index) {
      case 0:
        required("companyName", "Company display name");
        required("legalName", "Registered legal name");
        required("slug", "Company code");
        if (form.companyName.length > 180)
          e.companyName = "Maximum 180 characters.";
        if (form.legalName.length > 180)
          e.legalName = "Maximum 180 characters.";
        if (!slugPattern.test(form.slug) || reservedSlugs.has(form.slug))
          e.slug =
            "Use 1–63 lowercase letters, numbers or hyphens; reserved names are not allowed.";
        if (form.website.trim()) {
          try {
            const parsed = new URL(form.website.trim());
            if (!["https:", "http:"].includes(parsed.protocol))
              throw Error("scheme");
          } catch {
            e.website = "Enter a full http:// or https:// website URL.";
          }
        }
        break;
      case 1:
        required("companyEmail", "Official company email");
        required("phone", "Phone number");
        if (form.companyEmail && !emailPattern.test(form.companyEmail.trim()))
          e.companyEmail = "Enter a valid email address.";
        if (form.phone && !/^[+\d\s()\-]{7,30}$/.test(form.phone.trim()))
          e.phone = "Enter a phone number with country code if applicable.";
        for (const [key, label] of [
          ["addressLine1", "Registered address"],
          ["city", "City"],
          ["stateName", "State / province"],
          ["postalCode", "Postal code"],
          ["countryCode", "Country"],
          ["currencyCode", "Currency"],
        ] as const)
          required(key, label);
        if (
          form.countryCode === "IN" &&
          form.postalCode &&
          !/^\d{6}$/.test(form.postalCode.trim())
        )
          e.postalCode = "Indian PIN codes must contain exactly 6 digits.";
        break;
      case 2:
        if (form.countryCode === "IN") {
          const pan = form.pan.trim().toUpperCase();
          const gstin = form.gstin.trim().toUpperCase();
          const tan = form.tan.trim().toUpperCase();
          const cin = form.cin.trim().toUpperCase();
          if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan))
            e.pan = "PAN must contain 10 characters in ABCDE1234F format.";
          if (
            gstin &&
            !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)
          )
            e.gstin = "GSTIN must be a valid 15-character format.";
          if (tan && !/^[A-Z]{4}\d{5}[A-Z]$/.test(tan))
            e.tan = "TAN must contain 10 characters.";
          if (cin && !/^[A-Z0-9]{21}$/.test(cin))
            e.cin = "CIN must contain 21 letters/numbers.";
        }
        break;
      case 3:
        required("adminFirstName", "Admin first name");
        required("adminLastName", "Admin last name");
        required("adminEmail", "Admin login email");
        if (form.adminEmail && !emailPattern.test(form.adminEmail.trim()))
          e.adminEmail = "Enter a valid Admin email address.";
        if (
          useCustomPassword &&
          (!/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,128}$/.test(
            adminPassword,
          ) ||
            /\s/.test(adminPassword))
        ) {
          e.adminPassword =
            "Use 12–128 characters with upper/lowercase, number and symbol, without spaces.";
        }
        if (form.adminFirstName.length > 100 || form.adminLastName.length > 100)
          e.adminLastName = "Admin names may have at most 100 characters.";
        break;
    }
    return e;
  }

  // Viewing sections does not save a company and does not require completed fields.
  // Validation is enforced only when the user submits Create company & Admin.
  const goToStep = (target: number) => {
    if (target < 0 || target >= STEPS.length || submitting) return;
    setErrors({});
    setSubmissionError("");
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Progress indicates valid information, not merely which tabs were visited.
  const completeSections = STEPS.slice(0, 4).filter(
    (_, index) => Object.keys(validate(index)).length === 0,
  ).length;

  const incompleteSections = STEPS.slice(0, 4)
    .map((section, index) => ({
      index,
      title: section.title,
      problems: Object.values(validate(index)),
    }))
    .filter((section) => section.problems.length > 0);

  const onLogoChange = (file: File | null) => {
    if (!file) {
      setLogo(null);
      setAccepted(false);
      setErrors((old) => ({ ...old, logo: undefined }));
      return;
    }
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setErrors((old) => ({
        ...old,
        logo: "Please select a PNG or JPEG logo.",
      }));
      return;
    }
    if (file.size > 1024 * 1024) {
      setErrors((old) => ({
        ...old,
        logo: "The backend accepts logos up to 1 MB.",
      }));
      return;
    }
    setErrors((old) => ({ ...old, logo: undefined }));
    setLogo(file);
    setAccepted(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    for (let index = 0; index <= 3; index += 1) {
      const found = validate(index);
      if (Object.keys(found).length) {
        setErrors(found);
        setStep(index);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }
    if (!accepted) {
      setSubmissionError(
        "Confirm the information before creating the company.",
      );
      return;
    }
    setSubmissionError("");
    setSubmitting(true);
    const payload: CompanyCreateRequest = {
      slug: form.slug.trim().toLowerCase(),
      companyName: form.companyName.trim(),
      adminEmail: form.adminEmail.trim().toLowerCase(),
      adminFirstName: form.adminFirstName.trim(),
      adminLastName: form.adminLastName.trim(),
      adminPassword: useCustomPassword ? adminPassword : null,
      requirePasswordChange: useCustomPassword ? requirePasswordChange : true,
      profile: {
        legalName: form.legalName.trim(),
        industry: form.industry.trim(),
        companyEmail: form.companyEmail.trim().toLowerCase(),
        phone: form.phone.trim(),
        website: form.website.trim(),
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        city: form.city.trim(),
        stateName: form.stateName.trim(),
        postalCode: form.postalCode.trim(),
        countryCode: form.countryCode,
        pan: form.pan.trim().toUpperCase(),
        gstin: form.gstin.trim().toUpperCase(),
        tan: form.tan.trim().toUpperCase(),
        cin: form.cin.trim().toUpperCase(),
        currencyCode: form.currencyCode,
      },
    };
    try {
      const created = logo
        ? await saasService.createCompanyWithLogo(payload, logo)
        : await saasService.createCompany(payload);
      await onCreated(created, payload.companyName);
    } catch (error) {
      setSubmissionError(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const input = (
    key: FieldName,
    label: string,
    options: {
      placeholder?: string;
      required?: boolean;
      type?: string;
      maxLength?: number;
      hint?: string;
      autoComplete?: string;
    } = {},
  ) => (
    <label
      className="block min-w-0 text-sm font-semibold text-slate-700"
      key={key}
    >
      {label}
      {options.required && <span className="ml-1 text-rose-500">*</span>}
      <input
        name={key}
        type={options.type ?? "text"}
        autoComplete={options.autoComplete ?? "off"}
        value={form[key]}
        onChange={(event) =>
          key === "companyName"
            ? updateName(event.target.value)
            : key === "slug"
              ? (setSlugTouched(true), update(key, slugify(event.target.value)))
              : update(key, event.target.value)
        }
        placeholder={options.placeholder}
        maxLength={options.maxLength ?? 255}
        aria-invalid={Boolean(errors[key])}
        className={`${fieldClass} ${errors[key] ? "border-rose-400" : "border-slate-200"}`}
      />
      {options.hint && (
        <span className="mt-1 block text-xs font-normal text-slate-500">
          {options.hint}
        </span>
      )}
      {errors[key] && (
        <span className="mt-1 block text-xs font-medium text-rose-600">
          {errors[key]}
        </span>
      )}
    </label>
  );

  const reviewRow = (label: string, value: string) => (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="max-w-[65%] break-words text-right text-sm font-semibold text-slate-800">
        {value || "Not provided"}
      </span>
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="mx-auto max-w-7xl"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-violet-100 p-3 text-violet-700">
            <Building2 size={23} />
          </span>
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-950">
              Register a new company
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Create a full HRMS workspace with legal identity, contacts,
              address and an Admin account.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={submitting}
          onClick={onCancel}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <X size={16} /> Cancel
        </button>
      </div>

      <div className="mb-5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        You may open any section, click Next or Previous, and review the entire
        form without filling every field first. Nothing is saved to the server
        until you click <strong>Create company &amp; Admin</strong>.
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-6">
          <p className="mb-4 px-2 text-xs font-black uppercase tracking-widest text-slate-400">
            Company setup
          </p>
          <nav
            aria-label="Company registration sections"
            className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1"
          >
            {STEPS.map((item, index) => {
              const Icon = item.icon;
              const active = step === index;
              return (
                <button
                  type="button"
                  key={item.title}
                  onClick={() => goToStep(index)}
                  disabled={submitting}
                  aria-current={active ? "step" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left transition ${active ? "bg-violet-600 text-white shadow-lg shadow-violet-100" : "hover:bg-slate-50 text-slate-700"}`}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${active ? "bg-white/20" : "bg-slate-100 text-violet-700"}`}
                  >
                    {index < 4 &&
                    Object.keys(validate(index)).length === 0 &&
                    !active ? (
                      <CheckCircle2 size={19} />
                    ) : (
                      <Icon size={19} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">
                      {item.title}
                    </span>
                    <span
                      className={`block text-xs ${active ? "text-violet-100" : "text-slate-400"}`}
                    >
                      {item.caption}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="mt-5 border-t border-slate-100 px-2 pt-5">
            <div className="mb-2 flex justify-between text-xs font-bold text-slate-500">
              <span>Details ready</span>
              <span>{completeSections} of 4 required sections</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-violet-600 transition-all"
                style={{ width: `${(completeSections / 4) * 100}%` }}
              />
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              All original HRMS modules will be enabled for the new company.
              Data stays separated by company.
            </p>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            {step === 0 && (
              <>
                <SectionHeading
                  icon={<Building2 size={22} />}
                  title="Company identity"
                  description="Set the name employees will see and the legal name used for official records."
                />
                <div className="grid gap-5 md:grid-cols-2">
                  {input("companyName", "Display / company name", {
                    required: true,
                    placeholder: "e.g. RDA Pvt Ltd",
                    maxLength: 180,
                  })}
                  {input("legalName", "Registered legal name", {
                    required: true,
                    placeholder: "e.g. RDA Private Limited",
                    maxLength: 180,
                  })}
                  {input("slug", "Unique company code", {
                    required: true,
                    placeholder: "e.g. rda",
                    maxLength: 63,
                    hint: "Used internally for company selection and data isolation. Choose carefully; changing it later requires a coordinated migration.",
                  })}
                  {input("industry", "Industry / business sector", {
                    placeholder: "e.g. IT Services / Consulting",
                    maxLength: 100,
                  })}
                  <div className="md:col-span-2">
                    {input("website", "Official website", {
                      type: "url",
                      placeholder: "https://www.example.com",
                      maxLength: 250,
                    })}
                  </div>
                </div>
                <div className="mt-7 rounded-2xl border border-dashed border-violet-200 bg-violet-50/40 p-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-white text-3xl font-black text-violet-700">
                      {logoPreview ? (
                        <img
                          src={logoPreview}
                          alt="Company logo preview"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        companyInitial
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black">Company logo</p>
                      <p className="text-xs text-slate-500">
                        Optional. PNG or JPEG, maximum 1 MB, recommended at most
                        2000 × 2000 pixels.
                      </p>
                      <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-bold text-violet-700 shadow-sm ring-1 ring-violet-200 hover:bg-violet-50">
                        <UploadCloud size={16} />{" "}
                        {logo ? "Change logo" : "Upload logo"}
                        <input
                          className="sr-only"
                          type="file"
                          accept="image/png,image/jpeg"
                          onChange={(event) =>
                            onLogoChange(event.target.files?.[0] ?? null)
                          }
                        />
                      </label>
                      {logo && (
                        <button
                          type="button"
                          onClick={() => onLogoChange(null)}
                          className="ml-3 text-xs font-bold text-slate-500 hover:text-rose-600"
                        >
                          Remove
                        </button>
                      )}
                      {errors.logo && (
                        <p className="mt-2 text-xs text-rose-600">
                          {errors.logo}
                        </p>
                      )}
                    </div>
                    <ImagePlus
                      size={28}
                      className="hidden text-violet-300 md:block"
                    />
                  </div>
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <SectionHeading
                  icon={<Mail size={22} />}
                  title="Official contact details"
                  description="How employees, partners and administrators can contact the company."
                />
                <div className="grid gap-5 md:grid-cols-2">
                  {input("companyEmail", "Official company email", {
                    required: true,
                    type: "email",
                    placeholder: "contact@example.com",
                    maxLength: 150,
                  })}
                  {input("phone", "Office phone number", {
                    required: true,
                    type: "tel",
                    placeholder: "+91 98765 43210",
                    maxLength: 30,
                  })}
                </div>
                <div className="mt-6 flex gap-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-900">
                  <Globe2 className="shrink-0" size={18} />
                  <span>
                    The official company email can differ from the Admin login
                    email. Company communication and Admin credentials are kept
                    separate.
                  </span>
                </div>
                <div className="my-7 border-t border-slate-200 pt-6" />
                <SectionHeading
                  icon={<MapPin size={22} />}
                  title="Registered office and regional settings"
                  description="Address and regional details used in the company profile."
                />
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="md:col-span-2">
                    {input("addressLine1", "Registered address line 1", {
                      required: true,
                      placeholder: "Building number, street, area",
                      maxLength: 255,
                    })}
                  </div>
                  <div className="md:col-span-2">
                    {input("addressLine2", "Registered address line 2", {
                      placeholder: "Landmark or floor (optional)",
                      maxLength: 255,
                    })}
                  </div>
                  {input("city", "City", {
                    required: true,
                    placeholder: "Bengaluru",
                    maxLength: 100,
                  })}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700">
                      State / province <span className="text-rose-500">*</span>
                      <input
                        list="company-states"
                        value={form.stateName}
                        onChange={(event) =>
                          update("stateName", event.target.value)
                        }
                        placeholder="Karnataka"
                        maxLength={100}
                        className={`${fieldClass} ${errors.stateName ? "border-rose-400" : "border-slate-200"}`}
                      />
                      {form.countryCode === "IN" && (
                        <datalist id="company-states">
                          {INDIA_STATES.map((state) => (
                            <option value={state} key={state} />
                          ))}
                        </datalist>
                      )}
                      {errors.stateName && (
                        <span className="mt-1 block text-xs text-rose-600">
                          {errors.stateName}
                        </span>
                      )}
                    </label>
                  </div>
                  {input(
                    "postalCode",
                    form.countryCode === "IN"
                      ? "PIN code"
                      : "Postal / ZIP code",
                    {
                      required: true,
                      placeholder:
                        form.countryCode === "IN" ? "560001" : "Postal code",
                      maxLength: 20,
                    },
                  )}
                  <label className="block text-sm font-semibold text-slate-700">
                    Country <span className="text-rose-500">*</span>
                    <select
                      value={form.countryCode}
                      onChange={(event) => {
                        const selected = COUNTRIES.find(
                          (item) => item.value === event.target.value,
                        );
                        setForm((old) => ({
                          ...old,
                          countryCode: event.target.value,
                          currencyCode: selected?.currency ?? old.currencyCode,
                          stateName: "",
                          postalCode: "",
                        }));
                        setErrors((old) => ({
                          ...old,
                          countryCode: undefined,
                          stateName: undefined,
                          postalCode: undefined,
                        }));
                        setAccepted(false);
                      }}
                      className={`${fieldClass} border-slate-200`}
                    >
                      {COUNTRIES.map((country) => (
                        <option value={country.value} key={country.value}>
                          {country.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Company currency <span className="text-rose-500">*</span>
                    <select
                      className={`${fieldClass} border-slate-200`}
                      value={form.currencyCode}
                      onChange={(event) =>
                        update("currencyCode", event.target.value)
                      }
                    >
                      {[
                        "INR",
                        "USD",
                        "GBP",
                        "AED",
                        "SGD",
                        "AUD",
                        "CAD",
                        "EUR",
                      ].map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <SectionHeading
                  icon={<CreditCard size={22} />}
                  title="Legal registration and tax details"
                  description="Save statutory company identifiers now, or add optional values later from company profile settings."
                />
                <div className="grid gap-5 md:grid-cols-2">
                  {input("pan", "Company PAN", {
                    placeholder: "ABCDE1234F",
                    maxLength: 10,
                    hint: "Optional; used for Indian statutory and tax records.",
                  })}
                  {input("gstin", "GSTIN", {
                    placeholder: "29ABCDE1234F1Z5",
                    maxLength: 15,
                    hint: "Optional if the company is not GST registered.",
                  })}
                  {input("tan", "TAN", {
                    placeholder: "ABCD12345E",
                    maxLength: 10,
                    hint: "Optional tax deduction account number.",
                  })}
                  {input("cin", "CIN / registration number", {
                    placeholder: "21-character CIN, if applicable",
                    maxLength: 30,
                    hint: "Optional corporate registration identifier.",
                  })}
                </div>
                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
                  These identifiers are optional because not every business has
                  all registrations. Enter only verified values. Formats are
                  checked for India, and the backend stores them in the company
                  profile.
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <SectionHeading
                  icon={<ShieldCheck size={22} />}
                  title="Create the first Company Admin"
                  description="This person gets the company ADMIN role and can manage the company's original HRMS modules."
                />
                <div className="grid gap-5 md:grid-cols-2">
                  {input("adminFirstName", "Admin first name", {
                    required: true,
                    placeholder: "First name",
                    maxLength: 100,
                  })}
                  {input("adminLastName", "Admin last name", {
                    required: true,
                    placeholder: "Last name",
                    maxLength: 100,
                  })}
                  <div className="md:col-span-2">
                    {input("adminEmail", "Admin login email", {
                      required: true,
                      type: "email",
                      placeholder: "admin@example.com",
                      maxLength: 150,
                      hint: "Must be a new login address. Existing accounts should be added with the invitation workflow instead.",
                    })}
                  </div>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
                    <CheckCircle2 className="shrink-0" size={19} />
                    <span>
                      Admin membership will be active immediately after
                      creation.
                    </span>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl bg-violet-50 p-4 text-sm text-violet-800">
                    <ShieldCheck className="shrink-0" size={19} />
                    <span>
                      One-time login password is shown securely after creation.
                    </span>
                  </div>
                </div>
                <div className="mt-6 rounded-xl border border-slate-200 p-5">
                  <p className="font-bold text-slate-900">
                    Initial Admin password
                  </p>
                  <div className="mt-3 flex flex-wrap gap-5 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="passwordMode"
                        checked={!useCustomPassword}
                        onChange={() => {
                          setUseCustomPassword(false);
                          setAdminPassword("");
                          setErrors((old) => ({
                            ...old,
                            adminPassword: undefined,
                          }));
                          setAccepted(false);
                        }}
                      />
                      <span>Generate a secure temporary password</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="passwordMode"
                        checked={useCustomPassword}
                        onChange={() => {
                          setUseCustomPassword(true);
                          setAccepted(false);
                        }}
                      />
                      <span>Super Admin sets a custom password</span>
                    </label>
                  </div>
                  {useCustomPassword ? (
                    <>
                      <div className="relative mt-4">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={adminPassword}
                          onChange={(e) => {
                            setAdminPassword(e.target.value);
                            setErrors((old) => ({
                              ...old,
                              adminPassword: undefined,
                            }));
                            setAccepted(false);
                          }}
                          autoComplete="new-password"
                          placeholder="12+ characters with mixed case, number and symbol"
                          className={fieldClass + " pr-12 border-slate-200"}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-4 text-slate-500"
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}
                        </button>
                      </div>
                      {errors.adminPassword && (
                        <p role="alert" className="mt-2 text-xs text-rose-600">
                          {errors.adminPassword}
                        </p>
                      )}
                      <label className="mt-3 flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={requirePasswordChange}
                          onChange={(e) => {
                            setRequirePasswordChange(e.target.checked);
                            setAccepted(false);
                          }}
                        />
                        Require Admin to change the password at first login
                      </label>
                      <p className="mt-2 text-xs text-slate-500">
                        If unchecked, the Admin can keep the chosen password or
                        change it later. Password is never stored in readable
                        form.
                      </p>
                    </>
                  ) : (
                    <p className="mt-3 text-sm text-slate-600">
                      A random password will be displayed only once after
                      creating the company; the Admin must change it at first
                      login.
                    </p>
                  )}
                  <p className="mt-3 text-xs text-slate-500">
                    The Admin will receive an account-notification email without
                    a password. Share the password securely, or reset it if
                    delivery fails.
                  </p>
                </div>
              </>
            )}
            {step === 4 && (
              <>
                <SectionHeading
                  icon={<BadgeCheck size={22} />}
                  title="Review company registration"
                  description="You can preview everything now. Required fields are checked only when you create the company."
                />
                {incompleteSections.length > 0 && (
                  <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <p className="font-bold">
                      {incompleteSections.length} section(s) need information
                      before company creation.
                    </p>
                    <p className="mt-1 text-xs">
                      You can continue reviewing. Use these links when you are
                      ready to complete the details:
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {incompleteSections.map((section) => (
                        <button
                          key={section.index}
                          type="button"
                          className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-amber-100"
                          onClick={() => {
                            goToStep(section.index);
                            setErrors(validate(section.index));
                          }}
                          title={section.problems.join(" ")}
                        >
                          {section.title} ({section.problems.length})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h3 className="mb-3 flex items-center gap-2 font-black">
                      <Building2 size={18} className="text-violet-600" />{" "}
                      Company
                    </h3>
                    {reviewRow("Display name", form.companyName)}
                    {reviewRow("Legal name", form.legalName)}
                    {reviewRow("Company code", form.slug)}
                    {reviewRow("Industry", form.industry)}
                    {reviewRow("Website", form.website)}
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h3 className="mb-3 flex items-center gap-2 font-black">
                      <MapPin size={18} className="text-violet-600" /> Contact
                      and address
                    </h3>
                    {reviewRow("Company email", form.companyEmail)}
                    {reviewRow("Phone", form.phone)}
                    {reviewRow(
                      "Address",
                      [
                        form.addressLine1,
                        form.addressLine2,
                        form.city,
                        form.stateName,
                        form.postalCode,
                      ]
                        .filter(Boolean)
                        .join(", "),
                    )}
                    {reviewRow(
                      "Country / currency",
                      `${form.countryCode} / ${form.currencyCode}`,
                    )}
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h3 className="mb-3 flex items-center gap-2 font-black">
                      <FileCheck2 size={18} className="text-violet-600" /> Tax
                      details
                    </h3>
                    {reviewRow("PAN", form.pan.toUpperCase())}
                    {reviewRow("GSTIN", form.gstin.toUpperCase())}
                    {reviewRow("TAN", form.tan.toUpperCase())}
                    {reviewRow("CIN", form.cin.toUpperCase())}
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h3 className="mb-3 flex items-center gap-2 font-black">
                      <UserRound size={18} className="text-violet-600" /> First
                      Admin
                    </h3>
                    {reviewRow(
                      "Full name",
                      `${form.adminFirstName} ${form.adminLastName}`,
                    )}
                    {reviewRow("Login email", form.adminEmail)}
                    {reviewRow(
                      "Password setup",
                      useCustomPassword
                        ? "Custom password configured"
                        : "One-time generated password",
                    )}
                    {reviewRow(
                      "Logo",
                      logo ? logo.name : "Default company initial",
                    )}
                    {reviewRow("Modules", "All HRMS modules enabled")}
                  </div>
                </div>
                <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-violet-600"
                    checked={accepted}
                    onChange={(event) => setAccepted(event.target.checked)}
                  />
                  <span>
                    I have reviewed the company details. Create the active
                    company with standard HRMS modules and provision the Company
                    Admin login.
                  </span>
                </label>
              </>
            )}
          </div>

          {submissionError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              <CircleAlert size={19} className="shrink-0" />{" "}
              <span>{submissionError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <button
              type="button"
              disabled={submitting}
              onClick={() => (step === 0 ? onCancel() : goToStep(step - 1))}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <ArrowLeft size={17} />{" "}
              {step === 0 ? "Back to companies" : "Previous"}
            </button>
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => goToStep(step + 1)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-100 transition hover:from-violet-700 hover:to-indigo-700"
              >
                Next section <ArrowRight size={17} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting || !accepted}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <BadgeCheck size={18} />{" "}
                {submitting ? "Creating company…" : "Create company & Admin"}
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
