import { useSelectedCompany } from "../context/SelectedCompany";
import { Pencil, Power, PowerOff, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { apiErrorMessage } from "../services/api";
import { contractService } from "../services/contractService";
import type { EmployeeContract } from "../types";
import { shortDate } from "../utils/format";

const typeLabel = (value?: string | null) =>
  (value || "—")
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export default function ContractsPage() {
  const company = useSelectedCompany();
  return <CompanyWorkspace key={company?.slug || "own-company"} />;
}
function CompanyWorkspace() {
  const [contracts, setContracts] = useState<EmployeeContract[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const load = async () => {
    setError("");
    try {
      setContracts(await contractService.list());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return contracts.filter((contract) => {
      if (statusFilter !== "ALL" && contract.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && contract.contractType !== typeFilter) {
        return false;
      }
      if (!query) return true;

      return `${contract.contractCode} ${contract.employeeCode} ${contract.employeeName} ${contract.contractType} ${contract.wageType} ${contract.status}`
        .toLowerCase()
        .includes(query);
    });
  }, [contracts, search, statusFilter, typeFilter]);

  const changeStatus = async (
    contract: EmployeeContract,
    status: "ACTIVE" | "INACTIVE",
  ) => {
    setBusyId(contract.id);
    setError("");
    try {
      await contractService.changeStatus(contract.id, status);
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (contract: EmployeeContract) => {
    if (
      !window.confirm(
        `Delete contract ${contract.contractCode} for ${contract.employeeName}?`,
      )
    ) {
      return;
    }

    setBusyId(contract.id);
    setError("");
    try {
      await contractService.remove(contract.id);
      // Remove immediately so a deleted contract never remains visible while reload finishes.
      setContracts((rows) => rows.filter((row) => row.id !== contract.id));
      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Contracts"
        description="Review employee contracts here. Edit opens a focused Salary & Contract editor and returns here after Save or Cancel."
      />

      <ErrorAlert message={error} />

      <section className="card p-5 sm:p-6">
        <div className="mb-4 grid gap-3 md:grid-cols-[1fr_180px_180px]">
          <label className="relative">
            <Search
              className="absolute left-3 top-3.5 text-slate-400"
              size={16}
            />
            <input
              className="input pl-9"
              placeholder="Search employee or contract…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <select
            className="select"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="ALL">All contract types</option>
            <option value="PERMANENT">Permanent</option>
            <option value="FIXED_TERM">Fixed term</option>
            <option value="PROBATION">Probation</option>
            <option value="INTERN">Intern</option>
            <option value="CONSULTANT">Consultant</option>
            <option value="TEMPORARY">Temporary</option>
          </select>

          <select
            className="select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="DRAFT">Draft</option>
            <option value="EXPIRED">Expired</option>
            <option value="TERMINATED">Terminated</option>
          </select>
        </div>

        {loading ? (
          <LoadingBlock />
        ) : filtered.length === 0 ? (
          <EmptyState title="No contracts found" />
        ) : (
          <div className="table-shell overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Contract</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Wage</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((contract) => (
                  <tr key={contract.id} className="table-row">
                    <td className="px-4 py-3">
                      <Link
                        to={`/employees/${contract.employeeId}`}
                        className="font-bold text-violet-700 hover:underline dark:text-violet-300"
                      >
                        {contract.employeeName}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {contract.employeeCode}
                      </p>
                    </td>

                    <td className="px-4 py-3 font-semibold">
                      {contract.contractCode}
                    </td>

                    <td className="px-4 py-3">
                      {typeLabel(contract.contractType)}
                    </td>

                    <td className="px-4 py-3">
                      {typeLabel(contract.wageType)}
                    </td>

                    <td className="px-4 py-3">
                      {shortDate(contract.startDate)} →{" "}
                      {contract.endDate ? shortDate(contract.endDate) : "Open"}
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge status={contract.status} />
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          to={
                            `/employees/${contract.employeeId}/edit` +
                            `?tab=salary` +
                            `&mode=payroll-contract` +
                            `&contractId=${contract.id}` +
                            `&returnTo=${encodeURIComponent("/contracts")}`
                          }
                          className="icon-button"
                          title="Edit salary & contract"
                        >
                          <Pencil size={16} />
                        </Link>

                        {contract.status === "ACTIVE" ? (
                          <button
                            type="button"
                            className="icon-button text-amber-600"
                            title="Deactivate"
                            disabled={busyId === contract.id}
                            onClick={() =>
                              void changeStatus(contract, "INACTIVE")
                            }
                          >
                            <PowerOff size={16} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="icon-button text-emerald-600"
                            title="Activate"
                            disabled={busyId === contract.id}
                            onClick={() =>
                              void changeStatus(contract, "ACTIVE")
                            }
                          >
                            <Power size={16} />
                          </button>
                        )}

                        <button
                          type="button"
                          className="icon-button text-rose-600"
                          title="Delete"
                          disabled={busyId === contract.id}
                          onClick={() => void remove(contract)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
