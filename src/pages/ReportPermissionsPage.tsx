import { useEffect, useState } from "react";
import {
  reportAccessService,
  type CompanyRole,
  type RoleSetting,
  type UserOption,
  type UserSetting,
} from "../services/reportAccessService";
import type { ReportType } from "../services/reportService";

const reports: ReportType[] = [
  "PROJECTS",
  "ISSUES",
  "WORK_TIME",
  "EMPLOYEES",
  "EMPLOYEE_PERSONAL",
  "EMPLOYEE_ADDRESS",
  "EMPLOYEE_BANK",
  "EMPLOYEE_STATUTORY",
  "EMPLOYEE_PROJECT",
  "EMPLOYEE_SALARY",
  "EMPLOYEE_INSURANCE",
  "EMPLOYEE_DOCUMENT",
  "EMPLOYEE_EMERGENCY",

  "ATTENDANCE",
  "LEAVE",
  "HOLIDAYS",
  "OPTIONAL_HOLIDAYS",
  "PAYROLL",
  "SHIFTS",
  "ASSETS",
  "PERFORMANCE",
  "LOANS",
  "REIMBURSEMENTS",
];

const roles: { code: CompanyRole; label: string }[] = [
  { code: "HR", label: "HR" },
  { code: "MANAGER", label: "Manager" },
  { code: "EMPLOYEE", label: "Employee" },
];

const reportName = (report: ReportType) => report.replaceAll("_", " ");
const formStyle =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

export default function ReportPermissionsPage() {
  const [mode, setMode] = useState<"roles" | "users">("roles");
  const [roleSettings, setRoleSettings] = useState<RoleSetting[]>([]);
  const [userSettings, setUserSettings] = useState<UserSetting[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserOption | null>(null);
  const [loadingUser, setLoadingUser] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const userId = selectedUser?.id;
  const employeeOptions =
    selectedUser && !users.some((user) => user.id === selectedUser.id)
      ? [selectedUser, ...users]
      : users;

  useEffect(() => {
    let active = true;
    reportAccessService
      .roles()
      .then((data) => {
        if (active) setRoleSettings(data);
      })
      .catch(() => {
        if (active) setError("Could not load report role policies.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (mode !== "users") return;

    let active = true;
    reportAccessService
      .users(search)
      .then((data) => {
        if (active) setUsers(data);
      })
      .catch(() => {
        if (active) setError("Could not load company employees.");
      });
    return () => {
      active = false;
    };
  }, [search, mode]);

  useEffect(() => {
    if (mode !== "users" || !userId) return;

    let active = true;
    setLoadingUser(true);
    reportAccessService
      .userSettings(userId)
      .then((data) => {
        if (active) setUserSettings(data);
      })
      .catch(() => {
        if (active) setError("Could not load employee report permissions.");
      })
      .finally(() => {
        if (active) setLoadingUser(false);
      });
    return () => {
      active = false;
    };
  }, [userId, mode]);

  function selectMode(next: "roles" | "users") {
    setMode(next);
    setError("");
    setMessage("");
  }

  function selectEmployee(id: number) {
    setSelectedUser(employeeOptions.find((user) => user.id === id) ?? null);
    setUserSettings([]);
    setLoadingUser(Boolean(id));
    setError("");
    setMessage("");
  }

  async function updateRole(
    role: CompanyRole,
    report: ReportType,
    view: boolean,
    download: boolean,
  ) {
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const saved = await reportAccessService.saveRole(
        role,
        report,
        view,
        download,
      );
      setRoleSettings((current) =>
        current.map((setting) =>
          setting.role === role && setting.report === report ? saved : setting,
        ),
      );
      setMessage(`Updated ${role} permissions for ${reportName(report)}.`);
    } catch {
      setError("Could not save role permissions. Try the change again.");
    } finally {
      setSaving(false);
    }
  }

  async function updateUser(
    report: ReportType,
    view: boolean,
    download: boolean,
  ) {
    if (!userId || saving || loadingUser) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const saved = await reportAccessService.saveUser(
        userId,
        report,
        view ? "ALLOW" : "DENY",
        download ? "ALLOW" : "DENY",
      );
      setUserSettings((current) =>
        current.map((setting) => (setting.report === report ? saved : setting)),
      );
      setMessage(`Updated employee permissions for ${reportName(report)}.`);
    } catch {
      setError(
        "Could not save employee report permissions. Try the change again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">
          Report Access Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Checkbox changes save automatically. Download requires View.
        </p>
      </header>

      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={mode === "roles"}
          disabled={saving}
          className={`${formStyle} ${mode === "roles" ? "bg-violet-100" : ""}`}
          onClick={() => selectMode("roles")}
        >
          Role defaults
        </button>
        <button
          type="button"
          aria-pressed={mode === "users"}
          disabled={saving}
          className={`${formStyle} ${mode === "users" ? "bg-violet-100" : ""}`}
          onClick={() => selectMode("users")}
        >
          Individual employees
        </button>
      </div>

      {mode === "users" && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Search company users
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={`mt-1 block ${formStyle}`}
              placeholder="Name or email"
            />
          </label>
          <label className="text-sm">
            Select employee
            <select
              disabled={saving}
              value={userId ?? ""}
              onChange={(event) => selectEmployee(Number(event.target.value))}
              className={`mt-1 block ${formStyle}`}
            >
              <option value="">Choose user</option>
              {employeeOptions.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.role})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {saving && (
        <p role="status" className="text-sm">
          Saving permissions…
        </p>
      )}
      {mode === "users" && loadingUser && (
        <p role="status" className="text-sm">
          Loading employee permissions…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="min-w-full divide-y text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th
                scope="col"
                className="px-4 py-3"
                rowSpan={mode === "roles" ? 2 : 1}
              >
                Report
              </th>
              {mode === "roles" ? (
                roles.map((role) => (
                  <th
                    key={role.code}
                    scope="colgroup"
                    colSpan={2}
                    className="border-l px-4 py-3 text-center"
                  >
                    {role.label}
                  </th>
                ))
              ) : (
                <PermissionColumns />
              )}
            </tr>
            {mode === "roles" && (
              <tr>
                {roles.map((role) => (
                  <PermissionColumns key={role.code} />
                ))}
              </tr>
            )}
          </thead>

          <tbody className="divide-y">
            {mode === "roles" &&
              reports.map((report) => (
                <tr key={report} className="hover:bg-slate-50">
                  <th scope="row" className="px-4 py-3 text-left font-medium">
                    {reportName(report)}
                  </th>
                  {roles.map((role) => {
                    const setting = roleSettings.find(
                      (item) =>
                        item.role === role.code && item.report === report,
                    );
                    return (
                      <PermissionCells
                        key={role.code}
                        label={`${reportName(report)} · ${role.label}`}
                        view={setting?.view ?? false}
                        download={setting?.export ?? false}
                        disabled={saving || !setting}
                        onChange={(view, download) =>
                          void updateRole(role.code, report, view, download)
                        }
                      />
                    );
                  })}
                </tr>
              ))}

            {mode === "users" &&
              selectedUser &&
              reports.map((report) => {
                const setting = userSettings.find(
                  (item) => item.report === report,
                );
                const roleDefault = roleSettings.find(
                  (item) =>
                    item.role === selectedUser.role && item.report === report,
                );
                const view =
                  setting?.viewDecision === "ALLOW" ||
                  (setting?.viewDecision === "INHERIT" && !!roleDefault?.view);
                const download =
                  view &&
                  (setting?.exportDecision === "ALLOW" ||
                    (setting?.exportDecision === "INHERIT" &&
                      !!roleDefault?.export));
                return (
                  <tr key={report} className="hover:bg-slate-50">
                    <th scope="row" className="px-4 py-3 text-left font-medium">
                      {reportName(report)}
                    </th>
                    <PermissionCells
                      label={reportName(report)}
                      view={view}
                      download={download}
                      disabled={
                        saving || loadingUser || !setting || !roleDefault
                      }
                      onChange={(nextView, nextDownload) =>
                        void updateUser(report, nextView, nextDownload)
                      }
                    />
                  </tr>
                );
              })}
          </tbody>
        </table>

        {mode === "users" && !selectedUser && (
          <p className="p-4 text-sm text-slate-500">
            Select a company employee.
          </p>
        )}
      </div>
    </div>
  );
}

function PermissionColumns() {
  return (
    <>
      <th scope="col" className="border-l px-3 py-2 text-center">
        View
      </th>
      <th scope="col" className="px-3 py-2 text-center">
        Download
      </th>
    </>
  );
}

function PermissionCells({
  label,
  view,
  download,
  disabled,
  onChange,
}: {
  label: string;
  view: boolean;
  download: boolean;
  disabled: boolean;
  onChange: (view: boolean, download: boolean) => void;
}) {
  return (
    <>
      <td className="border-l p-3 text-center">
        <input
          type="checkbox"
          aria-label={`${label} View`}
          checked={view}
          disabled={disabled}
          onChange={(event) => {
            const checked = event.target.checked;
            onChange(checked, checked && download);
          }}
        />
      </td>
      <td className="p-3 text-center">
        <input
          type="checkbox"
          aria-label={`${label} Download`}
          checked={download}
          disabled={disabled}
          onChange={(event) => {
            const checked = event.target.checked;
            onChange(checked || view, checked);
          }}
        />
      </td>
    </>
  );
}
