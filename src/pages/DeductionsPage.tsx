import { Banknote, Landmark, ReceiptIndianRupee } from "lucide-react";
import type { ReactNode } from "react";
import { CustomPayrollComponentManager } from "../components/CustomPayrollComponentManager";
import { DeductionStatutoryMasters } from "../components/DeductionStatutoryMasters";
import { PageHeader } from "../components/PageHeader";

export default function DeductionsPage() {
  return (
    <div className="page-shell space-y-6">
      <PageHeader
        title="Deductions"
        description="Manage statutory deductions, automatic loan recovery and custom company deductions with payable-salary bases and employee/department scope rules."
      />

      <section className="card p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="section-title">System payroll deductions</h2>
          <p className="mt-1 text-sm text-slate-500">
            These deductions are calculated from their own modules. Do not
            create duplicate custom rules for them.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <SystemDeductionCard
            icon={<Banknote size={18} />}
            title="Loan / Advance Recovery"
            description="Payroll automatically uses the employee's frozen EMI schedule for the selected month and shows the recovery amount separately."
          />
          <SystemDeductionCard
            icon={<Landmark size={18} />}
            title="PF / EPS / ESI / PT"
            description="Calculated from statutory profiles and effective-dated statutory rules."
          />
          <SystemDeductionCard
            icon={<ReceiptIndianRupee size={18} />}
            title="TDS / Income Tax"
            description="Calculated from the employee tax profile, tax regime, declarations and YTD payroll."
          />
        </div>
      </section>

      <DeductionStatutoryMasters />
      <CustomPayrollComponentManager kind="DEDUCTION" embedded />
    </div>
  );
}

function SystemDeductionCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="mb-2 flex items-center gap-2 font-black text-violet-700 dark:text-violet-300">
        {icon}
        {title}
      </div>
      <p className="text-sm text-slate-500">{description}</p>
    </div>
  );
}
