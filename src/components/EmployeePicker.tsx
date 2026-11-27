import { Search, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

import { apiErrorMessage } from "../services/api";
import { employeeService } from "../services/employeeService";
import type { Employee } from "../types";

interface EmployeePickerProps {
  value?: number | null;
  onChange: (employee: Employee | null) => void;
  label?: string;
}

export function EmployeePicker({
  value,
  onChange,
  label = "Employee",
}: EmployeePickerProps) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const page = await employeeService.list(search, 0, 50);

        if (active) {
          setEmployees(page.content);
        }
      } catch (requestError) {
        if (active) {
          setError(apiErrorMessage(requestError));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    const timer = window.setTimeout(() => {
      void load();
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search]);

  const handleSelection = (employeeId: string) => {
    const employee =
      employees.find((item) => item.id === Number(employeeId)) ?? null;

    onChange(employee);
  };

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700">
        <UserRound size={17} className="text-violet-600" />

        {label}
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_1.4fr]">
        <label className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400"
          />

          <input
            type="search"
            className="input input-with-icon"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employee…"
          />
        </label>

        <select
          className="select"
          value={value ?? ""}
          onChange={(event) => handleSelection(event.target.value)}
        >
          <option value="">
            {loading ? "Loading employees…" : "Select employee"}
          </option>

          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.employeeCode} · {employee.fullName}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
