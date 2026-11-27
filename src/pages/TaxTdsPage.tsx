import { useEffect, useState } from "react";

import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { PayrollRuleMasters } from "../components/PayrollRuleMasters";
import { apiErrorMessage } from "../services/api";
import { employeeService } from "../services/employeeService";
import type { Employee } from "../types";

export default function TaxTdsPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const page = await employeeService.list({
          status: "ACTIVE",
          page: 0,
          size: 100,
        });
        if (active) setEmployees(page.content);
      } catch (exception) {
        if (active) setError(apiErrorMessage(exception));
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PageHeader
        title="TDS / Income Tax"
        description="Old and New tax regimes, editable tax slabs, rebate and fixed monthly TDS. PF, ESI and cess are administered from Deductions."
      />

      <ErrorAlert message={error} />

      {loading ? (
        <section className="card p-5">
          <LoadingBlock label="Loading tax employees..." />
        </section>
      ) : (
        <PayrollRuleMasters
          employees={employees}
          showPf={false}
          showCessEditor={false}
        />
      )}
    </>
  );
}
