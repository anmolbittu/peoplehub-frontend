import { useEffect, useMemo, useState } from "react";
import {
  userPermissionsService,
  type PermissionConfiguration,
  type Scope,
} from "../services/userPermissionsService";

import { applicationRoleService } from "../services/applicationRoleService";

type Role = "ALL" | "HR" | "MANAGER" | "EMPLOYEE";

const standardActions = ["VIEW", "CREATE", "EDIT", "DELETE", "APPROVE"];
const blank = (): PermissionConfiguration => ({ scope: "OWN", overrides: {} });
const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:bg-slate-900 dark:border-slate-700";

export default function UserPermissionsPage({ selectedUserId, onDirtyChange }: {selectedUserId?:number; onDirtyChange?: (dirty:boolean)=>void} = {}) {
  const [options, setOptions] = useState<
    Awaited<ReturnType<typeof userPermissionsService.getOptions>>
  >({ employees: [], departments: [], designations: [] });
  const [search, setSearch] = useState("");
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [designationSearch, setDesignationSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [role, setRole] = useState<Role>("ALL");
  const [userId, setUserId] = useState(selectedUserId ? String(selectedUserId) : "");
  const [config, setConfig] = useState<PermissionConfiguration>(blank());
  const [capabilities, setCapabilities] = useState<Record<string, string[]>>(
    {},
  );
  const [roleDefaults, setRoleDefaults] = useState<Set<string>>(new Set());
  const [roleBlocked, setRoleBlocked] = useState<Set<string>>(new Set());
  const [moduleSearch,setModuleSearch]=useState("");
  const [dirty,setDirty]=useState(false);
  useEffect(()=>{onDirtyChange?.(dirty);},[dirty,onDirtyChange]);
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
      applicationRoleService.builtIn(),
    ])
      .then(([data, roleCapabilities, builtIns]) => {
        if (cancelled) return;

        const builtIn = builtIns.find(r => r.code === selectedRole);
        if (!builtIn) throw new Error("Role configuration unavailable");
        const blocked = new Set<string>();
        const editable = Object.fromEntries(Object.entries(roleCapabilities).filter(([module]) => module !== "EMPLOYEE_LEVELS"));
        const defaults = new Set(builtIn.permissions);
        setRoleDefaults(defaults);
        setRoleBlocked(blocked);
        const overrides = { ...data.overrides };
        const scope =
          selectedRole === "EMPLOYEE"
            ? "OWN"
            : selectedRole === "MANAGER" &&
                !["OWN", "TEAM"].includes(data.scope)
              ? "TEAM"
              : data.scope;

        setConfig({ ...data, scope, overrides });
        setDirty(false);
        setCapabilities(editable);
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
    if (dirty && !window.confirm("Discard unsaved permission changes?")) return;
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
      setDirty(false);
      setMessage("Permissions saved");
    } catch {
      setError("Could not save permissions. Try the change again.");
    } finally {
      setSaving(false);
    }
  }

  const shown = Object.entries(capabilities).filter(([m,a]) => `${m} ${a.join(" ")}`.toLowerCase().includes(moduleSearch.toLowerCase()));
  const shownCodes = shown.flatMap(([m, actions]) => actions.map(a => `${m}.${a}`)).filter(code => !roleBlocked.has(code));
  function checked(code: string) { return config.overrides[code] !== "DENY" && (config.overrides[code] === "ALLOW" || roleDefaults.has(code)); }
  function setChecked(codes: string[], enabled: boolean) {
    setConfig(old => { const overrides = {...old.overrides}; for (const code of codes) { if(roleBlocked.has(code)) continue; if (enabled === roleDefaults.has(code)) delete overrides[code]; else overrides[code] = enabled ? "ALLOW" : "DENY"; } return {...old, overrides}; });
    setDirty(true); setMessage("");
  }
  function resetRole() { setConfig(old => {const overrides = {...old.overrides}; Object.entries(capabilities).forEach(([m,actions])=>actions.forEach(a=>delete overrides[`${m}.${a}`]));return {...old,overrides};});setDirty(true);setMessage(""); }
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div>
          <h1 className="text-xl font-bold">User Permissions</h1>
          <p className="text-sm text-slate-500">
            Tick to enable a permission, untick to restrict it. Additional grants are staged except enabled migrated modules. Actual access also depends on enabled modules and data scope.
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

      {selectedUserId==null&&<section className="card p-4">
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
      </section>}
      {selectedUserId!=null&&!selected&&!loading&&<p className="text-sm text-slate-500">No editable existing-role account matches this membership.</p>}

      {loading && <p role="status">Loading permissions…</p>}

      {selected && loaded && (
        <>
          <section className="card p-4">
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
                    (setConfig({ ...config, scope: event.target.value as Scope }),setDirty(true))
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

          <section className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Module Permissions</h2><button type="button" className="btn-primary" disabled={!dirty||saving} onClick={()=>void save(config)}>{saving?"Saving…":"Save permissions"}</button></div>
            <input className="input mt-3" value={moduleSearch} onChange={e=>setModuleSearch(e.target.value)} placeholder="Search modules or actions…"/>
            <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn-secondary" disabled={saving||!shownCodes.length} onClick={()=>setChecked(shownCodes,true)}>Select shown</button><button type="button" className="btn-secondary" disabled={saving||!shownCodes.length} onClick={()=>setChecked(shownCodes,false)}>Clear shown</button><button type="button" className="btn-secondary" disabled={saving} onClick={resetRole}>Reset to role defaults</button></div>
            {columns.length === 0 ? (
              <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                This role has no configurable management permissions. Personal
                employee features are available automatically.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[850px] text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 dark:bg-slate-800">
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
                      .filter(([m,a])=>`${m} ${a.join(" ")}`.toLowerCase().includes(moduleSearch.toLowerCase())).sort(([a], [b]) => a.localeCompare(b))
                      .map(([module, allowed]) => (
                        <tr key={module} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <th scope="row" className="p-3 text-left">
                            <div className="font-medium">
                              {module.replaceAll("_", " ")}
                            </div>
                            <button type="button" className="text-xs text-indigo-600" disabled={saving} onClick={()=>setChecked(allowed.map(a=>`${module}.${a}`),true)}>Select module</button>
                          </th>
                          {columns.map((action) => {
                            const key = `${module}.${action}`;
                            return (
                              <td key={action} className="p-2 text-center">
                                {allowed.includes(action) ? (
                                  <input type="checkbox" className="h-4 w-4 accent-violet-600" aria-label={`${module} ${action}`} title={roleBlocked.has(key)?"Disabled by role configuration":undefined} checked={checked(key)} disabled={saving||roleBlocked.has(key)} onChange={e=>setChecked([key],e.target.checked)}/>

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
