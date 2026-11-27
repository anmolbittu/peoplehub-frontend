import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  ShieldCheck,
  Plus,
  Users,
  Mail,
  ArrowLeft,
  FileCheck,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import { useSelectedCompany } from "../../context/SelectedCompany";
import {
  insuranceService as service,
  type Policy,
  type PolicyInput,
  type Rules,
  type Enrollment,
  type EnrollmentDetail,
  type Draft,
  type Quote,
  type Employee,
  type Member,
  type ProfileDocument,
} from "../../services/insuranceService";
import { apiErrorMessage } from "../../services/api";
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
const readable = (value: string) => value.replaceAll("_", " ").toLowerCase();
const isoDate = (value: unknown): string => {
  if (typeof value === "string")
    return value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || "";
  return "";
};
const today = () => {
  const value = new Date();
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
};
const defaults: Rules = {
  baseCoverage: 500000,
  maxCoverage: 1000000,
  basePremium: 12000,
  companyBase: 12000,
  upgradePerLakh: 1500,
  parentMethod: "AGE_BANDS",
  parentFixed: 6000,
  parentBands: [
    { maxAge: 60, premium: 6000 },
    { maxAge: 75, premium: 9000 },
    { maxAge: 120, premium: 12000 },
  ],
  parentContributionMethod: "PERCENT",
  parentContribution: 25,
  parentCap: 2000,
  prorate: false,
  adjustment: 0,
  adjustmentReason: "",
  requireAadhaar: true,
  requirePan: true,
};
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="label flex flex-col gap-2">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Badge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    CONFIRMED:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    ACTIVE:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    SUBMITTED:
      "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    HR_APPROVED:
      "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
    CHANGES_REQUESTED:
      "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  };
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${colors[status] || "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}
    >
      {readable(status)}
    </span>
  );
}
function ErrorBox({ text }: { text: string }) {
  return text ? (
    <p
      className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200"
      role="alert"
    >
      {text}
    </p>
  ) : null;
}
export default function InsurancePage() {
  const company = useSelectedCompany();
  return <InsuranceWorkspace key={company?.slug || "own-company"} />;
}
function InsuranceWorkspace() {
  const [policies, setPolicies] = useState<Policy[]>([]),
    [policyId, setPolicyId] = useState(0),
    [manage, setManage] = useState(false),
    [me, setMe] = useState(0);
  const [tab, setTab] = useState("Overview"),
    [rows, setRows] = useState<Enrollment[]>([]),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<number[]>([]),
    [bulk, setBulk] = useState(false),
    [editPolicy, setEditPolicy] = useState<Policy | null | undefined>(
      undefined,
    ),
    [detailId, setDetailId] = useState<number | null>(null);
  const policy = policies.find((p) => p.id === policyId);
  async function reloadPolicies() {
    const data = await service.bootstrap();
    setPolicies(data.policies);
    setManage(data.canManage);
    setMe(data.employeeId);
    setPolicyId((current) =>
      data.policies.some((p) => p.id === current)
        ? current
        : data.policies[0]?.id || 0,
    );
  }
  async function reloadRows() {
    if (policyId) setRows(await service.list(policyId));
  }
  useEffect(() => {
    let live = true;
    service
      .bootstrap()
      .then((data) => {
        if (live) {
          setPolicies(data.policies);
          setManage(data.canManage);
          setMe(data.employeeId);
          setPolicyId(data.policies[0]?.id || 0);
        }
      })
      .catch((e) => {
        if (live) setError(apiErrorMessage(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    setRows([]);
    setSelected([]);
    if (!policyId) return;
    let live = true;
    service
      .list(policyId)
      .then((data) => {
        if (live) setRows(data);
      })
      .catch((e) => {
        if (live) setError(apiErrorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [policyId]);
  async function invite() {
    if (!policyId || !selected.length) return;
    setBusy(true);
    setError("");
    try {
      const result = await service.invite(policyId, selected, true);
      setNotice(result.message);
      await reloadRows();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const filtered = rows.filter(
    (r) =>
      (!statusFilter || r.status === statusFilter) &&
      `${r.employee_name} ${r.employee_code}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  if (detailId)
    return (
      <EnrollmentEditor
        key={detailId}
        id={detailId}
        manage={manage}
        onBack={() => {
          setDetailId(null);
          void reloadRows().catch((e) => setError(apiErrorMessage(e)));
        }}
      />
    );
  return (
    <div className="page-shell space-y-6 text-slate-900 dark:text-slate-100">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Employee Services / Insurance
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {manage ? "Health Insurance" : "My Insurance"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {manage
              ? "A healthier team starts with the right coverage."
              : "Your health. Your family. Your peace of mind."}
          </p>
        </div>
        {manage && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={busy || !selected.length}
              onClick={() => void invite()}
              className="btn-secondary"
            >
              <Mail size={16} />
              Invite selected
            </button>
            <button
              className="btn-primary"
              disabled={!policy}
              onClick={() => setBulk(true)}
            >
              <Plus size={16} />
              Bulk enroll
            </button>
          </div>
        )}
      </header>
      <ErrorBox text={error} />
      {notice && (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
          role="status"
        >
          {notice}
        </p>
      )}
      {loading && <p>Loading insurance…</p>}
      {policy && (
        <section className="card space-y-4 p-5 sm:p-6 flex flex-wrap items-center gap-5">
          <ShieldCheck
            className="text-violet-600 dark:text-violet-400"
            size={30}
          />
          <div>
            <h2 className="text-lg font-semibold">
              {policy.name}{" "}
              <Badge status={policy.active ? "ACTIVE" : "INACTIVE"} />
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {policy.insurer}
            </p>
          </div>
          <div>
            <small className="block text-xs text-slate-500 dark:text-slate-400">
              Policy number
            </small>
            <p>{policy.policy_number}</p>
          </div>
          <div>
            <small className="block text-xs text-slate-500 dark:text-slate-400">
              Coverage period
            </small>
            <p>
              {policy.start_date} – {policy.end_date}
            </p>
          </div>
          <div>
            <small className="block text-xs text-slate-500 dark:text-slate-400">
              Base family coverage
            </small>
            <p>{money(policy.rules.baseCoverage)}</p>
          </div>
          <select
            aria-label="Select policy"
            value={policyId}
            onChange={(e) => setPolicyId(Number(e.target.value))}
            className="select"
          >
            {policies.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </section>
      )}
      <nav
        className="flex gap-3 overflow-x-auto border-b border-slate-200 dark:border-slate-700"
        aria-label="Insurance sections"
      >
        {(manage
          ? [
              "Overview",
              "Providers & policies",
              "Premium rules",
              "Employee enrollments",
            ]
          : [
              "My coverage",
              "Policy benefits",
              "Claims support",
              "Network hospitals",
            ]
        ).map((name) => (
          <button
            key={name}
            className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition ${tab === name || (tab === "Overview" && name === "My coverage") ? "border-violet-600 text-violet-700 dark:border-violet-400 dark:text-violet-300" : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"}`}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      {!loading && !policies.length && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">
            No insurance policy available
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {manage
              ? "Add your company's actual insurance policy to begin."
              : "Your company has not published an insurance policy yet."}
          </p>
          {manage && (
            <button className="btn-primary" onClick={() => setEditPolicy(null)}>
              Add policy
            </button>
          )}
        </section>
      )}
      {policy &&
        manage &&
        (tab === "Overview" || tab === "Employee enrollments") && (
          <>
            {tab === "Overview" && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  [
                    "Enrollment drafts",
                    rows.filter((r) => r.status === "DRAFT").length,
                    Users,
                  ],
                  [
                    "Pending review",
                    rows.filter((r) => r.status === "SUBMITTED").length,
                    Clock3,
                  ],
                  [
                    "Confirmed members",
                    rows.filter((r) => r.status === "CONFIRMED").length,
                    CheckCircle2,
                  ],
                  [
                    "Invitations queued/sent",
                    rows.filter((r) => r.invited_at).length,
                    Mail,
                  ],
                ].map(([label, value, Icon]) => {
                  const Symbol = Icon as typeof Users;
                  return (
                    <section
                      className="card space-y-4 p-5 sm:p-6"
                      key={String(label)}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <small className="block text-xs text-slate-500 dark:text-slate-400">
                          {String(label)}
                        </small>
                        <Symbol
                          size={20}
                          className="text-violet-600 dark:text-violet-400"
                        />
                      </div>
                      <strong className="block text-3xl font-bold">
                        {Number(value)}
                      </strong>
                    </section>
                  );
                })}
              </div>
            )}
            <section className="card space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Enrollment overview</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Track coverage from invitation to insurer confirmation.
                  </p>
                </div>
                <button onClick={() => setBulk(true)} className="btn-secondary">
                  Enroll employees
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  placeholder="Search by name or employee ID"
                  aria-label="Search enrollments"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="input"
                />
                <select
                  aria-label="Enrollment status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="select"
                >
                  <option value="">All statuses</option>
                  {[
                    "DRAFT",
                    "SUBMITTED",
                    "CHANGES_REQUESTED",
                    "HR_APPROVED",
                    "CONFIRMED",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="table min-w-full">
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Select filtered enrollments"
                          checked={
                            filtered.length > 0 &&
                            filtered.every((r) => selected.includes(r.id))
                          }
                          onChange={(e) =>
                            setSelected(
                              e.target.checked ? filtered.map((r) => r.id) : [],
                            )
                          }
                          className="h-4 w-4 shrink-0 accent-violet-600"
                        />
                      </th>
                      <th>Employee</th>
                      <th>Enrollment status</th>
                      <th>Invitation email</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.employee_name}`}
                            checked={selected.includes(row.id)}
                            onChange={(e) =>
                              setSelected((old) =>
                                e.target.checked
                                  ? [...old, row.id]
                                  : old.filter((id) => id !== row.id),
                              )
                            }
                            className="h-4 w-4 shrink-0 accent-violet-600"
                          />
                        </td>
                        <td>
                          <strong>{row.employee_name}</strong>
                          <small className="block text-xs text-slate-500 dark:text-slate-400">
                            {row.employee_code}
                          </small>
                        </td>
                        <td>
                          <Badge status={row.status} />
                        </td>
                        <td>
                          {row.invitation_status
                            ? readable(row.invitation_status)
                            : "Not queued"}
                        </td>
                        <td>
                          <button
                            onClick={() => setDetailId(row.id)}
                            className="btn-secondary"
                          >
                            Review / View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!filtered.length && (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No enrollments found.
                </p>
              )}
              <small className="block text-xs text-slate-500 dark:text-slate-400">
                Showing {filtered.length} of {rows.length} enrollments. Lists
                are limited to 1,000 records per policy.
              </small>
            </section>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Enrollment closes on {policy.enrollment_deadline}.
            </p>
          </>
        )}
      {policy && manage && tab === "Providers & policies" && (
        <div className="grid gap-4 md:grid-cols-2">
          {policies.map((p) => (
            <section className="card space-y-4 p-5 sm:p-6" key={p.id}>
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <p>
                {p.insurer} · {p.policy_number}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                TPA: {p.tpa || "Not provided"}
              </p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {p.benefits || "No benefit summary provided."}
              </p>
              <button
                onClick={() => setEditPolicy(p)}
                className="btn-secondary"
              >
                Edit policy
              </button>
            </section>
          ))}
          <section className="card space-y-4 p-5 sm:p-6">
            <h2 className="text-lg font-semibold">
              Add another insurer or policy
            </h2>
            <button className="btn-primary" onClick={() => setEditPolicy(null)}>
              Add policy
            </button>
          </section>
        </div>
      )}
      {policy && manage && tab === "Premium rules" && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">
            Premium rules & company contributions
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Annual premiums in INR. Saved submissions retain their original
            quote.
          </p>
          <RulesEditor
            key={`${policy.id}:${policy.revision}`}
            policy={policy}
            onSaved={reloadPolicies}
          />
        </section>
      )}
      {policy && !manage && (tab === "Overview" || tab === "My coverage") && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Your enrollment</h2>
          {rows.length ? (
            rows.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p>{r.employee_name}</p>
                  <Badge status={r.status} />
                </div>
                <button
                  className="btn-primary"
                  onClick={() => setDetailId(r.id)}
                >
                  View / complete enrollment
                </button>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              You have not been enrolled in this policy. Ask HR to add your
              employee record.
            </p>
          )}
        </section>
      )}
      {policy && !manage && tab === "Policy benefits" && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Policy benefits</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {policy.benefits || "Ask HR for the policy benefit schedule."}
          </p>
          <p>
            Coverage: {money(policy.rules.baseCoverage)}–
            {money(policy.rules.maxCoverage)}
          </p>
        </section>
      )}
      {policy && !manage && tab === "Claims support" && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Claims support</h2>
          <p>
            {policy.insurer} · {policy.tpa || "TPA not provided"}
          </p>
          <p>
            {policy.support_phone || "Contact HR"} · {policy.support_email}
          </p>
          {policy.claims_url?.startsWith("https://") && (
            <a
              href={policy.claims_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open insurer claims support ↗
            </a>
          )}
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Claims are handled by your insurer/TPA.
          </p>
        </section>
      )}
      {policy && !manage && tab === "Network hospitals" && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Network hospitals</h2>
          {policy.hospitals_url?.startsWith("https://") ? (
            <a
              href={policy.hospitals_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Find hospitals on the insurer's website ↗
            </a>
          ) : (
            <p>Ask HR or your insurer for the current hospital directory.</p>
          )}
        </section>
      )}
      {bulk && policy && (
        <BulkEnroll
          policy={policy}
          onClose={() => setBulk(false)}
          onSaved={async (ids) => {
            setSelected(ids);
            await reloadRows();
            setNotice(
              "Employees enrolled. Select Invite selected to notify them.",
            );
          }}
        />
      )}
      {editPolicy !== undefined && (
        <PolicyEditor
          policy={editPolicy}
          onClose={() => setEditPolicy(undefined)}
          onSaved={reloadPolicies}
        />
      )}
      {me > 0 && manage && rows.some((r) => r.employee_id === me) && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your own enrollment requires review by another HR/Admin.
        </p>
      )}
    </div>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (dialog && !dialog.open) dialog.showModal();
  }, [dialog]);
  return (
    <dialog
      ref={setDialog}
      className="m-auto max-h-[90vh] w-[94vw] max-w-4xl space-y-5 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      onCancel={onClose}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          className="btn-secondary"
        >
          ✕
        </button>
      </div>
      {children}
    </dialog>
  );
}
function BulkEnroll({
  policy,
  onClose,
  onSaved,
}: {
  policy: Policy;
  onClose: () => void;
  onSaved: (ids: number[]) => Promise<void>;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]),
    [search, setSearch] = useState(""),
    [ids, setIds] = useState<number[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      service
        .employees(search)
        .then((data) => {
          if (live) setEmployees(data);
        })
        .catch((e) => {
          if (live) setError(apiErrorMessage(e));
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [search]);
  async function save() {
    setBusy(true);
    try {
      await onSaved(await service.enroll(policy.id, ids));
      onClose();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Enroll employees" onClose={onClose}>
      <p>
        {policy.name} · Select company employees. Existing enrollments are
        retained.
      </p>
      <ErrorBox text={error} />
      <input
        aria-label="Search company employees"
        placeholder="Search name or employee ID"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input"
      />
      <div className="max-h-80 space-y-2 overflow-y-auto">
        {employees.map((e) => (
          <label key={e.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ids.includes(e.id)}
              onChange={(event) =>
                setIds((old) =>
                  event.target.checked
                    ? [...old, e.id]
                    : old.filter((id) => id !== e.id),
                )
              }
              className="h-4 w-4 shrink-0 accent-violet-600"
            />
            <span>
              {e.first_name} {e.last_name}
              <small className="block text-xs text-slate-500 dark:text-slate-400">
                {e.employee_code} · {e.official_email}
              </small>
            </span>
          </label>
        ))}
      </div>
      <small className="block text-xs text-slate-500 dark:text-slate-400">
        Search results show up to 500 employees. Select another batch for larger
        teams.
      </small>
      <button
        className="btn-primary"
        disabled={busy || !ids.length}
        onClick={() => void save()}
      >
        {busy ? "Enrolling…" : `Enroll ${ids.length} employees`}
      </button>
    </Modal>
  );
}
const policyInput = (p: Policy): PolicyInput => ({
  revision: p.revision,
  name: p.name,
  insurer: p.insurer,
  policyNumber: p.policy_number,
  tpa: p.tpa || "",
  supportEmail: p.support_email || "",
  supportPhone: p.support_phone || "",
  claimsUrl: p.claims_url || "",
  hospitalsUrl: p.hospitals_url || "",
  benefits: p.benefits || "",
  startDate: p.start_date,
  endDate: p.end_date,
  enrollmentDeadline: p.enrollment_deadline,
  active: !!p.active,
  rules: p.rules,
});
function RuleFields({
  value,
  onChange,
}: {
  value: Rules;
  onChange: (r: Rules) => void;
}) {
  const set = <K extends keyof Rules>(key: K, v: Rules[K]) =>
    onChange({ ...value, [key]: v });
  return (
    <div className="space-y-5">
      <h3 className="text-base font-semibold">Base health plan</h3>
      <div className="grid gap-4 md:grid-cols-2">
        {(
          [
            ["baseCoverage", "Base coverage (₹)"],
            ["maxCoverage", "Maximum coverage (₹)"],
            ["basePremium", "Annual base premium (₹)"],
            ["companyBase", "Fixed company base contribution (₹)"],
            ["upgradePerLakh", "Upgrade premium per extra ₹1 lakh"],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} label={label}>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={value[key]}
              onChange={(e) => set(key, Number(e.target.value))}
              className="input"
            />
          </Field>
        ))}
      </div>
      <h3 className="text-base font-semibold">Parent premiums</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Premium method">
          <select
            value={value.parentMethod}
            onChange={(e) =>
              set("parentMethod", e.target.value as Rules["parentMethod"])
            }
            className="select"
          >
            <option value="AGE_BANDS">Age bands</option>
            <option value="FIXED">Fixed premium per parent</option>
          </select>
        </Field>
        {value.parentMethod === "FIXED" && (
          <Field label="Annual premium per parent (₹)">
            <input
              type="number"
              min="0"
              step="0.01"
              value={value.parentFixed}
              onChange={(e) => set("parentFixed", Number(e.target.value))}
              className="input"
            />
          </Field>
        )}
      </div>
      {value.parentMethod === "AGE_BANDS" && (
        <div>
          {value.parentBands.map((band, index) => (
            <div className="flex flex-wrap items-center gap-3" key={index}>
              <Field label={`Band ${index + 1}: maximum age`}>
                <input
                  type="number"
                  min="0"
                  max="120"
                  required
                  value={band.maxAge}
                  onChange={(e) =>
                    set(
                      "parentBands",
                      value.parentBands.map((b, i) =>
                        i === index
                          ? { ...b, maxAge: Number(e.target.value) }
                          : b,
                      ),
                    )
                  }
                  className="input"
                />
              </Field>
              <Field label="Annual premium (₹)">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={band.premium}
                  onChange={(e) =>
                    set(
                      "parentBands",
                      value.parentBands.map((b, i) =>
                        i === index
                          ? { ...b, premium: Number(e.target.value) }
                          : b,
                      ),
                    )
                  }
                  className="input"
                />
              </Field>
              <button
                type="button"
                onClick={() =>
                  set(
                    "parentBands",
                    value.parentBands.filter((_, i) => i !== index),
                  )
                }
                className="btn-secondary"
              >
                Remove band
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={value.parentBands.length >= 20}
            onClick={() =>
              set("parentBands", [
                ...value.parentBands,
                { maxAge: 120, premium: 0 },
              ])
            }
            className="btn-secondary"
          >
            Add age band
          </button>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Use increasing ages; the final band must end at 120.
          </p>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Company parent contribution">
          <select
            value={value.parentContributionMethod}
            onChange={(e) =>
              set(
                "parentContributionMethod",
                e.target.value as Rules["parentContributionMethod"],
              )
            }
            className="select"
          >
            <option value="PERCENT">Percentage</option>
            <option value="FIXED">Fixed amount</option>
          </select>
        </Field>
        <Field
          label={
            value.parentContributionMethod === "PERCENT"
              ? "Company contribution (%)"
              : "Company contribution per parent (₹)"
          }
        >
          <input
            type="number"
            min="0"
            max={value.parentContributionMethod === "PERCENT" ? 100 : undefined}
            step="0.01"
            value={value.parentContribution}
            onChange={(e) => set("parentContribution", Number(e.target.value))}
            className="input"
          />
        </Field>
        <Field label="Company cap per parent (₹; 0 = no cap)">
          <input
            type="number"
            min="0"
            step="0.01"
            value={value.parentCap}
            onChange={(e) => set("parentCap", Number(e.target.value))}
            className="input"
          />
        </Field>
      </div>
      <h3 className="text-base font-semibold">
        Proration & document requirements
      </h3>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value.prorate}
          onChange={(e) => set("prorate", e.target.checked)}
          className="h-4 w-4 shrink-0 accent-violet-600"
        />
        Prorate premiums for remaining policy days
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Premium adjustment (₹)">
          <input
            type="number"
            step="0.01"
            value={value.adjustment}
            onChange={(e) => set("adjustment", Number(e.target.value))}
            className="input"
          />
        </Field>
        <Field label="Adjustment reason">
          <input
            required={value.adjustment !== 0}
            maxLength={250}
            value={value.adjustmentReason}
            onChange={(e) => set("adjustmentReason", e.target.value)}
            className="input"
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value.requireAadhaar}
          onChange={(e) => set("requireAadhaar", e.target.checked)}
          className="h-4 w-4 shrink-0 accent-violet-600"
        />
        Require Aadhaar document for each member
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value.requirePan}
          onChange={(e) => set("requirePan", e.target.checked)}
          className="h-4 w-4 shrink-0 accent-violet-600"
        />
        Require PAN document for each member
      </label>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Set requirements according to the actual insurer's document rules.
        Negative adjustments reduce premium; employee share never goes below
        zero. Self, spouse and children are covered by the base family premium
        in this model.
      </p>
    </div>
  );
}
function RulesEditor({
  policy,
  onSaved,
}: {
  policy: Policy;
  onSaved: () => Promise<void>;
}) {
  const [rules, setRules] = useState<Rules>(policy.rules),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await service.policy({ ...policyInput(policy), rules }, policy.id);
      await onSaved();
      setNotice("Premium rules saved.");
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={(e) => void save(e)}>
      <ErrorBox text={error} />
      <fieldset disabled={busy} className="space-y-4">
        <RuleFields value={rules} onChange={setRules} />
        <button className="btn-primary">
          {busy ? "Saving…" : "Save premium rules"}
        </button>
      </fieldset>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}
function PolicyEditor({
  policy,
  onClose,
  onSaved,
}: {
  policy: Policy | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState<PolicyInput>(
      policy
        ? policyInput(policy)
        : {
            name: "",
            insurer: "",
            policyNumber: "",
            tpa: "",
            supportEmail: "",
            supportPhone: "",
            claimsUrl: "",
            hospitalsUrl: "",
            benefits: "",
            startDate: today(),
            endDate: "",
            enrollmentDeadline: "",
            active: true,
            rules: defaults,
          },
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const set = <K extends keyof PolicyInput>(key: K, value: PolicyInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await service.policy(form, policy?.id);
      await onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={policy ? "Edit policy" : "Add insurance policy"}
      onClose={onClose}
    >
      <form onSubmit={(e) => void save(e)}>
        <ErrorBox text={error} />
        <fieldset disabled={busy} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                ["name", "Policy name"],
                ["insurer", "Insurance company"],
                ["policyNumber", "Group policy number"],
                ["tpa", "TPA"],
                ["supportEmail", "Support email"],
                ["supportPhone", "Support phone"],
                ["claimsUrl", "Claims support HTTPS link"],
                ["hospitalsUrl", "Network hospital HTTPS link"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  required={["name", "insurer", "policyNumber"].includes(key)}
                  maxLength={key.includes("Url") ? 500 : 150}
                  disabled={!!policy && key === "policyNumber"}
                  type={
                    key.includes("Url")
                      ? "url"
                      : key === "supportEmail"
                        ? "email"
                        : "text"
                  }
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                  className="input"
                />
              </Field>
            ))}
            {(
              [
                ["startDate", "Policy start"],
                ["endDate", "Policy end"],
                ["enrollmentDeadline", "Enrollment deadline"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  type="date"
                  required
                  disabled={!!policy && key !== "enrollmentDeadline"}
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                  className="input"
                />
              </Field>
            ))}
          </div>
          <Field label="Benefit summary (as confirmed by insurer)">
            <p className="text-xs text-slate-500">
              Record covered members, exclusions, waiting periods, room limits,
              co-pay, maternity and claim procedure. Do not promise benefits
              outside the insurer contract.
            </p>
            <textarea
              rows={7}
              maxLength={12000}
              placeholder="Coverage, exclusions, waiting periods, network and claim instructions…"
              value={form.benefits}
              onChange={(e) => set("benefits", e.target.value)}
              className="input min-h-24 resize-y"
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => set("active", e.target.checked)}
              className="h-4 w-4 shrink-0 accent-violet-600"
            />
            Active policy
          </label>
          {!policy && (
            <RuleFields
              value={form.rules}
              onChange={(rules) => set("rules", rules)}
            />
          )}
          <button className="btn-primary">
            {busy ? "Saving…" : "Save policy"}
          </button>
        </fieldset>
      </form>
    </Modal>
  );
}
function Premium({ quote }: { quote?: Quote }) {
  return (
    <section className="card space-y-4 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Your premium breakdown</h2>
      {quote ? (
        <>
          <table className="table min-w-full">
            <thead>
              <tr>
                <th>Annual premium</th>
                <th>Total</th>
                <th>Company</th>
              </tr>
            </thead>
            <tbody>
              {quote.lines.map((line, i) => (
                <tr key={i}>
                  <td>{line.label}</td>
                  <td>{money(line.total)}</td>
                  <td>{money(line.company)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="space-y-2 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
            <p>
              Total premium <strong>{money(quote.total)}</strong>
            </p>
            <p>
              Company pays <strong>{money(quote.company)}</strong>
            </p>
            <p>
              You pay <strong>{money(quote.employee)} / policy period</strong>
            </p>
          </div>
          <small className="block text-xs text-slate-500 dark:text-slate-400">
            Effective date: {quote.effectiveDate}. Insurer confirmation is
            required.
          </small>
        </>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Complete valid member and coverage details to calculate.
        </p>
      )}
    </section>
  );
}
function EnrollmentEditor({
  id,
  manage,
  onBack,
}: {
  id: number;
  manage: boolean;
  onBack: () => void;
}) {
  const [data, setData] = useState<EnrollmentDetail | null>(null),
    [draft, setDraft] = useState<Draft | null>(null),
    [dirty, setDirty] = useState(false),
    [quote, setQuote] = useState<Quote | undefined>(),
    [quoteError, setQuoteError] = useState("");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [note, setNote] = useState(""),
    [reference, setReference] = useState(""),
    [memberNumber, setMemberNumber] = useState("");
  function accept(record: EnrollmentDetail) {
    const draftStatus = ["DRAFT", "CHANGES_REQUESTED"].includes(record.status);
    const fullName =
      `${record.employee.first_name || ""} ${record.employee.last_name || ""}`.trim();
    const rows: Member[] = record.members.map((m) => ({
      id: m.id ?? undefined,
      relationship: m.relationship,
      name: m.relationship === "SELF" && draftStatus ? fullName : m.name,
      dateOfBirth: isoDate(
        m.relationship === "SELF" && draftStatus
          ? record.employee.date_of_birth
          : m.date_of_birth,
      ),
      gender: (m.relationship === "SELF" && draftStatus
        ? record.employee.gender || "OTHER"
        : m.gender
      ).toUpperCase(),
      documents: m.documents || [],
    }));
    setData(record);
    setDraft({
      revision: record.revision,
      policyRevision: record.policy.revision,
      expectedEmployeeShare: record.quote?.employee ?? null,
      coverage: Number(record.coverage),
      paymentMethod: record.payment_method,
      installments: record.installments,
      firstMonth: isoDate(record.first_month) || null,
      consent: !!record.consent,
      members: rows,
    });
    setQuote(record.quote);
    setQuoteError("");
    setDirty(false);
  }
  useEffect(() => {
    let live = true;
    service
      .detail(id)
      .then((r) => {
        if (live) accept(r);
      })
      .catch((e) => {
        if (live) setError(apiErrorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [id]);
  const editable =
    !!data && ["DRAFT", "CHANGES_REQUESTED"].includes(data.status);
  useEffect(() => {
    if (!draft || !editable || !dirty) return;
    let live = true;
    const timer = setTimeout(() => {
      service
        .quote(id, draft)
        .then((value) => {
          if (live) {
            setQuote(value);
            setQuoteError("");
          }
        })
        .catch((e) => {
          if (live) {
            setQuote(undefined);
            setQuoteError(apiErrorMessage(e));
          }
        });
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [draft, editable, dirty, id]);
  const change = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            [key]: value,
            ...(key !== "consent" ? { consent: false } : {}),
          }
        : current,
    );
    setDirty(true);
  };
  function member(index: number, key: keyof Member, value: string) {
    if (!draft) return;
    change(
      "members",
      draft.members.map((m, i) => (i === index ? { ...m, [key]: value } : m)),
    );
  }
  async function save(submit: boolean) {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      accept(
        await service.save(
          id,
          { ...draft, expectedEmployeeShare: quote?.employee ?? null },
          submit,
        ),
      );
      setNotice(
        submit
          ? "Submitted to HR. This is not insurer confirmation."
          : "Draft saved. You can now attach documents.",
      );
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function review(action: string) {
    if (!data) return;
    setBusy(true);
    setError("");
    try {
      accept(
        await service.review(
          id,
          data.revision,
          action,
          note,
          reference,
          memberNumber,
        ),
      );
      setNotice("Enrollment status updated.");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (!data || !draft)
    return (
      <div className="page-shell space-y-6 text-slate-900 dark:text-slate-100">
        <button onClick={onBack} className="btn-secondary">
          Back
        </button>
        <ErrorBox text={error} />
        <p>Loading enrollment…</p>
      </div>
    );
  return (
    <div className="page-shell space-y-6 text-slate-900 dark:text-slate-100">
      <button
        onClick={() => {
          if (!dirty || window.confirm("Discard unsaved enrollment changes?"))
            onBack();
        }}
        className="btn-secondary"
      >
        <ArrowLeft size={16} />
        Back to insurance
      </button>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {data.employee.first_name} {data.employee.last_name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data.employee.employee_code} · {data.policy.name}
          </p>
        </div>
        <Badge status={data.status} />
      </header>
      <ErrorBox text={error} />
      {notice && (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
          role="status"
        >
          {notice}
        </p>
      )}
      {data.review_note && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          HR note: {data.review_note}
        </p>
      )}
      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Covered family members</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Self details and existing documents are fetched from the employee
          profile. Add spouse, parents and children separately. Save the draft
          before attaching missing documents.
        </p>
        <fieldset disabled={busy || !editable} className="space-y-4">
          {draft.members.map((m, index) => (
            <div
              className="space-y-4 border-b border-slate-200 pb-5 dark:border-slate-700"
              key={m.id ?? `new-${index}`}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Relationship">
                  <select
                    value={m.relationship}
                    disabled={m.relationship === "SELF"}
                    onChange={(e) =>
                      member(index, "relationship", e.target.value)
                    }
                    className="select"
                  >
                    {(m.relationship === "SELF"
                      ? ["SELF"]
                      : ["SPOUSE", "FATHER", "MOTHER", "SON", "DAUGHTER"]
                    ).map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Full name">
                  <input
                    required
                    maxLength={150}
                    value={m.name}
                    readOnly={m.relationship === "SELF"}
                    onChange={(e) => member(index, "name", e.target.value)}
                    className="input"
                  />
                </Field>
                <Field label="Date of birth">
                  <input
                    type="date"
                    required
                    max={today()}
                    value={isoDate(m.dateOfBirth)}
                    readOnly={m.relationship === "SELF"}
                    onChange={(e) =>
                      member(index, "dateOfBirth", e.target.value)
                    }
                    className="input"
                  />
                </Field>
                <Field label="Gender">
                  <select
                    value={m.gender}
                    disabled={m.relationship === "SELF"}
                    onChange={(e) => member(index, "gender", e.target.value)}
                    className="select"
                  >
                    {["MALE", "FEMALE", "OTHER"].map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </Field>
              </div>
              {m.relationship !== "SELF" && (
                <button
                  type="button"
                  onClick={() =>
                    change(
                      "members",
                      draft.members.filter((_, i) => i !== index),
                    )
                  }
                  className="btn-secondary"
                >
                  Remove member
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            disabled={draft.members.length >= 20}
            onClick={() =>
              change("members", [
                ...draft.members,
                {
                  relationship: draft.members.some(
                    (m) => m.relationship === "SELF",
                  )
                    ? "SPOUSE"
                    : "SELF",
                  name: "",
                  dateOfBirth: "",
                  gender: "OTHER",
                },
              ])
            }
            className="btn-secondary"
          >
            <Plus size={16} />
            Add member
          </button>
        </fieldset>
        {draft.members
          .filter((m) => m.id)
          .map((m) => (
            <Documents
              key={m.id}
              enrollment={id}
              member={m}
              editable={editable && !busy && !dirty}
              profile={data.profileDocuments || []}
              useProfile={editable}
              onChanged={async () => accept(await service.detail(id))}
            />
          ))}
        {dirty && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Save your draft to upload or reuse documents.
          </p>
        )}
      </section>
      {editable && !data.employee.date_of_birth && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Date of birth is missing in the employee profile. Ask HR to update the
          employee profile, then reopen this enrollment. Do not enter a
          different date in Insurance.
        </p>
      )}
      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">
          Existing employee profile documents
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          These documents belong to the employee. Available Aadhaar and PAN are
          reused automatically when saving the draft. Other documents are
          available here for reference; they are not assigned to dependents.
        </p>
        <ProfileDocuments
          enrollment={id}
          documents={data.profileDocuments || []}
        />
      </section>
      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Customize your coverage</h2>
        <fieldset disabled={busy || !editable} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Requested coverage (₹)">
              <input
                type="number"
                min={data.policy.rules.baseCoverage}
                max={data.policy.rules.maxCoverage}
                step="0.01"
                value={draft.coverage}
                onChange={(e) => change("coverage", Number(e.target.value))}
                className="input"
              />
            </Field>
            <Field label="Payment preference">
              <select
                value={draft.paymentMethod}
                onChange={(e) => change("paymentMethod", e.target.value)}
                className="select"
              >
                <option value="SALARY">Salary installments</option>
                <option value="DIRECT">Direct payment to insurer</option>
              </select>
            </Field>
            {draft.paymentMethod === "SALARY" && (
              <>
                <Field label="First deduction month">
                  <input
                    type="month"
                    value={draft.firstMonth?.slice(0, 7) || ""}
                    onChange={(e) =>
                      change(
                        "firstMonth",
                        e.target.value ? `${e.target.value}-01` : null,
                      )
                    }
                    className="input"
                  />
                </Field>
                <Field label="Installments">
                  <select
                    value={draft.installments}
                    onChange={(e) =>
                      change("installments", Number(e.target.value))
                    }
                    className="select"
                  >
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1} month(s)
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
          </div>
        </fieldset>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Base {money(data.policy.rules.baseCoverage)} · Maximum{" "}
          {money(data.policy.rules.maxCoverage)} · Extra premium{" "}
          {money(data.policy.rules.upgradePerLakh)} per additional ₹1 lakh,
          calculated proportionally.
        </p>
      </section>
      <ErrorBox text={quoteError} />
      <Premium quote={quote} />
      {quote && draft.paymentMethod === "SALARY" && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h3 className="text-base font-semibold">Expected installments</h3>
          <p>{quote.installments.map(money).join(" + ")}</p>
          <small className="block text-xs text-slate-500 dark:text-slate-400">
            Exact rounding is included in the final installment. Deductions
            begin only after insurer confirmation and payroll calculation.
          </small>
        </section>
      )}
      {editable && (
        <section className="card space-y-4 p-5 sm:p-6">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.consent}
              disabled={busy}
              onChange={(e) => change("consent", e.target.checked)}
              className="h-4 w-4 shrink-0 accent-violet-600"
            />
            I confirm these member details and consent to the displayed employee
            premium and selected payment method.
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={busy}
              onClick={() => void save(false)}
              className="btn-secondary"
            >
              Save draft
            </button>
            <button
              className="btn-primary"
              disabled={
                busy ||
                !draft.consent ||
                !quote ||
                !!quoteError ||
                !data.employee.date_of_birth
              }
              onClick={() => void save(true)}
            >
              Submit to HR
            </button>
          </div>
        </section>
      )}
      {manage && ["SUBMITTED", "HR_APPROVED"].includes(data.status) && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">HR review</h2>
          <Field label="Review note">
            <textarea
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input min-h-24 resize-y"
            />
          </Field>
          {data.status === "HR_APPROVED" && (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Insurer confirmation reference">
                <input
                  maxLength={150}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="input"
                />
              </Field>
              <Field label="Member / certificate number">
                <input
                  maxLength={150}
                  value={memberNumber}
                  onChange={(e) => setMemberNumber(e.target.value)}
                  className="input"
                />
              </Field>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={busy || !note.trim()}
              onClick={() => void review("CHANGES_REQUESTED")}
              className="btn-secondary"
            >
              Request corrections
            </button>
            {data.status === "SUBMITTED" ? (
              <button
                className="btn-primary"
                disabled={busy}
                onClick={() => void review("HR_APPROVED")}
              >
                Approve for insurer
              </button>
            ) : (
              <button
                className="btn-primary"
                disabled={busy || !reference.trim() || !memberNumber.trim()}
                onClick={() => void review("CONFIRMED")}
              >
                Record insurer confirmation
              </button>
            )}
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Record confirmation only after receiving it from your insurer. HR
            approval alone does not activate coverage.
          </p>
        </section>
      )}
      {data.insurer_reference && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Insurer confirmation</h2>
          <p>Reference: {data.insurer_reference}</p>
          <p>Member / certificate: {data.member_number}</p>
        </section>
      )}
      {data.schedule.length > 0 && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Salary deduction schedule</h2>
          <table className="table min-w-full">
            <thead>
              <tr>
                <th>Month</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.schedule.map((s) => (
                <tr key={s.pay_month}>
                  <td>{s.pay_month.slice(0, 7)}</td>
                  <td>{money(s.amount)}</td>
                  <td>{readable(s.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {data.status === "CONFIRMED" && (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">
            Family member change requests
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            HR coordinates endorsements with the insurer. A request does not
            change existing coverage or deductions.
          </p>
          <Field label="Request or resolution note">
            <textarea
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input min-h-24 resize-y"
            />
          </Field>
          <button
            disabled={
              busy ||
              !note.trim() ||
              data.changeRequests.some((r) => r.status === "OPEN")
            }
            onClick={() => {
              setBusy(true);
              service
                .requestChange(id, note)
                .then(() => service.detail(id))
                .then(accept)
                .catch((e) => setError(apiErrorMessage(e)))
                .finally(() => setBusy(false));
            }}
            className="btn-secondary"
          >
            Request a family member change
          </button>
          {data.changeRequests.map((r) => (
            <div
              key={r.id}
              className="space-y-1 border-b border-slate-200 py-3 dark:border-slate-700"
            >
              <Badge status={r.status} />
              <p>{r.note}</p>
              <small className="block text-xs text-slate-500 dark:text-slate-400">
                {r.created_at}
              </small>
              {manage && r.status === "OPEN" && (
                <button
                  disabled={busy || !note.trim()}
                  onClick={() => {
                    setBusy(true);
                    service
                      .closeChange(id, r.id, note)
                      .then(() => service.detail(id))
                      .then(accept)
                      .catch((e) => setError(apiErrorMessage(e)))
                      .finally(() => setBusy(false));
                  }}
                  className="btn-secondary"
                >
                  Record resolution and close request
                </button>
              )}
            </div>
          ))}
        </section>
      )}
      <section className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Enrollment history</h2>
        {data.history.map((h) => (
          <div
            className="space-y-1 border-b border-slate-200 py-3 dark:border-slate-700"
            key={h.id}
          >
            <strong>{readable(h.action)}</strong>
            <small className="block text-xs text-slate-500 dark:text-slate-400">
              {h.actor} · {h.created_at}
            </small>
            {h.note && <p>{h.note}</p>}
          </div>
        ))}
        {!data.history.length && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No activity recorded yet.
          </p>
        )}
      </section>
    </div>
  );
}
function saveDocument(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function ProfileDocuments({
  enrollment,
  documents,
}: {
  enrollment: number;
  documents: ProfileDocument[];
}) {
  const [error, setError] = useState("");
  async function download(doc: ProfileDocument) {
    setError("");
    try {
      saveDocument(
        await service.profileDocument(enrollment, doc.id),
        doc.file_name,
      );
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  }
  return (
    <>
      <ErrorBox text={error} />
      {documents.length ? (
        documents.map((doc) => (
          <div
            key={doc.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
          >
            <div>
              <p className="text-sm font-medium">
                {doc.document_type || doc.code}
              </p>
              <small className="text-xs text-slate-500 dark:text-slate-400">
                {doc.document_name || doc.file_name}
                {doc.expiry_date ? ` · Expires ${doc.expiry_date}` : ""}
              </small>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void download(doc)}
            >
              Download
            </button>
          </div>
        ))
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No active, unexpired documents are available in the employee profile.
        </p>
      )}
    </>
  );
}
function Documents({
  enrollment,
  member,
  editable,
  onChanged,
  profile,
  useProfile,
}: {
  enrollment: number;
  member: Member;
  editable: boolean;
  onChanged: () => Promise<void>;
  profile: ProfileDocument[];
  useProfile: boolean;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function upload(kind: string, file: File) {
    setBusy(true);
    setError("");
    try {
      if (!member.id)
        throw new Error("Save the member before uploading documents.");
      if (!file.size || file.size > 5_000_000)
        throw new Error("Choose a non-empty file up to 5 MB.");
      if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type))
        throw new Error("Choose PDF, PNG or JPEG.");
      await service.upload(enrollment, member.id, kind, file);
      await onChanged();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function download(kind: string, source?: ProfileDocument) {
    setError("");
    try {
      const blob = source
        ? await service.profileDocument(enrollment, source.id)
        : await service.download(enrollment, member.id!, kind);
      saveDocument(
        blob,
        source?.file_name ||
          member.documents?.find((d) => d.kind === kind)?.file_name ||
          `${kind}-document`,
      );
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  }
  return (
    <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <FileCheck size={16} />
        {member.name}: documents
      </h3>
      <ErrorBox text={error} />
      {(member.relationship === "SELF"
        ? ["AADHAAR", "PAN", "SUPPORT"]
        : ["AADHAAR", "PAN", "RELATION", "SUPPORT"]
      ).map((kind) => {
        const source =
          member.relationship === "SELF" && useProfile
            ? profile.find((d) => d.code === kind)
            : undefined;
        const attached = member.documents?.find((d) => d.kind === kind);
        return (
          <div key={kind} className="flex flex-wrap items-center gap-3">
            <span className="text-sm">
              {
                (
                  {
                    AADHAAR: "Aadhaar",
                    PAN: "PAN",
                    RELATION: "Relationship proof (optional)",
                    SUPPORT: "Supporting document (optional)",
                  } as Record<string, string>
                )[kind]
              }
              :{" "}
              {source
                ? "Fetched from employee profile"
                : attached
                  ? attached.employee_document_id
                    ? "Employee profile document on file"
                    : "On file"
                  : "Not attached"}
            </span>
            {(source || attached) && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void download(kind, source)}
              >
                Download
              </button>
            )}
            {editable && !source && (
              <label className="btn-secondary relative overflow-hidden">
                {attached ? "Replace" : "Upload missing document"}
                <input
                  aria-label={`${kind} for ${member.name}`}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  disabled={busy}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void upload(kind, file);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        );
      })}
      <small className="block text-xs text-slate-500 dark:text-slate-400">
        {member.relationship === "SELF"
          ? "Existing Aadhaar/PAN are linked automatically on draft save. Update employee profile documents to change their source. Upload only when a required document is missing."
          : "Dependent documents must belong to the dependent. Employee documents are not reused for family members."}{" "}
        PDF, PNG or JPEG up to 5 MB.
      </small>
    </div>
  );
}
