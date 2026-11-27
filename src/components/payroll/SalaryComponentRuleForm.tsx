import { useMemo } from "react";
import type { Employee } from "../../types";

export type PayrollComponentForm = {
  code: string;
  name: string;
  description: string;
  scheduleType: "RECURRING" | "ONE_TIME" | "VARIABLE";
  oneTimeDate: string;
  applyToAllEmployees: boolean;
  excludedEmployeeIds: number[];
  taxable: boolean;
  preTax: boolean;
  updateCompensation: string;
  calculationType: string;
  calculationBase: string;
  employeeRate: string;
  employerRate: string;
  fixedAmount: string;
  defaultPercentage: string;
  hasMaxLimit: boolean;
  maxAmount: string;
  conditionOperator: string;
  conditionFrom: string;
  conditionTo: string;
  complexCalculation: boolean;
  formulaExpression: string;
  prorateByPaidDays: boolean;
  payslipVisible: boolean;
};

interface Props {
  form: PayrollComponentForm;
  setForm: React.Dispatch<React.SetStateAction<PayrollComponentForm>>;
  employees: Employee[];
  componentKind: "ALLOWANCE" | "DEDUCTION";
  saving?: boolean;
  onSave: () => void;
  onCancel: () => void;
}

const operators = [
  ["GT", "Greater Than (>)"],
  ["GTE", "Greater Than or Equal (>=)"],
  ["LT", "Less Than (<)"],
  ["LTE", "Less Than or Equal (<=)"],
  ["EQ", "Equal (=)"],
  ["NEQ", "Not Equal (!=)"],
  ["BETWEEN", "Between"],
];

export function SalaryComponentRuleForm({
  form,
  setForm,
  employees,
  componentKind,
  saving,
  onSave,
  onCancel,
}: Props) {
  const activeEmployees = useMemo(
    () =>
      employees.filter((employee) => employee.employmentStatus === "ACTIVE"),
    [employees],
  );

  const patch = <K extends keyof PayrollComponentForm>(
    key: K,
    value: PayrollComponentForm[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const conditional = form.calculationType === "CONDITIONAL";
  const percentage = form.calculationType === "PERCENTAGE";
  const fixed = form.calculationType === "FIXED";
  const formula = form.calculationType === "FORMULA" || form.complexCalculation;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-lg font-black text-slate-900">
          {componentKind === "ALLOWANCE" ? "Allowance rule" : "Deduction rule"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Create payroll rules without writing formulas. Use conditions only
          when needed.
        </p>
      </div>

      <div className="grid gap-x-6 gap-y-5 p-6 md:grid-cols-2">
        <Field label="Title *">
          <input
            className="input"
            value={form.name}
            onChange={(e) => patch("name", e.target.value)}
            placeholder={componentKind === "DEDUCTION" ? "PF" : "HRA"}
          />
        </Field>

        <Field label="Code *">
          <input
            className="input uppercase"
            value={form.code}
            onChange={(e) =>
              patch("code", e.target.value.toUpperCase().replace(/\s+/g, "_"))
            }
            placeholder="PF"
          />
        </Field>

        <Field label="Schedule">
          <select
            className="input"
            value={form.scheduleType}
            onChange={(e) =>
              patch(
                "scheduleType",
                e.target.value as PayrollComponentForm["scheduleType"],
              )
            }
          >
            <option value="RECURRING">Recurring</option>
            <option value="ONE_TIME">One time</option>
            <option value="VARIABLE">Variable</option>
          </select>
        </Field>

        <Field label="One time date">
          <input
            className="input"
            type="date"
            disabled={form.scheduleType !== "ONE_TIME"}
            value={form.oneTimeDate}
            onChange={(e) => patch("oneTimeDate", e.target.value)}
          />
        </Field>

        <Toggle
          label="Include all active employees"
          checked={form.applyToAllEmployees}
          onChange={(v) => patch("applyToAllEmployees", v)}
        />

        <Field label="Exclude employees">
          <select
            className="input min-h-28"
            multiple
            disabled={!form.applyToAllEmployees}
            value={form.excludedEmployeeIds.map(String)}
            onChange={(e) =>
              patch(
                "excludedEmployeeIds",
                Array.from(e.target.selectedOptions).map((o) =>
                  Number(o.value),
                ),
              )
            }
          >
            {activeEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.employeeCode} · {employee.firstName}{" "}
                {employee.lastName}
              </option>
            ))}
          </select>
        </Field>

        <Toggle
          label="Is tax"
          checked={form.taxable}
          onChange={(v) => patch("taxable", v)}
        />
        <Toggle
          label="Is pretax"
          checked={form.preTax}
          onChange={(v) => patch("preTax", v)}
        />

        <Field label="Update compensation">
          <select
            className="input"
            value={form.updateCompensation}
            onChange={(e) => patch("updateCompensation", e.target.value)}
          >
            <option value="">Do not update</option>
            <option value="GROSS">Update gross</option>
            <option value="CTC">Update CTC</option>
            <option value="NET">Update net</option>
          </select>
        </Field>

        <Toggle
          label="Is fixed"
          checked={fixed}
          onChange={(v) => patch("calculationType", v ? "FIXED" : "PERCENTAGE")}
        />

        <Field label="Based on">
          <select
            className="input"
            value={form.calculationBase}
            onChange={(e) => patch("calculationBase", e.target.value)}
          >
            <option value="BASIC">Basic Pay</option>
            <option value="GROSS">Gross Pay</option>
            <option value="NET">Net Pay</option>
            <option value="INCOME_TAX">Income Tax</option>
            <option value="PAID_DAYS">Paid Days</option>
            <option value="HOURS">Hours</option>
          </select>
        </Field>

        <Field label="Calculation method">
          <select
            className="input"
            value={form.calculationType}
            onChange={(e) => patch("calculationType", e.target.value)}
          >
            <option value="FIXED">Fixed amount</option>
            <option value="PERCENTAGE">Percentage</option>
            <option value="CONDITIONAL">Conditional rule</option>
            <option value="PER_DAY">Per day</option>
            <option value="PER_SHIFT">Per shift</option>
            <option value="FORMULA">Formula</option>
          </select>
        </Field>

        <Field label="Employee rate %">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={form.employeeRate}
            onChange={(e) => patch("employeeRate", e.target.value)}
          />
        </Field>

        <Field label="Employer rate %">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={form.employerRate}
            onChange={(e) => patch("employerRate", e.target.value)}
          />
        </Field>

        <Toggle
          label="Has max limit"
          checked={form.hasMaxLimit}
          onChange={(v) => patch("hasMaxLimit", v)}
        />

        <Field label="Maximum amount">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            disabled={!form.hasMaxLimit}
            value={form.maxAmount}
            onChange={(e) => patch("maxAmount", e.target.value)}
          />
        </Field>

        {(fixed ||
          form.calculationType === "PER_DAY" ||
          form.calculationType === "PER_SHIFT") && (
          <Field
            label={
              form.calculationType === "PER_DAY"
                ? "Amount per day"
                : form.calculationType === "PER_SHIFT"
                  ? "Amount per shift"
                  : "Fixed amount"
            }
          >
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={form.fixedAmount}
              onChange={(e) => patch("fixedAmount", e.target.value)}
            />
          </Field>
        )}

        {percentage && (
          <Field label="Percentage %">
            <input
              className="input"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={form.defaultPercentage}
              onChange={(e) => patch("defaultPercentage", e.target.value)}
            />
          </Field>
        )}

        {conditional && (
          <>
            <Field label="If choice *">
              <select
                className="input"
                value={form.calculationBase}
                onChange={(e) => patch("calculationBase", e.target.value)}
              >
                <option value="BASIC">Basic Pay</option>
                <option value="GROSS">Gross Pay</option>
                <option value="NET">Net Pay</option>
                <option value="INCOME_TAX">Income Tax</option>
              </select>
            </Field>

            <Field label="If condition *">
              <select
                className="input"
                value={form.conditionOperator}
                onChange={(e) => patch("conditionOperator", e.target.value)}
              >
                {operators.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="If amount *">
              <input
                className="input"
                type="number"
                step="0.01"
                value={form.conditionFrom}
                onChange={(e) => patch("conditionFrom", e.target.value)}
              />
            </Field>

            {form.conditionOperator === "BETWEEN" && (
              <Field label="And amount *">
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  value={form.conditionTo}
                  onChange={(e) => patch("conditionTo", e.target.value)}
                />
              </Field>
            )}
          </>
        )}

        <Toggle
          label="Use complex calculation"
          checked={form.complexCalculation}
          onChange={(v) => patch("complexCalculation", v)}
        />
        <Toggle
          label="Prorate by paid days"
          checked={form.prorateByPaidDays}
          onChange={(v) => patch("prorateByPaidDays", v)}
        />

        {formula && (
          <div className="md:col-span-2">
            <Field label="Formula expression">
              <textarea
                className="input min-h-24"
                value={form.formulaExpression}
                onChange={(e) => patch("formulaExpression", e.target.value)}
                placeholder="Example: BASIC * 0.12"
              />
            </Field>
          </div>
        )}

        <div className="md:col-span-2">
          <Field label="Description">
            <textarea
              className="input min-h-20"
              value={form.description}
              onChange={(e) => patch("description", e.target.value)}
            />
          </Field>
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={saving}
          onClick={onSave}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </span>
      {children}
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
    <label className="flex min-h-16 items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      <input
        type="checkbox"
        className="h-5 w-5 accent-orange-600"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
