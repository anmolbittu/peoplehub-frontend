import {
  Mail,
  Phone,
  Search,
  UsersRound,
  BriefcaseBusiness,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { apiErrorMessage } from "../services/api";
import { teamService } from "../services/teamService";
import type { MyTeamMember } from "../types";

export default function MyTeamPage() {
  const [members, setMembers] = useState<MyTeamMember[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setMembers(await teamService.myMembers());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((member) =>
      [
        member.employeeCode,
        member.employeeName,
        member.departmentName,
        member.designationName,
        ...member.teams,
        ...member.projects,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [members, search]);

  return (
    <>
      <PageHeader
        title="My Team"
        description="People who share an active team or project with you. Only professional directory information is shown."
      />

      <ErrorAlert message={error} />

      <div className="card mb-5 p-4">
        <div className="relative max-w-xl">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            className="input pl-10"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, code, department, designation, team or project..."
          />
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading your team..." />
      ) : visible.length === 0 ? (
        <div className="card p-6">
          <EmptyState
            title="No team members found"
            description="You are not currently sharing an active team/project with another employee, or no one matches the search."
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((member) => (
            <article key={member.employeeId} className="card p-5">
              <div className="flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-sm font-black text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                  {initials(member.employeeName)}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-black">{member.employeeName}</h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {member.employeeCode}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-violet-600 dark:text-violet-300">
                    {member.designationName ?? "Designation not set"}
                  </p>
                </div>
              </div>

              <dl className="mt-4 space-y-2 text-sm">
                <Row label="Department" value={member.departmentName ?? "—"} />
                <Row
                  label="Level"
                  value={
                    [member.levelCode, member.levelName]
                      .filter(Boolean)
                      .join(" · ") || "—"
                  }
                />
              </dl>

              {member.teams.length > 0 && (
                <div className="mt-4 rounded-2xl bg-slate-50 p-3 dark:bg-slate-900">
                  <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-500">
                    <UsersRound size={14} /> Shared team
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {member.teams.join(", ")}
                  </p>
                </div>
              )}

              {member.projects.length > 0 && (
                <div className="mt-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-900">
                  <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-500">
                    <BriefcaseBusiness size={14} /> Shared project
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {member.projects.join(", ")}
                  </p>
                </div>
              )}

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
                {member.officialEmail && (
                  <a
                    className="flex items-center gap-2 font-semibold text-violet-600 hover:underline"
                    href={`mailto:${member.officialEmail}`}
                  >
                    <Mail size={15} /> {member.officialEmail}
                  </a>
                )}
                {member.phone && (
                  <a
                    className="flex items-center gap-2 font-semibold text-slate-600 hover:underline dark:text-slate-300"
                    href={`tel:${member.phone}`}
                  >
                    <Phone size={15} /> {member.phone}
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-bold">{value}</dd>
    </div>
  );
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "TM"
  );
}
