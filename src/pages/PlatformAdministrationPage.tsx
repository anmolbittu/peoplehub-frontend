import { ActionDialog } from "../components/ActionDialog";
import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { apiErrorMessage } from "../services/api";
import {
  saasService,
  type Company,
  type CompanyAdmin,
  type AdminPasswordMode,
  type IssuedAdminCredentials,
} from "../services/saasService";

const field =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100";
const action =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50";

const emptyPassword = {
  passwordMode: "TEMPORARY" as AdminPasswordMode,
  customPassword: "",
  requirePasswordChange: true,
};

type Props = {
  companies: Company[];
  selectedCompanyId?: number | null;
  onUpdated?: () => void | Promise<void>;
};

export default function PlatformAdministrationPage({
  companies,
  selectedCompanyId,
  onUpdated,
}: Props) {
  const companyId = selectedCompanyId ?? null;
  const [admins, setAdmins] = useState<CompanyAdmin[]>([]);
  const [loading, setLoading] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<CompanyAdmin | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [creationPassword, setCreationPassword] = useState({
    ...emptyPassword,
  });
  const [resetFor, setResetFor] = useState<CompanyAdmin | null>(null);
  const [editFor, setEditFor] = useState<CompanyAdmin | null>(null);
  const [editFirst, setEditFirst] = useState("");
  const [editLast, setEditLast] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const adminFormRef = useRef<HTMLFormElement>(null);
  const issuedRef = useRef<HTMLDivElement>(null);
  const [passwordError, setPasswordError] = useState("");
  const [resetPassword, setResetPassword] = useState({ ...emptyPassword });
  const [issued, setIssued] = useState<IssuedAdminCredentials | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [showInputPassword, setShowInputPassword] = useState(false);

  const activeAdminCount = admins.filter(
    (admin) => admin.status === "ACTIVE" && !admin.protectedAccount,
  ).length;
  const company = companies.find((c) => c.id === companyId);
  useEffect(() => {
    let active = true;
    setAdmins([]);
    setRemoveTarget(null);
    setError("");
    setIssued(null);
    setResetFor(null);
    setEditFor(null);
    setShowNewForm(false);
    setCreationPassword({ ...emptyPassword });
    setResetPassword({ ...emptyPassword });
    if (companyId === null) return;
    setLoading(true);
    saasService
      .companyAdmins(companyId)
      .then((data) => {
        if (active) setAdmins(data);
      })
      .catch((e) => {
        if (active) setError(apiErrorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    if (editFor || resetFor) adminFormRef.current?.focus();
  }, [editFor, resetFor]);

  useEffect(() => {
    if (issued) issuedRef.current?.focus();
  }, [issued]);

  const reload = async () => {
    if (companyId === null) return;
    setLoading(true);
    try {
      setAdmins(await saasService.companyAdmins(companyId));
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const changeMode = (mode: AdminPasswordMode, forReset: boolean) => {
    const next = {
      passwordMode: mode,
      customPassword: "",
      requirePasswordChange: mode === "TEMPORARY",
    };
    if (forReset) setResetPassword(next);
    else setCreationPassword(next);
  };

  const passwordControls = (
    current: typeof emptyPassword,
    forReset: boolean,
  ) => (
    <div className="space-y-3">
      <label className="block text-xs font-bold text-slate-600">
        Password type
      </label>
      <select
        className={field}
        value={current.passwordMode}
        onChange={(e) =>
          changeMode(e.target.value as AdminPasswordMode, forReset)
        }
      >
        <option value="TEMPORARY">
          Generate temporary password — change on next login
        </option>
        <option value="CUSTOM">Set custom password</option>
      </select>
      {current.passwordMode === "CUSTOM" && (
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600">
            Custom password
          </label>
          <div className="flex gap-2">
            <input
              className={field}
              type={showInputPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={current.customPassword}
              onChange={(e) => {
                const next = { ...current, customPassword: e.target.value };
                if (forReset) setResetPassword(next);
                else setCreationPassword(next);
              }}
              placeholder="12+ characters with upper/lowercase, number, symbol"
            />
            <button
              type="button"
              className={action}
              title="Show or hide password"
              onClick={() => setShowInputPassword((v) => !v)}
            >
              {showInputPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Use at least 12 characters with uppercase, lowercase, a number and a
            symbol. No spaces. Maximum 72 UTF-8 bytes.
          </p>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={
            current.passwordMode === "TEMPORARY" ||
            current.requirePasswordChange
          }
          disabled={current.passwordMode === "TEMPORARY"}
          onChange={(e) => {
            const next = {
              ...current,
              requirePasswordChange: e.target.checked,
            };
            if (forReset) setResetPassword(next);
            else setCreationPassword(next);
          }}
        />
        Require Admin to change password on next login
      </label>
    </div>
  );

  const addAdmin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (companyId === null || !company || company.status !== "ACTIVE") return;
    if (
      creationPassword.passwordMode === "CUSTOM" &&
      !creationPassword.customPassword
    )
      return;
    setSaving(true);
    setError("");
    setNotice("");
    setIssued(null);
    try {
      const result = await saasService.addCompanyAdmin(companyId, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        ...creationPassword,
      });
      setIssued(result);
      setRevealed(false);
      setNotice(
        "Company Admin created. Account notification is queued; share the password separately and securely.",
      );
      setFirstName("");
      setLastName("");
      setEmail("");
      setCreationPassword({ ...emptyPassword });
      setShowNewForm(false);
      await reload();
      await onUpdated?.();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const issuePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (companyId === null || !resetFor) return;
    setSaving(true);
    setError("");
    setPasswordError("");
    setNotice("");
    setIssued(null);
    try {
      const result = await saasService.issueCompanyAdminPassword(
        companyId,
        resetFor.userId,
        resetPassword,
      );
      setIssued(result);
      setRevealed(false);
      setNotice(
        "New password issued. Previous refresh sessions were revoked. Notification is queued without the password.",
      );
      setResetFor(null);
      setResetPassword({ ...emptyPassword });
      await reload();
    } catch (cause) {
      setPasswordError(apiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const editAdmin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editFor || companyId === null) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await saasService.updateCompanyAdmin(companyId, editFor.userId, {
        firstName: editFirst.trim(),
        lastName: editLast.trim(),
        email: editEmail.trim(),
      });
      setEditFor(null);
      setNotice(
        "Administrator details updated. A changed login email requires signing in again.",
      );
      await reload();
      await onUpdated?.();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const removeAdmin = async (admin: CompanyAdmin) => {
    if (companyId === null || saving || activeAdminCount <= 1) return;
    setSaving(true);
    setError("");
    setNotice("");
    setIssued(null);
    try {
      await saasService.removeCompanyAdmin(companyId, admin.userId);
      setNotice(
        `Admin access removed for ${admin.name}. Their HRMS history was preserved.`,
      );
      setEditFor(null);
      setResetFor(null);
      await reload();
      await onUpdated?.();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setSaving(false);
      setRemoveTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              Company Administrators
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage admins for this company only.
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm font-semibold text-violet-700">
          {company?.companyName ?? "Company unavailable"}
        </p>
      </div>

      {removeTarget && (
        <ActionDialog
          open
          title={`Remove Admin access for ${removeTarget.name}?`}
          description={`${removeTarget.email} will lose Admin access to ${company?.companyName}. Employee and payroll history is preserved.`}
          confirmLabel="Remove Admin access"
          tone="danger"
          busy={saving}
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => void removeAdmin(removeTarget)}
        />
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </div>
      )}

      {issued && (
        <div
          ref={issuedRef}
          tabIndex={-1}
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-center gap-2 font-bold">
            <KeyRound size={17} /> Credentials issued — display once
          </div>
          <p className="mt-2">
            Login email: <b>{issued.loginEmail}</b>
          </p>
          {issued.oneTimePassword ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="break-all rounded-lg bg-white px-3 py-2 font-bold">
                {revealed ? issued.oneTimePassword : "••••••••••••••••"}
              </code>
              <button
                type="button"
                className={action}
                onClick={() => setRevealed((v) => !v)}
                aria-label={revealed ? "Hide password" : "Show password"}
              >
                {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button
                type="button"
                className={action}
                onClick={() =>
                  void navigator.clipboard.writeText(
                    issued.oneTimePassword || "",
                  )
                }
              >
                {" "}
                <Copy size={16} /> Copy
              </button>
            </div>
          ) : (
            <p className="mt-2">
              Custom password was saved as a hash and cannot be retrieved. Share
              the password securely.
            </p>
          )}
          <p className="mt-2 text-xs">
            {issued.mustChangePassword
              ? "Password change required at next login."
              : "Admin may keep this password or change it later."}{" "}
            No password is sent by email.
          </p>
          <button
            type="button"
            className={action + " mt-3"}
            onClick={() => {
              setIssued(null);
              setRevealed(false);
            }}
          >
            <X size={16} /> Dismiss
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">
              Company Admins ({admins.length})
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Add, edit, remove access or issue a password for a specific Admin.
              Existing passwords are never displayed.
            </p>
          </div>
          <button
            type="button"
            className={primary}
            disabled={!company || company.status !== "ACTIVE"}
            onClick={() => {
              setShowNewForm((v) => !v);
              setResetFor(null);
              setEditFor(null);
              setIssued(null);
            }}
          >
            <Plus size={17} /> Add Admin
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="p-3">Admin</th>
                <th className="p-3">Employee ID</th>
                <th className="p-3">Status</th>
                <th className="p-3">Password status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {admins.map((admin) => (
                <tr key={admin.userId}>
                  <td className="p-3">
                    <div className="font-semibold">{admin.name}</div>
                    <div className="text-xs text-slate-500">{admin.email}</div>
                  </td>
                  <td className="p-3 text-slate-600">
                    {admin.employeeCode || "Not linked"}
                  </td>
                  <td className="p-3">
                    {admin.protectedAccount
                      ? "Platform account (protected)"
                      : admin.status}
                  </td>
                  <td className="p-3 text-slate-500">
                    {admin.mustChangePassword
                      ? "Must change on login"
                      : "Active password"}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        className={action}
                        disabled={
                          company?.status !== "ACTIVE" ||
                          admin.status !== "ACTIVE" ||
                          admin.protectedAccount ||
                          saving
                        }
                        onClick={() => {
                          const names = admin.name.trim().split(/\s+/);
                          setEditFor(admin);
                          setEditFirst(names[0] ?? "");
                          setEditLast(names.slice(1).join(" ") || "Admin");
                          setEditEmail(admin.email);
                          setResetFor(null);
                          setShowNewForm(false);
                          setIssued(null);
                        }}
                      >
                        <Pencil size={15} /> Edit
                      </button>
                      <button
                        type="button"
                        className={action}
                        disabled={
                          company?.status !== "ACTIVE" ||
                          admin.status !== "ACTIVE" ||
                          admin.protectedAccount ||
                          saving
                        }
                        onClick={() => {
                          setPasswordError("");
                          setShowInputPassword(false);
                          setResetFor(admin);
                          setResetPassword({ ...emptyPassword });
                          setIssued(null);
                          setShowNewForm(false);
                          setEditFor(null);
                        }}
                      >
                        <KeyRound size={16} /> Set password
                      </button>
                      <button
                        type="button"
                        className={action + " border-rose-200 text-rose-700"}
                        disabled={
                          company?.status !== "ACTIVE" ||
                          admin.status !== "ACTIVE" ||
                          admin.protectedAccount ||
                          saving ||
                          activeAdminCount <= 1
                        }
                        onClick={() => setRemoveTarget(admin)}
                      >
                        <Trash2 size={15} /> Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && activeAdminCount === 1 && (
            <p className="p-4 text-sm text-slate-500">
              Add another active Company Admin before removing the last one.
            </p>
          )}
          {!loading && admins.length === 0 && (
            <p className="p-4 text-sm text-slate-500">
              No Admin memberships were found for this company. You may add the
              first Admin.
            </p>
          )}
          {loading && (
            <p className="p-4 text-sm text-slate-500">Loading admins…</p>
          )}
        </div>
      </div>

      {showNewForm && (
        <form
          onSubmit={(e) => void addAdmin(e)}
          className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm"
        >
          <h3 className="mb-4 text-lg font-bold">Add another Company Admin</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">First name</label>
              <input
                className={field}
                required
                maxLength={100}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Last name</label>
              <input
                className={field}
                required
                maxLength={100}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold">
                Login email
              </label>
              <input
                className={field}
                required
                type="email"
                maxLength={150}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-4">
            {passwordControls(creationPassword, false)}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Use a new login email. Existing employees must be promoted through
            the HRMS role-management process rather than creating a duplicate
            account.
          </p>
          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={saving} className={primary}>
              <ShieldCheck size={16} /> Create Admin
            </button>
            <button
              type="button"
              className={action}
              onClick={() => setShowNewForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {editFor && (
        <form
          ref={adminFormRef}
          tabIndex={-1}
          onSubmit={(e) => void editAdmin(e)}
          className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm"
        >
          <h3 className="mb-4 text-lg font-bold">Edit Company Admin</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold">
              First name
              <input
                className={field + " mt-1"}
                required
                maxLength={100}
                value={editFirst}
                onChange={(e) => setEditFirst(e.target.value)}
              />
            </label>
            <label className="text-xs font-bold">
              Last name
              <input
                className={field + " mt-1"}
                required
                maxLength={100}
                value={editLast}
                onChange={(e) => setEditLast(e.target.value)}
              />
            </label>
            <label className="text-xs font-bold sm:col-span-2">
              Login email
              <input
                className={field + " mt-1"}
                required
                type="email"
                maxLength={150}
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </label>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Changing the login email revokes existing sessions for this Admin.
          </p>
          <div className="mt-4 flex gap-2">
            <button disabled={saving} className={primary} type="submit">
              <Pencil size={16} /> Save Admin
            </button>
            <button
              type="button"
              className={action}
              onClick={() => setEditFor(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {resetFor && (
        <form
          ref={adminFormRef}
          tabIndex={-1}
          onSubmit={(e) => void issuePassword(e)}
          className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm"
        >
          <h3 className="mb-1 text-lg font-bold">Issue new password</h3>
          <p className="mb-4 text-sm text-slate-600">
            {resetFor.name} · {resetFor.email}
          </p>
          {passwordControls(resetPassword, true)}
          {passwordError && (
            <p role="alert" className="mt-3 text-sm text-rose-700">
              {passwordError}
            </p>
          )}
          <p className="mt-3 text-xs text-amber-700">
            This invalidates the old password and active refresh sessions.
            Short-lived access tokens can remain valid until expiration.
          </p>
          <div className="mt-4 flex gap-2">
            <button disabled={saving} className={primary} type="submit">
              <KeyRound size={16} /> {saving ? "Saving…" : "Replace password"}
            </button>
            <button
              type="button"
              className={action}
              onClick={() => setResetFor(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
