import { Check, Pencil, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import {
  statutoryService,
  type StatutoryProfilePayload,
} from "../services/statutoryService";

import type { StatutoryProfile, StatutoryProfileEdit } from "../types";

import { ErrorAlert, LoadingBlock } from "./Feedback";

interface Props {
  employeeId: number;
  employeeName: string;
  self: boolean;
}

type FormState = {
  pfApplicable: boolean;
  epsApplicable: boolean;

  uan: string;
  pfMemberId: string;
  epsNumber: string;
  esiApplicable: boolean;
  esiIpNumber: string;

  pfJoiningDate: string;
  epsJoiningDate: string;

  pfContributionBasis: string;
  higherWagePf: boolean;

  effectiveFrom: string;
};

const today = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const blankForm = (): FormState => ({
  pfApplicable: false,
  epsApplicable: false,

  uan: "",
  pfMemberId: "",
  epsNumber: "",
  esiApplicable: false,
  esiIpNumber: "",

  pfJoiningDate: "",
  epsJoiningDate: "",

  pfContributionBasis: "STATUTORY_CEILING",

  higherWagePf: false,

  effectiveFrom: today(),
});

export function EmployeePfProfileCard({
  employeeId,
  employeeName,
  self,
}: Props) {
  const { user } = useAuth();

  const canEdit = user?.role === "ADMIN" || user?.role === "HR";

  const canView = self || canEdit;

  const [profiles, setProfiles] = useState<StatutoryProfile[]>([]);
  const [editableCurrent, setEditableCurrent] =
    useState<StatutoryProfileEdit | null>(null);

  const [loading, setLoading] = useState(canView);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  const [editOpen, setEditOpen] = useState(false);

  const [form, setForm] = useState<FormState>(blankForm);

  const current = useMemo(() => {
    const now = today();
    return (
      profiles.find(
        (profile) =>
          profile.active &&
          profile.effectiveFrom <= now &&
          (!profile.effectiveTo || profile.effectiveTo >= now),
      ) ?? null
    );
  }, [profiles]);

  const load = async () => {
    if (!canView) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const rows = self
        ? await statutoryService.mine()
        : await statutoryService.forEmployee(employeeId);

      setProfiles(rows);

      if (canEdit) {
        const editRow = await statutoryService.forEmployeeEdit(
          employeeId,
          today(),
        );
        setEditableCurrent(editRow);
      } else {
        setEditableCurrent(null);
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [employeeId, self, canView]);

  const openEdit = async () => {
    if (!canEdit) {
      return;
    }

    setError("");

    try {
      const editable = await statutoryService.forEmployeeEdit(
        employeeId,
        today(),
      );

      const source = editable ?? current;

      setForm({
        pfApplicable: source?.pfApplicable ?? false,
        epsApplicable: source?.epsApplicable ?? false,

        uan: editable?.uan ?? "",
        pfMemberId: editable?.pfMemberId ?? "",
        epsNumber: editable?.epsNumber ?? "",

        esiApplicable: source?.esiApplicable ?? false,
        esiIpNumber: editable?.esiIpNumber ?? "",

        pfJoiningDate: source?.pfJoiningDate ?? "",
        epsJoiningDate: source?.epsJoiningDate ?? "",

        pfContributionBasis: source?.pfContributionBasis ?? "STATUTORY_CEILING",

        higherWagePf: source?.higherWagePf ?? false,

        effectiveFrom: source?.effectiveFrom ?? today(),
      });

      setEditOpen(true);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  const save = async () => {
    if (!canEdit) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      /*
       * IMPORTANT:
       * This form edits PF/EPS/ESI.
       * PT and any fields not exposed by this card are preserved
       * from the authorized edit response/current profile.
       */
      const payload: StatutoryProfilePayload = {
        pfApplicable: form.pfApplicable,

        uan: form.uan.trim() || undefined,

        pfMemberId: form.pfMemberId.trim() || undefined,

        pfJoiningDate: form.pfJoiningDate || null,

        pfExitDate: editableCurrent?.pfExitDate ?? current?.pfExitDate ?? null,

        pfContributionBasis: form.pfContributionBasis,

        higherWagePf: form.higherWagePf,

        epsApplicable: form.epsApplicable,

        epsNumber: form.epsNumber.trim() || undefined,

        epsJoiningDate: form.epsJoiningDate || null,

        esiApplicable: form.esiApplicable,

        esiIpNumber: form.esiIpNumber.trim() || undefined,

        esiJoiningDate:
          editableCurrent?.esiJoiningDate ?? current?.esiJoiningDate ?? null,

        esiExitDate:
          editableCurrent?.esiExitDate ?? current?.esiExitDate ?? null,

        professionalTaxApplicable:
          editableCurrent?.professionalTaxApplicable ??
          current?.professionalTaxApplicable ??
          false,

        professionalTaxStateCode:
          editableCurrent?.professionalTaxStateCode ??
          current?.professionalTaxStateCode ??
          undefined,

        kycStatus:
          editableCurrent?.kycStatus ?? current?.kycStatus ?? "PENDING",

        effectiveFrom: form.effectiveFrom,

        effectiveTo:
          editableCurrent?.effectiveTo ?? current?.effectiveTo ?? null,

        active: true,
      };

      await statutoryService.save(employeeId, payload);

      setEditOpen(false);

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  if (!canView) {
    return null;
  }

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-600" />

            <h2 className="font-black">PF / EPS / ESI</h2>
          </div>

          <p className="mt-1 text-xs text-slate-500">{employeeName}</p>
        </div>

        {canEdit && (
          <button
            type="button"
            className="icon-button"
            onClick={() => void openEdit()}
            title="Edit PF / EPS / ESI"
          >
            <Pencil size={15} />
          </button>
        )}
      </div>

      <ErrorAlert message={error} />

      {loading ? (
        <LoadingBlock label="Loading PF..." />
      ) : current ? (
        <div className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <MiniValue
            label="PF Applicable"
            value={current.pfApplicable ? "Yes" : "No"}
          />

          <MiniValue
            label="EPS Applicable"
            value={current.epsApplicable ? "Yes" : "No"}
          />

          <MiniValue
            label="UAN"
            value={editableCurrent?.uan || current.uanMasked || "—"}
          />

          <MiniValue
            label="PF Member ID"
            value={
              editableCurrent?.pfMemberId || current.pfMemberIdMasked || "—"
            }
          />

          <MiniValue
            label="EPS Number"
            value={editableCurrent?.epsNumber || current.epsNumberMasked || "—"}
          />

          <MiniValue
            label="ESI / IP Number"
            value={
              editableCurrent?.esiIpNumber || current.esiIpNumberMasked || "—"
            }
          />

          <MiniValue
            label="PF Joining Date"
            value={current.pfJoiningDate || "—"}
          />

          <MiniValue
            label="EPS Joining Date"
            value={current.epsJoiningDate || "—"}
          />

          <MiniValue
            label="PF Basis"
            value={
              current.pfContributionBasis === "ACTUAL_BASIC"
                ? "Actual Basic"
                : "Statutory Ceiling"
            }
          />

          <MiniValue
            label="Higher Wage PF"
            value={current.higherWagePf ? "Yes" : "No"}
          />
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">
          PF details are not configured.
          {canEdit && (
            <button
              type="button"
              className="btn-secondary ml-3"
              onClick={() => void openEdit()}
            >
              Add PF
            </button>
          )}
        </div>
      )}

      {editOpen && canEdit && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-black">PF / EPS / ESI</h3>

                <p className="mt-1 text-xs text-slate-500">
                  Simple employee PF, EPS and ESI information.
                </p>
              </div>

              <button
                type="button"
                className="icon-button"
                onClick={() => setEditOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <Toggle
                label="PF Applicable"
                checked={form.pfApplicable}
                onChange={(checked) =>
                  setForm({
                    ...form,
                    pfApplicable: checked,
                  })
                }
              />

              <Toggle
                label="EPS Applicable"
                checked={form.epsApplicable}
                onChange={(checked) =>
                  setForm({
                    ...form,
                    epsApplicable: checked,
                  })
                }
              />

              <Field
                label="UAN"
                value={form.uan}
                placeholder={
                  current?.uanMasked
                    ? `${current.uanMasked} · leave blank to keep`
                    : "Enter UAN"
                }
                onChange={(value) =>
                  setForm({
                    ...form,
                    uan: value,
                  })
                }
              />

              <Field
                label="PF Member ID"
                value={form.pfMemberId}
                placeholder={
                  current?.pfMemberIdMasked
                    ? `${current.pfMemberIdMasked} · leave blank to keep`
                    : "Enter PF Member ID"
                }
                onChange={(value) =>
                  setForm({
                    ...form,
                    pfMemberId: value,
                  })
                }
              />

              <Field
                label="EPS Number"
                value={form.epsNumber}
                placeholder={
                  current?.epsNumberMasked
                    ? `${current.epsNumberMasked} · leave blank to keep`
                    : "Enter EPS number"
                }
                onChange={(value) => setForm({ ...form, epsNumber: value })}
              />

              <Toggle
                label="ESI Applicable"
                checked={form.esiApplicable}
                onChange={(checked) =>
                  setForm({ ...form, esiApplicable: checked })
                }
              />

              <Field
                label="ESI / IP Number"
                value={form.esiIpNumber}
                placeholder={
                  current?.esiIpNumberMasked
                    ? `${current.esiIpNumberMasked} · leave blank to keep`
                    : "Enter ESI IP number"
                }
                onChange={(value) => setForm({ ...form, esiIpNumber: value })}
              />

              <Field
                label="PF Joining Date"
                type="date"
                value={form.pfJoiningDate}
                onChange={(value) =>
                  setForm({
                    ...form,
                    pfJoiningDate: value,
                  })
                }
              />

              <Field
                label="EPS Joining Date"
                type="date"
                value={form.epsJoiningDate}
                onChange={(value) =>
                  setForm({
                    ...form,
                    epsJoiningDate: value,
                  })
                }
              />

              <label>
                <span className="label">PF Basis</span>

                <select
                  className="select"
                  value={form.pfContributionBasis}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      pfContributionBasis: event.target.value,
                    })
                  }
                >
                  <option value="STATUTORY_CEILING">Statutory Ceiling</option>

                  <option value="ACTUAL_BASIC">Actual Basic</option>
                </select>
              </label>

              <Toggle
                label="Higher Wage PF"
                checked={form.higherWagePf}
                onChange={(checked) =>
                  setForm({
                    ...form,
                    higherWagePf: checked,
                  })
                }
              />

              <Field
                label="Effective From"
                type="date"
                value={form.effectiveFrom}
                onChange={(value) =>
                  setForm({
                    ...form,
                    effectiveFrom: value,
                  })
                }
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 p-5 dark:border-slate-800">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn-primary"
                disabled={saving}
                onClick={() => void save()}
              >
                <Check size={15} />

                {saving ? "Saving..." : "Save PF"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function MiniValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
        {label}
      </p>

      <p className="mt-1.5 text-sm font-semibold">{value}</p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label>
      <span className="label">{label}</span>

      <input
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-700">
      <span className="text-sm font-semibold">{label}</span>

      <input
        type="checkbox"
        className="h-5 w-5"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
