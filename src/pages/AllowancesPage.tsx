import { CustomPayrollComponentManager } from "../components/CustomPayrollComponentManager";

export function AllowancesManager({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  return <CustomPayrollComponentManager kind="ALLOWANCE" embedded={embedded} />;
}

export default function AllowancesPage() {
  return (
    <div className="page-shell">
      <AllowancesManager />
    </div>
  );
}
