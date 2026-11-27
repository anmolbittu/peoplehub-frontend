import { Landmark, Plus, ShieldCheck, Star, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { EmployeePicker } from "../components/EmployeePicker";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { bankAccountService } from "../services/bankAccountService";
import type { BankAccount, Employee } from "../types";

const today = () => new Date().toISOString().slice(0, 10);
export default function BankAccountsPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "HR";
  const [employee, setEmployee] = useState<Employee | null>(null);
  const employeeId = canManage ? employee?.id : user?.employeeId;
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branchName: "",
    accountType: "SAVINGS",
    purpose: "SALARY",
    verificationStatus: "PENDING",
    active: true,
    effectiveFrom: today(),
    effectiveTo: "",
    primary: true,
  });
  const load = async () => {
    if (!employeeId) {
      setAccounts([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setAccounts(
        canManage
          ? await bankAccountService.forEmployee(employeeId)
          : await bankAccountService.mine(),
      );
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, [employeeId]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!employeeId) return;
    setSaving(true);
    setError("");
    try {
      await bankAccountService.create(employeeId, {
        ...form,
        verificationStatus: canManage ? form.verificationStatus : "PENDING",
        primary: canManage ? form.primary : false,
        effectiveTo: form.effectiveTo || null,
      });
      setForm({
        ...form,
        bankName: "",
        accountNumber: "",
        ifscCode: "",
        branchName: "",
      });
      await load();
    } catch (x) {
      setError(apiErrorMessage(x));
    } finally {
      setSaving(false);
    }
  };
  const requestPrimary = async (id: number) => {
    try {
      await bankAccountService.requestPrimary(id);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const remove = async (id: number) => {
    if (
      !window.confirm(
        "Archive this bank account? Historical bank/payment information will be preserved.",
      )
    )
      return;
    try {
      await bankAccountService.remove(id);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };
  return (
    <div className="page-shell">
      <PageHeader
        title="Bank Accounts & Salary Payment"
        description="Employees can add bank accounts and request a new primary salary account. HR/Admin verifies payroll accounts; old accounts stay as history."
      />
      <ErrorAlert message={error} />
      {canManage && (
        <EmployeePicker
          value={employee?.id}
          onChange={setEmployee}
          label="Employee"
        />
      )}
      {employeeId && (
        <form className="card mt-5 p-5 sm:p-6" onSubmit={(e) => void submit(e)}>
          <div className="mb-5 flex items-center gap-3">
            <div className="phase2-icon">
              <Landmark size={20} />
            </div>
            <div>
              <h2 className="section-title">Add bank account</h2>
              <p className="text-sm text-slate-500">
                Use purpose SALARY + Primary + VERIFIED for payroll payment.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label>
              <span className="label">Account holder</span>
              <input
                required
                className="input"
                value={form.accountHolderName}
                onChange={(e) =>
                  setForm({ ...form, accountHolderName: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">Bank</span>
              <input
                required
                className="input"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              />
            </label>
            <label>
              <span className="label">Account number</span>
              <input
                required
                className="input"
                value={form.accountNumber}
                onChange={(e) =>
                  setForm({ ...form, accountNumber: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">IFSC</span>
              <input
                required
                className="input uppercase"
                value={form.ifscCode}
                onChange={(e) =>
                  setForm({ ...form, ifscCode: e.target.value.toUpperCase() })
                }
              />
            </label>
            <label>
              <span className="label">Branch</span>
              <input
                className="input"
                value={form.branchName}
                onChange={(e) =>
                  setForm({ ...form, branchName: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">Account type</span>
              <select
                className="select"
                value={form.accountType}
                onChange={(e) =>
                  setForm({ ...form, accountType: e.target.value })
                }
              >
                <option>SAVINGS</option>
                <option>CURRENT</option>
              </select>
            </label>
            <label>
              <span className="label">Purpose</span>
              <select
                className="select"
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              >
                <option>SALARY</option>
                <option>REIMBURSEMENT</option>
                <option>PERSONAL</option>
              </select>
            </label>
            {canManage && (
              <label>
                <span className="label">Verification</span>
                <select
                  className="select"
                  value={form.verificationStatus}
                  onChange={(e) =>
                    setForm({ ...form, verificationStatus: e.target.value })
                  }
                >
                  <option>PENDING</option>
                  <option>VERIFIED</option>
                  <option>REJECTED</option>
                </select>
              </label>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-6">
            {canManage && (
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={form.primary}
                  onChange={(e) =>
                    setForm({ ...form, primary: e.target.checked })
                  }
                />{" "}
                Primary payroll account
              </label>
            )}
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />{" "}
              Active
            </label>
          </div>
          <button className="btn-primary mt-5" disabled={saving}>
            <Plus size={16} />
            {saving ? "Saving…" : "Add bank account"}
          </button>
        </form>
      )}
      <section className="mt-6">
        {loading ? (
          <LoadingBlock />
        ) : !employeeId ? (
          <EmptyState title="Select an employee" />
        ) : accounts.length === 0 ? (
          <EmptyState
            title="No bank accounts"
            description="Add a salary payment account."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {accounts.map((a) => (
              <article key={a.id} className="card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap gap-2">
                      <span className="badge">{a.purpose}</span>
                      {a.primary && (
                        <span className="badge bg-violet-50 text-violet-700">
                          PRIMARY
                        </span>
                      )}
                      {a.verificationStatus === "VERIFIED" && (
                        <span className="badge bg-emerald-50 text-emerald-700">
                          <ShieldCheck size={13} /> VERIFIED
                        </span>
                      )}
                    </div>
                    <p className="mt-3 font-black text-slate-900">
                      {a.bankName}
                    </p>
                    <p className="mt-1 text-xl font-black tracking-wider">
                      {a.maskedAccountNumber}
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      {a.accountHolderName} · {a.accountType} · IFSC{" "}
                      {a.ifscCode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!a.primary && a.active && a.purpose === "SALARY" && (
                      <button
                        type="button"
                        className="icon-button text-violet-600"
                        title={
                          canManage
                            ? "Verify and set primary"
                            : "Request as primary payroll account"
                        }
                        onClick={() =>
                          void (canManage
                            ? bankAccountService
                                .verifyForPayroll(a.id)
                                .then(load)
                                .catch((e) => setError(apiErrorMessage(e)))
                            : requestPrimary(a.id))
                        }
                      >
                        <Star size={16} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-button text-rose-600"
                      title="Archive bank account"
                      onClick={() => void remove(a.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
