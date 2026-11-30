import { Banknote, Landmark, ReceiptIndianRupee } from "lucide-react";
import type { ReactNode } from "react";
import { CustomPayrollComponentManager } from "../components/CustomPayrollComponentManager";
import { DeductionStatutoryMasters } from "../components/DeductionStatutoryMasters";
import { PageHeader } from "../components/PageHeader";

export default function DeductionsPage() {
  return (
    <div className="page-shell space-y-4">
      <PageHeader
        title="Deductions"
        description="Manage statutory deductions, automatic loan recovery and custom company deductions with payable-salary bases and employee/department scope rules."
      />

      <section className="card p-4">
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
            description="Automatic monthly EMI recovery."
          />
          <SystemDeductionCard
            icon={<Landmark size={18} />}
            title="PF / EPS / ESI / PT"
            description="Effective-dated statutory rules."
          />
          <SystemDeductionCard
            icon={<ReceiptIndianRupee size={18} />}
            title="TDS / Income Tax"
            description="Tax profile, regime and YTD payroll."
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
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="mb-2 flex items-center gap-2 font-semibold text-violet-700 dark:text-violet-300">
        {icon}
        {title}
      </div>
      <p className="text-sm text-slate-500">{description}</p>
    </div>
  );
}
