import { useEffect, useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  userPermissionsService,
  type PermissionConfiguration,
  type Scope,
} from "../services/userPermissionsService";

type Role = "ALL" | "HR" | "MANAGER" | "EMPLOYEE";

const standardActions = ["VIEW", "CREATE", "EDIT", "DELETE", "APPROVE"];
const blank = (): PermissionConfiguration => ({ scope: "OWN", overrides: {} });
const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

export default function UserPermissionsPage() {
  const [options, setOptions] = useState<
    Awaited<ReturnType<typeof userPermissionsService.getOptions>>
  >({ employees: [], departments: [], designations: [] });
  const [search, setSearch] = useState("");
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [designationSearch, setDesignationSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [role, setRole] = useState<Role>("ALL");
  const [userId, setUserId] = useState("");
  const [config, setConfig] = useState<PermissionConfiguration>(blank());
  const [capabilities, setCapabilities] = useState<Record<string, string[]>>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    userPermissionsService
      .getOptions()
      .then((data) => {
        if (!cancelled) setOptions(data);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load users and filters");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const matches = useMemo(
    () =>
      options.employees.filter((user) => {
        const query = search.trim().toLowerCase();
        return (
          (!query ||
            [user.name, user.employeeCode, user.email].some((value) =>
              (value ?? "").toLowerCase().includes(query),
            )) &&
          (!department || user.departmentId === Number(department)) &&
          (!designation || user.designationId === Number(designation)) &&
          user.role !== "ADMIN" &&
          (role === "ALL" || user.role === role)
        );
      }),
    [options.employees, search, department, designation, role],
  );

  const actions = [...new Set(Object.values(capabilities).flat())];
  const columns = [
    ...standardActions.filter((action) => actions.includes(action)),
    ...actions.filter((action) => !standardActions.includes(action)).sort(),
  ];
  const selected = options.employees.find((user) => String(user.id) === userId);

  useEffect(() => {
    if (!userId) {
      setConfig(blank());
      setLoaded(false);
      setLoading(false);
      return;
    }

    const selectedRole = options.employees.find(
      (user) => String(user.id) === userId,
    )?.role;
    if (!selectedRole) return;

    let cancelled = false;
    setLoaded(false);
    setLoading(true);

    Promise.all([
      userPermissionsService.getUser(Number(userId)),
      userPermissionsService.getCapabilities(selectedRole),
    ])
      .then(([data, roleCapabilities]) => {
        if (cancelled) return;

        const allowedCodes = new Set(
          Object.entries(roleCapabilities).flatMap(([module, available]) =>
            available.map((action) => `${module}.${action}`),
          ),
        );
        const overrides = Object.fromEntries(
          Object.entries(data.overrides || {}).filter(([code]) =>
            allowedCodes.has(code),
          ),
        ) as PermissionConfiguration["overrides"];
        const scope =
          selectedRole === "EMPLOYEE"
            ? "OWN"
            : selectedRole === "MANAGER" &&
                !["OWN", "TEAM"].includes(data.scope)
              ? "TEAM"
              : data.scope;

        setConfig({ ...data, scope, overrides });
        setCapabilities(roleCapabilities);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setError("Unable to read permissions");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, options.employees]);

  function selectUser(id: string) {
    if (saving || id === userId) return;
    setLoaded(false);
    setError("");
    setMessage("");
    setUserId(id);
  }

  async function save(next: PermissionConfiguration) {
    if (!userId || !loaded || saving) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const saved = await userPermissionsService.saveUser(Number(userId), next);
      setConfig(saved);
      setMessage("Permissions saved");
    } catch {
      setError("Could not save permissions. Try the change again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-5">
      <div className="flex items-center gap-3">
        <ShieldCheck />
        <div>
          <h1 className="text-2xl font-bold">User Permissions</h1>
          <p className="text-sm text-slate-500">
            Configure HR and Manager access. Changes save automatically.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
      {saving && (
        <p role="status" className="text-sm">
          Saving permissions…
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg bg-green-50 p-3 text-green-700">
          {message}
        </p>
      )}

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 font-semibold">Search &amp; Filter Employees</h2>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm">
            Employee Search
            <input
              className={input}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, code or email"
            />
          </label>

          <div className="text-sm">
            <label htmlFor="permission-department">Department</label>
            <input
              aria-label="Search department"
              className={input}
              value={departmentSearch}
              onChange={(event) => setDepartmentSearch(event.target.value)}
              placeholder="Search department"
            />
            <select
              id="permission-department"
              className={input}
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
            >
              <option value="">All departments</option>
              {options.departments
                .filter((item) =>
                  item.name
                    .toLowerCase()
                    .includes(departmentSearch.toLowerCase()),
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="text-sm">
            <label htmlFor="permission-designation">Designation</label>
            <input
              aria-label="Search designation"
              className={input}
              value={designationSearch}
              onChange={(event) => setDesignationSearch(event.target.value)}
              placeholder="Search designation"
            />
            <select
              id="permission-designation"
              className={input}
              value={designation}
              onChange={(event) => setDesignation(event.target.value)}
            >
              <option value="">All designations</option>
              {options.designations
                .filter((item) =>
                  item.name
                    .toLowerCase()
                    .includes(designationSearch.toLowerCase()),
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </div>

          <label className="text-sm">
            Role
            <select
              className={input}
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
            >
              <option value="ALL">All roles</option>
              <option value="HR">HR</option>
              <option value="MANAGER">Manager</option>
              <option value="EMPLOYEE">Employee</option>
            </select>
          </label>
        </div>

        <label className="mt-4 block text-sm">
          Select User ({matches.length} matching)
          <select
            className={input}
            disabled={saving}
            value={
              matches.some((user) => String(user.id) === userId) ? userId : ""
            }
            onChange={(event) => selectUser(event.target.value)}
          >
            <option value="">Choose user</option>
            {matches.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.employeeCode}) — {user.role}
              </option>
            ))}
          </select>
        </label>
      </section>

      {loading && <p role="status">Loading permissions…</p>}

      {selected && loaded && (
        <>
          <section className="rounded-xl border bg-white p-5">
            <div className="font-semibold">
              {selected.name} · {selected.employeeCode} · {selected.role}
            </div>
            <p className="text-sm text-slate-500">
              {selected.departmentName ?? "No department"} ·{" "}
              {selected.designationName ?? "No designation"}
            </p>
            {selected.role !== "EMPLOYEE" && (
              <label className="mt-3 block text-sm">
                Management Data Access Scope
                <select
                  className={input}
                  value={config.scope}
                  disabled={saving}
                  onChange={(event) =>
                    void save({ ...config, scope: event.target.value as Scope })
                  }
                >
                  <option value="OWN">Own</option>
                  <option value="TEAM">Assigned team</option>
                  {(selected.role === "ADMIN" || selected.role === "HR") && (
                    <>
                      <option value="DEPARTMENT">Assigned department</option>
                      <option value="ALL">All authorized records</option>
                    </>
                  )}
                </select>
              </label>
            )}
          </section>

          <section className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold">Module Permissions</h2>
            {columns.length === 0 ? (
              <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                This role has no configurable management permissions. Personal
                employee features are available automatically.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[850px] text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50">
                      <th scope="col" className="p-3 text-left">
                        Module
                      </th>
                      {columns.map((action) => (
                        <th
                          key={action}
                          scope="col"
                          className="px-3 py-2 text-center"
                        >
                          {action.replaceAll("_", " ")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(capabilities)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([module, allowed]) => (
                        <tr key={module} className="border-b hover:bg-slate-50">
                          <th scope="row" className="p-3 text-left">
                            <div className="font-medium">
                              {module.replaceAll("_", " ")}
                            </div>
                            <button
                              type="button"
                              disabled={saving}
                              className="text-xs text-indigo-600"
                              onClick={() =>
                                void save({
                                  ...config,
                                  overrides: {
                                    ...config.overrides,
                                    ...Object.fromEntries(
                                      allowed.map((action) => [
                                        `${module}.${action}`,
                                        "ALLOW" as const,
                                      ]),
                                    ),
                                  },
                                })
                              }
                            >
                              Allow All
                            </button>
                          </th>
                          {columns.map((action) => {
                            const key = `${module}.${action}`;
                            return (
                              <td key={action} className="p-2 text-center">
                                {allowed.includes(action) ? (
                                  <input
                                    type="checkbox"
                                    aria-label={`${module.replaceAll("_", " ")} ${action.replaceAll("_", " ")}`}
                                    className="h-4 w-4 accent-indigo-600"
                                    checked={config.overrides[key] === "ALLOW"}
                                    disabled={saving}
                                    onChange={(event) =>
                                      void save({
                                        ...config,
                                        overrides: {
                                          ...config.overrides,
                                          [key]: event.target.checked
                                            ? "ALLOW"
                                            : "DENY",
                                        },
                                      })
                                    }
                                  />
                                ) : (
                                  <span
                                    className="text-slate-400"
                                    aria-label="Unavailable"
                                  >
                                    —
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
