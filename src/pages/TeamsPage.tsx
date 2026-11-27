import {
  Crown,
  Edit3,
  Filter,
  Layers3,
  Plus,
  Power,
  Search,
  Trash2,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActionDialog } from "../components/ActionDialog";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { designationService } from "../services/designationService";
import { employeeLevelService } from "../services/employeeLevelService";
import { employeeService } from "../services/employeeService";
import { teamService } from "../services/teamService";
import type {
  Department,
  Designation,
  Employee,
  EmployeeLevel,
  ManagerOption,
  Team,
  TeamMemberCandidate,
} from "../types";
import { shortDate } from "../utils/format";

const today = new Date().toISOString().slice(0, 10);

type PendingTeamMember = {
  candidate: TeamMemberCandidate;
  teamRole: string;
};

export default function TeamsPage() {
  const { user } = useAuth();

  const canManage = ["ADMIN", "HR", "MANAGER"].includes(user?.role ?? "");
  const canChooseManager = user?.role === "ADMIN" || user?.role === "HR";

  const [teams, setTeams] = useState<Team[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [levels, setLevels] = useState<EmployeeLevel[]>([]);
  const [managerOptions, setManagerOptions] = useState<ManagerOption[]>([]);
  const [myProfile, setMyProfile] = useState<Employee | null>(null);

  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // --------------------------------------------------------------------------
  // One-page Create Team form
  // --------------------------------------------------------------------------
  const [teamCode, setTeamCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [description, setDescription] = useState("");
  const [primaryDepartmentId, setPrimaryDepartmentId] = useState<number | null>(
    null,
  );
  const [teamDepartmentIds, setTeamDepartmentIds] = useState<number[]>([]);
  const [managerId, setManagerId] = useState<number | null>(null);

  const [setupSearch, setSetupSearch] = useState("");
  const [setupDesignationId, setSetupDesignationId] = useState<number | null>(
    null,
  );
  const [setupLevelId, setSetupLevelId] = useState<number | null>(null);
  const [setupCandidates, setSetupCandidates] = useState<TeamMemberCandidate[]>(
    [],
  );
  const [setupSelectedEmployeeIds, setSetupSelectedEmployeeIds] = useState<
    number[]
  >([]);
  const [setupTeamRole, setSetupTeamRole] = useState("MEMBER");
  const [pendingMembers, setPendingMembers] = useState<PendingTeamMember[]>([]);
  const [setupCandidateLoading, setSetupCandidateLoading] = useState(false);

  // --------------------------------------------------------------------------
  // Existing-team member management
  // --------------------------------------------------------------------------
  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidateDesignationId, setCandidateDesignationId] = useState<
    number | null
  >(null);
  const [candidateLevelId, setCandidateLevelId] = useState<number | null>(null);
  const [candidates, setCandidates] = useState<TeamMemberCandidate[]>([]);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<number[]>(
    [],
  );
  const [teamRole, setTeamRole] = useState("MEMBER");
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{
    teamId: number;
    employeeId: number;
    employeeName: string;
  } | null>(null);

  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [teamAction, setTeamAction] = useState<{
    type: "DELETE" | "STATUS";
    team: Team;
  } | null>(null);

  const loadTeams = useCallback(async () => {
    const data = await teamService.list();
    setTeams(data);
    setSelectedTeamId((current) =>
      current && data.some((team) => team.id === current)
        ? current
        : (data[0]?.id ?? null),
    );
  }, []);

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        teamData,
        departmentData,
        designationData,
        levelData,
        managerData,
      ] = await Promise.all([
        teamService.list(),
        departmentService.list(),
        designationService.list(),
        employeeLevelService.active(),
        employeeService.managers(),
      ]);

      setTeams(teamData);
      setDepartments(departmentData.filter((item) => item.status === "ACTIVE"));
      setDesignations(
        designationData.filter((item) => item.status === "ACTIVE"),
      );
      setLevels(levelData.filter((item) => item.status === "ACTIVE"));
      setManagerOptions(managerData);
      setSelectedTeamId(teamData[0]?.id ?? null);

      if (user?.role === "MANAGER") {
        const profile = await employeeService.me();
        setMyProfile(profile);

        const allowed =
          profile.managedDepartments?.map((item) => item.departmentId) ?? [];
        const fallback = profile.employment?.departmentId
          ? [profile.employment.departmentId]
          : [];
        const scopes = allowed.length ? allowed : fallback;

        setPrimaryDepartmentId(scopes[0] ?? null);
        setTeamDepartmentIds(scopes[0] ? [scopes[0]] : []);
        setManagerId(profile.id);
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const managerDepartmentIds = useMemo(() => {
    if (user?.role !== "MANAGER") return departments.map((item) => item.id);

    const configured =
      myProfile?.managedDepartments?.map((item) => item.departmentId) ?? [];
    if (configured.length) return configured;

    return myProfile?.employment?.departmentId
      ? [myProfile.employment.departmentId]
      : [];
  }, [departments, myProfile, user?.role]);

  const createDepartmentOptions = useMemo(
    () =>
      departments.filter((department) =>
        user?.role === "MANAGER"
          ? managerDepartmentIds.includes(department.id)
          : true,
      ),
    [departments, managerDepartmentIds, user?.role],
  );

  const selectedCreateDepartmentIds = useMemo(() => {
    const ids = new Set(teamDepartmentIds);
    if (primaryDepartmentId) ids.add(primaryDepartmentId);
    return Array.from(ids);
  }, [primaryDepartmentId, teamDepartmentIds]);

  const createManagerOptions = useMemo(() => {
    if (!primaryDepartmentId) return [];

    return managerOptions.filter((manager) => {
      if (manager.applicationRole !== "MANAGER") {
        return false;
      }

      const scopes = new Set(
        manager.managedDepartments?.map((item) => item.departmentId) ??
          (manager.departmentId ? [manager.departmentId] : []),
      );

      return selectedCreateDepartmentIds.every((departmentId) =>
        scopes.has(departmentId),
      );
    });
  }, [managerOptions, primaryDepartmentId, selectedCreateDepartmentIds]);

  useEffect(() => {
    if (
      canChooseManager &&
      managerId &&
      !createManagerOptions.some((manager) => manager.id === managerId)
    ) {
      setManagerId(null);
    }
  }, [canChooseManager, createManagerOptions, managerId]);

  const setupDesignations = useMemo(
    () =>
      designations.filter(
        (item) =>
          item.departmentId &&
          selectedCreateDepartmentIds.includes(item.departmentId),
      ),
    [designations, selectedCreateDepartmentIds],
  );

  const setupLevels = useMemo(() => {
    if (!setupDesignationId) return levels;
    const designation = designations.find(
      (item) => item.id === setupDesignationId,
    );
    if (!designation) return levels;

    return levels.filter(
      (level) =>
        (designation.minimumLevelRank == null ||
          level.rankOrder >= designation.minimumLevelRank) &&
        (designation.maximumLevelRank == null ||
          level.rankOrder <= designation.maximumLevelRank),
    );
  }, [designations, levels, setupDesignationId]);

  useEffect(() => {
    if (!canManage || selectedCreateDepartmentIds.length === 0) {
      setSetupCandidates([]);
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setSetupCandidateLoading(true);
      try {
        const data = await teamService.setupCandidates({
          departmentIds: selectedCreateDepartmentIds,
          search: setupSearch,
          designationId: setupDesignationId,
          levelId: setupLevelId,
        });

        if (!active) return;

        const selectedIds = new Set(
          pendingMembers.map((item) => item.candidate.employeeId),
        );
        setSetupCandidates(
          data.filter((item) => !selectedIds.has(item.employeeId)),
        );
      } catch (exception) {
        if (active) setError(apiErrorMessage(exception));
      } finally {
        if (active) setSetupCandidateLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    canManage,
    pendingMembers,
    selectedCreateDepartmentIds,
    setupDesignationId,
    setupLevelId,
    setupSearch,
  ]);

  const toggleSetupCandidate = (employeeId: number) => {
    setSetupSelectedEmployeeIds((current) =>
      current.includes(employeeId)
        ? current.filter((id) => id !== employeeId)
        : [...current, employeeId],
    );
  };

  const addPendingMembers = () => {
    if (setupSelectedEmployeeIds.length === 0) return;

    const selected = setupCandidates.filter((candidate) =>
      setupSelectedEmployeeIds.includes(candidate.employeeId),
    );

    if (
      setupTeamRole === "LEAD" &&
      selected.some((candidate) => (candidate.levelRank ?? -1) < 4)
    ) {
      setError("Every selected Team Lead must be employee level L4 or above.");
      return;
    }

    setPendingMembers((current) => {
      const existing = new Set(
        current.map((item) => item.candidate.employeeId),
      );
      return [
        ...current,
        ...selected
          .filter((candidate) => !existing.has(candidate.employeeId))
          .map((candidate) => ({
            candidate,
            teamRole: setupTeamRole,
          })),
      ];
    });

    setSetupSelectedEmployeeIds([]);
    setSetupTeamRole("MEMBER");
    setError("");
  };

  const resetTeamForm = () => {
    setEditingTeamId(null);
    setTeamCode("");
    setTeamName("");
    setDescription("");
    setPendingMembers([]);
    setSetupSelectedEmployeeIds([]);
    setSetupSearch("");
    setSetupDesignationId(null);
    setSetupLevelId(null);

    if (canChooseManager) {
      setPrimaryDepartmentId(null);
      setTeamDepartmentIds([]);
      setManagerId(null);
    } else {
      const first = managerDepartmentIds[0] ?? null;
      setPrimaryDepartmentId(first);
      setTeamDepartmentIds(first ? [first] : []);
      setManagerId(myProfile?.id ?? null);
    }
  };

  const startEditTeam = (team: Team) => {
    setEditingTeamId(team.id);
    setTeamCode(team.teamCode);
    setTeamName(team.teamName);
    setDescription(team.description ?? "");
    setPrimaryDepartmentId(team.departmentId ?? null);
    setTeamDepartmentIds(
      team.departments?.length
        ? team.departments.map((department) => department.departmentId)
        : team.departmentId
          ? [team.departmentId]
          : [],
    );
    setManagerId(team.managerId ?? null);
    setPendingMembers([]);
    setSetupSelectedEmployeeIds([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const createTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!primaryDepartmentId) {
      setError("Select a primary department.");
      return;
    }

    if (canChooseManager && !managerId) {
      setError("Select a team manager.");
      return;
    }

    setSaving(true);
    try {
      if (editingTeamId) {
        await teamService.update(editingTeamId, {
          teamCode: teamCode.trim(),
          teamName: teamName.trim(),
          description: description.trim() || undefined,
          departmentId: primaryDepartmentId,
          departmentIds: selectedCreateDepartmentIds,
          managerId: canChooseManager
            ? managerId
            : (myProfile?.id ?? managerId),
        });
      } else {
        await teamService.create({
          teamCode: teamCode.trim(),
          teamName: teamName.trim(),
          description: description.trim() || undefined,
          departmentId: primaryDepartmentId,
          departmentIds: selectedCreateDepartmentIds,
          managerId: canChooseManager
            ? managerId
            : (myProfile?.id ?? managerId),
          status: "ACTIVE",
          initialMembers: pendingMembers.map((item) => ({
            employeeId: item.candidate.employeeId,
            teamRole: item.teamRole,
            joinedDate: today,
          })),
        });
      }

      resetTeamForm();
      await loadTeams();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const selectedTeam = teams.find((team) => team.id === selectedTeamId) ?? null;
  const canManageSelected =
    !!selectedTeam &&
    (user?.role === "ADMIN" ||
      user?.role === "HR" ||
      (user?.role === "MANAGER" && selectedTeam.managerId === user.employeeId));

  const existingTeamDepartmentIds = useMemo(
    () =>
      selectedTeam?.departments?.length
        ? selectedTeam.departments.map((item) => item.departmentId)
        : selectedTeam?.departmentId
          ? [selectedTeam.departmentId]
          : [],
    [selectedTeam],
  );

  const existingDesignations = useMemo(
    () =>
      designations.filter(
        (item) =>
          item.departmentId &&
          existingTeamDepartmentIds.includes(item.departmentId),
      ),
    [designations, existingTeamDepartmentIds],
  );

  const existingLevels = useMemo(() => {
    if (!candidateDesignationId) return levels;
    const designation = designations.find(
      (item) => item.id === candidateDesignationId,
    );
    if (!designation) return levels;
    return levels.filter(
      (level) =>
        (designation.minimumLevelRank == null ||
          level.rankOrder >= designation.minimumLevelRank) &&
        (designation.maximumLevelRank == null ||
          level.rankOrder <= designation.maximumLevelRank),
    );
  }, [candidateDesignationId, designations, levels]);

  useEffect(() => {
    setCandidateSearch("");
    setCandidateDesignationId(null);
    setCandidateLevelId(null);
    setSelectedCandidateIds([]);
  }, [selectedTeamId]);

  useEffect(() => {
    if (!selectedTeamId || !canManageSelected) {
      setCandidates([]);
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setCandidateLoading(true);
      try {
        const data = await teamService.candidates(selectedTeamId, {
          search: candidateSearch,
          designationId: candidateDesignationId,
          levelId: candidateLevelId,
        });
        if (active) setCandidates(data);
      } catch (exception) {
        if (active) setError(apiErrorMessage(exception));
      } finally {
        if (active) setCandidateLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    canManageSelected,
    candidateDesignationId,
    candidateLevelId,
    candidateSearch,
    selectedTeamId,
  ]);

  const addMembers = async () => {
    if (!selectedTeamId || selectedCandidateIds.length === 0) return;

    const selected = candidates.filter((candidate) =>
      selectedCandidateIds.includes(candidate.employeeId),
    );

    if (
      teamRole === "LEAD" &&
      selected.some((candidate) => (candidate.levelRank ?? -1) < 4)
    ) {
      setError("Every selected Team Lead must be employee level L4 or above.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await teamService.addMembers(
        selectedTeamId,
        selected.map((candidate) => ({
          employeeId: candidate.employeeId,
          teamRole,
          joinedDate: today,
        })),
      );
      setSelectedCandidateIds([]);
      setTeamRole("MEMBER");
      await loadTeams();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const confirmTeamAction = async () => {
    if (!teamAction) return;

    setSaving(true);
    setError("");
    try {
      if (teamAction.type === "DELETE") {
        await teamService.remove(teamAction.team.id);
      } else {
        await teamService.updateStatus(
          teamAction.team.id,
          teamAction.team.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        );
      }

      setTeamAction(null);
      if (editingTeamId === teamAction.team.id) {
        resetTeamForm();
      }
      await loadTeams();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;

    setSaving(true);
    setError("");
    try {
      await teamService.removeMember(
        removeTarget.teamId,
        removeTarget.employeeId,
      );
      setRemoveTarget(null);
      await loadTeams();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const filteredTeams = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return teams;

    return teams.filter(
      (team) =>
        team.teamCode.toLowerCase().includes(needle) ||
        team.teamName.toLowerCase().includes(needle) ||
        (team.managerName ?? "").toLowerCase().includes(needle) ||
        team.departments?.some((item) =>
          item.departmentName.toLowerCase().includes(needle),
        ),
    );
  }, [search, teams]);

  if (loading) return <LoadingBlock label="Loading teams…" />;

  return (
    <div className="page-shell">
      <PageHeader
        title="Teams"
        description="Create cross-functional teams in one form: departments, manager, employees, levels and team roles."
      />

      <ErrorAlert message={error} />

      {canManage && (
        <form onSubmit={createTeam} className="card mb-6 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="phase3-icon">
              <UsersRound size={19} />
            </div>
            <div>
              <h2 className="section-title">
                {editingTeamId ? "Edit team" : "Create team"}
              </h2>
              <p className="text-sm text-slate-500">
                {editingTeamId
                  ? "Update the team structure. Existing members are managed below."
                  : "Everything is configured here before saving the team."}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Team code *">
              <input
                required
                className="input"
                value={teamCode}
                onChange={(event) => setTeamCode(event.target.value)}
                placeholder="DEV-01"
              />
            </Field>

            <Field label="Team name *">
              <input
                required
                className="input"
                value={teamName}
                onChange={(event) => setTeamName(event.target.value)}
                placeholder="Java Development Team"
              />
            </Field>

            <Field label="Primary department *">
              <select
                required
                className="select"
                value={primaryDepartmentId ?? ""}
                onChange={(event) => {
                  const next = event.target.value
                    ? Number(event.target.value)
                    : null;
                  setPrimaryDepartmentId(next);
                  if (next) {
                    setTeamDepartmentIds((current) =>
                      Array.from(new Set([...current, next])),
                    );
                  }
                  setManagerId(
                    user?.role === "MANAGER" ? (myProfile?.id ?? null) : null,
                  );
                  setPendingMembers([]);
                }}
              >
                <option value="">Select primary department</option>
                {createDepartmentOptions.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.departmentCode} - {department.departmentName}
                  </option>
                ))}
              </select>
            </Field>

            {canChooseManager ? (
              <Field label="Team manager *">
                <select
                  required
                  className="select"
                  value={managerId ?? ""}
                  disabled={!primaryDepartmentId}
                  onChange={(event) =>
                    setManagerId(
                      event.target.value ? Number(event.target.value) : null,
                    )
                  }
                >
                  <option value="">
                    {primaryDepartmentId
                      ? "Select manager"
                      : "Select department first"}
                  </option>
                  {createManagerOptions.map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.employeeCode} - {manager.fullName}
                      {manager.designationName
                        ? ` - ${manager.designationName}`
                        : ""}
                      {manager.levelCode ? ` - ${manager.levelCode}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field label="Team manager">
                <div className="input flex items-center gap-2 bg-slate-50 dark:bg-slate-800">
                  <Crown size={16} />
                  {myProfile?.fullName ?? "Logged-in manager"}
                </div>
              </Field>
            )}

            <Field label="Description" className="md:col-span-2">
              <input
                className="input"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional team purpose"
              />
            </Field>
          </div>

          <div className="mt-6 rounded-3xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Layers3 size={17} className="text-violet-600" />
              <h3 className="font-black text-slate-900 dark:text-white">
                Participating departments
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              An employee can be selected only from the departments included
              here. Managers see only departments assigned to their management
              scope.
            </p>

            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {createDepartmentOptions.map((department) => {
                const checked = selectedCreateDepartmentIds.includes(
                  department.id,
                );
                const primary = primaryDepartmentId === department.id;

                return (
                  <label
                    key={department.id}
                    className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700"
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={checked}
                      disabled={primary}
                      onChange={(event) => {
                        setTeamDepartmentIds((current) => {
                          const ids = new Set(current);
                          if (event.target.checked) ids.add(department.id);
                          else ids.delete(department.id);
                          if (primaryDepartmentId) ids.add(primaryDepartmentId);
                          return Array.from(ids);
                        });
                        setPendingMembers([]);
                      }}
                    />
                    <span>
                      <strong className="block text-sm text-slate-800 dark:text-white">
                        {department.departmentName}
                      </strong>
                      <span className="text-xs text-slate-500">
                        {primary
                          ? "Primary department"
                          : department.departmentCode}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {!editingTeamId && (
            <div className="mt-6 rounded-3xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <UserPlus size={17} className="text-violet-600" />
                <h3 className="font-black text-slate-900 dark:text-white">
                  Select initial team members
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Use the filters, tick multiple employees, choose a common role,
                then add them to the pending member list. You can change each
                person&apos;s role individually before creating the team.
              </p>

              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <div className="relative xl:col-span-2">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    className="input input-with-icon"
                    value={setupSearch}
                    onChange={(event) => setSetupSearch(event.target.value)}
                    placeholder="Search name, code, email..."
                    disabled={selectedCreateDepartmentIds.length === 0}
                  />
                </div>

                <select
                  className="select"
                  value={setupDesignationId ?? ""}
                  onChange={(event) => {
                    setSetupDesignationId(
                      event.target.value ? Number(event.target.value) : null,
                    );
                    setSetupLevelId(null);
                    setSetupSelectedEmployeeIds([]);
                  }}
                >
                  <option value="">All designations</option>
                  {setupDesignations.map((designation) => (
                    <option key={designation.id} value={designation.id}>
                      {designation.designationName}
                    </option>
                  ))}
                </select>

                <select
                  className="select"
                  value={setupLevelId ?? ""}
                  onChange={(event) => {
                    setSetupLevelId(
                      event.target.value ? Number(event.target.value) : null,
                    );
                    setSetupSelectedEmployeeIds([]);
                  }}
                >
                  <option value="">All levels</option>
                  {setupLevels.map((level) => (
                    <option key={level.id} value={level.id}>
                      {level.levelCode} - {level.levelName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                {setupCandidateLoading ? (
                  <p className="p-3 text-sm text-slate-500">
                    Loading eligible employees...
                  </p>
                ) : setupCandidates.length === 0 ? (
                  <p className="p-3 text-sm text-slate-500">
                    No eligible employees found for the selected departments and
                    filters.
                  </p>
                ) : (
                  <div className="grid gap-2 lg:grid-cols-2">
                    {setupCandidates.map((candidate) => {
                      const checked = setupSelectedEmployeeIds.includes(
                        candidate.employeeId,
                      );

                      return (
                        <label
                          key={candidate.employeeId}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            checked
                              ? "border-violet-300 bg-violet-50 dark:border-violet-700 dark:bg-violet-950/30"
                              : "border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={checked}
                            onChange={() =>
                              toggleSetupCandidate(candidate.employeeId)
                            }
                          />
                          <span className="min-w-0">
                            <strong className="block truncate text-sm text-slate-900 dark:text-white">
                              {candidate.employeeName}
                            </strong>
                            <span className="block text-xs text-slate-500">
                              {candidate.employeeCode}
                              {candidate.departmentName
                                ? ` · ${candidate.departmentName}`
                                : ""}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {candidate.designationName ?? "No designation"}
                              {candidate.levelCode
                                ? ` · ${candidate.levelCode} - ${candidate.levelName ?? ""}`
                                : ""}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-[220px_auto_1fr] sm:items-center">
                <select
                  className="select"
                  value={setupTeamRole}
                  onChange={(event) => setSetupTeamRole(event.target.value)}
                >
                  <option value="MEMBER">Member</option>
                  <option value="LEAD">Team Lead (L4+)</option>
                  <option value="COORDINATOR">Coordinator</option>
                </select>

                <button
                  type="button"
                  className="btn-secondary"
                  disabled={setupSelectedEmployeeIds.length === 0}
                  onClick={addPendingMembers}
                >
                  <Plus size={16} />
                  Add selected ({setupSelectedEmployeeIds.length})
                </button>

                <p className="text-xs text-slate-500 sm:text-right">
                  {pendingMembers.length} employee(s) ready to be added
                </p>
              </div>

              {pendingMembers.length > 0 && (
                <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                  <table className="table min-w-[780px]">
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Designation</th>
                        <th>Level</th>
                        <th>Team Role</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {pendingMembers.map((item) => (
                        <tr key={item.candidate.employeeId}>
                          <td>
                            <div className="font-bold">
                              {item.candidate.employeeName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {item.candidate.employeeCode}
                            </div>
                          </td>
                          <td>{item.candidate.departmentName ?? "-"}</td>
                          <td>{item.candidate.designationName ?? "-"}</td>
                          <td>
                            {item.candidate.levelCode
                              ? `${item.candidate.levelCode} - ${item.candidate.levelName ?? ""}`
                              : "-"}
                          </td>
                          <td>
                            <select
                              className="select min-w-36"
                              value={item.teamRole}
                              onChange={(event) => {
                                const role = event.target.value;
                                if (
                                  role === "LEAD" &&
                                  (item.candidate.levelRank ?? -1) < 4
                                ) {
                                  setError(
                                    "Team Lead must be level L4 or above.",
                                  );
                                  return;
                                }

                                setPendingMembers((current) =>
                                  current.map((row) =>
                                    row.candidate.employeeId ===
                                    item.candidate.employeeId
                                      ? { ...row, teamRole: role }
                                      : row,
                                  ),
                                );
                              }}
                            >
                              <option value="MEMBER">Member</option>
                              <option value="LEAD">Team Lead</option>
                              <option value="COORDINATOR">Coordinator</option>
                            </select>
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="icon-button text-rose-600"
                              onClick={() =>
                                setPendingMembers((current) =>
                                  current.filter(
                                    (row) =>
                                      row.candidate.employeeId !==
                                      item.candidate.employeeId,
                                  ),
                                )
                              }
                            >
                              <X size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button disabled={saving} className="btn-primary">
              {editingTeamId ? <Edit3 size={16} /> : <Plus size={16} />}
              {saving
                ? "Saving..."
                : editingTeamId
                  ? "Update team"
                  : `Create team${pendingMembers.length ? ` with ${pendingMembers.length} members` : ""}`}
            </button>

            {editingTeamId && (
              <button
                type="button"
                className="btn-secondary"
                disabled={saving}
                onClick={resetTeamForm}
              >
                <X size={16} /> Cancel edit
              </button>
            )}
          </div>
        </form>
      )}

      <div className="mb-5 flex max-w-md items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <Search size={17} className="text-slate-400" />
        <input
          className="min-h-11 w-full bg-transparent text-sm outline-none"
          placeholder="Search team, department or manager..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {filteredTeams.length === 0 ? (
        <EmptyState
          title="No teams found"
          description="Create a team or change the search filter."
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_460px]">
          <section className="grid gap-4 md:grid-cols-2">
            {filteredTeams.map((team) => (
              <button
                type="button"
                key={team.id}
                onClick={() => setSelectedTeamId(team.id)}
                className={`card p-5 text-left transition ${
                  selectedTeamId === team.id
                    ? "ring-2 ring-violet-300"
                    : "hover:-translate-y-0.5"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-violet-600">
                      {team.teamCode}
                    </p>
                    <h3 className="mt-1 text-lg font-black text-slate-900 dark:text-white">
                      {team.teamName}
                    </h3>
                    <p className="mt-2 text-sm text-slate-500">
                      Primary: {team.departmentName ?? "No department"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Manager: {team.managerName ?? "Not assigned"}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      team.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {team.status}
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Departments:{" "}
                  {team.departments
                    ?.map((item) => item.departmentName)
                    .join(", ") || "-"}
                </p>

                <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {team.description || "No description."}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="phase3-stat">
                    <span>Members</span>
                    <strong>{team.members.length}</strong>
                  </div>
                  <div className="phase3-stat">
                    <span>Active projects</span>
                    <strong>{team.activeProjectCount}</strong>
                  </div>
                </div>
              </button>
            ))}
          </section>

          <aside className="card h-fit p-5">
            <h2 className="section-title">Team members</h2>
            <p className="mt-1 text-sm text-slate-500">
              {selectedTeam
                ? `${selectedTeam.teamName} - ${selectedTeam.departments?.map((item) => item.departmentName).join(", ") || selectedTeam.departmentName || "No department"}`
                : "Select a team"}
            </p>

            {canManageSelected && selectedTeam && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => startEditTeam(selectedTeam)}
                >
                  <Edit3 size={15} /> Edit team
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    setTeamAction({ type: "STATUS", team: selectedTeam })
                  }
                >
                  <Power size={15} />
                  {selectedTeam.status === "ACTIVE" ? "Deactivate" : "Activate"}
                </button>

                <button
                  type="button"
                  className="btn-secondary text-rose-600"
                  onClick={() =>
                    setTeamAction({ type: "DELETE", team: selectedTeam })
                  }
                >
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            )}

            {canManageSelected &&
              selectedTeam &&
              selectedTeam.status === "ACTIVE" && (
                <div className="mt-5 space-y-4 rounded-3xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <div className="flex items-center gap-2 text-sm font-black text-slate-700 dark:text-slate-200">
                    <Filter size={16} className="text-violet-600" />
                    Add another employee
                  </div>

                  <div className="relative">
                    <Search
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      className="input input-with-icon"
                      value={candidateSearch}
                      onChange={(event) =>
                        setCandidateSearch(event.target.value)
                      }
                      placeholder="Name, code, email..."
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      className="select"
                      value={candidateDesignationId ?? ""}
                      onChange={(event) => {
                        setCandidateDesignationId(
                          event.target.value
                            ? Number(event.target.value)
                            : null,
                        );
                        setCandidateLevelId(null);
                      }}
                    >
                      <option value="">All designations</option>
                      {existingDesignations.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.designationName}
                        </option>
                      ))}
                    </select>

                    <select
                      className="select"
                      value={candidateLevelId ?? ""}
                      onChange={(event) =>
                        setCandidateLevelId(
                          event.target.value
                            ? Number(event.target.value)
                            : null,
                        )
                      }
                    >
                      <option value="">All levels</option>
                      {existingLevels.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.levelCode} - {item.levelName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                    {candidateLoading ? (
                      <p className="p-3 text-sm text-slate-500">
                        Loading eligible employees...
                      </p>
                    ) : candidates.length === 0 ? (
                      <p className="p-3 text-sm text-slate-500">
                        No eligible employees found.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {candidates.map((candidate) => {
                          const checked = selectedCandidateIds.includes(
                            candidate.employeeId,
                          );

                          return (
                            <label
                              key={candidate.employeeId}
                              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${
                                checked
                                  ? "border-violet-300 bg-violet-50 dark:border-violet-700 dark:bg-violet-950/30"
                                  : "border-slate-200 dark:border-slate-700"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="mt-1"
                                checked={checked}
                                onChange={() =>
                                  setSelectedCandidateIds((current) =>
                                    current.includes(candidate.employeeId)
                                      ? current.filter(
                                          (id) => id !== candidate.employeeId,
                                        )
                                      : [...current, candidate.employeeId],
                                  )
                                }
                              />
                              <span className="min-w-0">
                                <strong className="block truncate text-sm">
                                  {candidate.employeeName}
                                </strong>
                                <span className="block text-xs text-slate-500">
                                  {candidate.employeeCode}
                                  {candidate.departmentName
                                    ? ` · ${candidate.departmentName}`
                                    : ""}
                                </span>
                                <span className="block text-xs text-slate-500">
                                  {candidate.designationName ??
                                    "No designation"}
                                  {candidate.levelCode
                                    ? ` · ${candidate.levelCode} - ${candidate.levelName ?? ""}`
                                    : ""}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <select
                    className="select"
                    value={teamRole}
                    onChange={(event) => setTeamRole(event.target.value)}
                  >
                    <option value="MEMBER">Member</option>
                    <option value="LEAD">Team Lead (L4+)</option>
                    <option value="COORDINATOR">Coordinator</option>
                  </select>

                  <button
                    type="button"
                    disabled={selectedCandidateIds.length === 0 || saving}
                    onClick={() => void addMembers()}
                    className="btn-primary w-full"
                  >
                    <UserPlus size={16} />
                    Add selected ({selectedCandidateIds.length})
                  </button>
                </div>
              )}

            <div className="mt-5 space-y-3">
              {selectedTeam?.members.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800 dark:text-white">
                      {item.employeeName}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.employeeCode}
                      {item.designationName ? ` - ${item.designationName}` : ""}
                      {item.levelCode
                        ? ` - ${item.levelCode} ${item.levelName ?? ""}`
                        : ""}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.departmentName || "No department"} - {item.teamRole}{" "}
                      - Joined {shortDate(item.joinedDate)}
                    </p>
                  </div>

                  {canManageSelected && (
                    <button
                      type="button"
                      className="icon-button text-rose-600"
                      onClick={() =>
                        setRemoveTarget({
                          teamId: selectedTeam.id,
                          employeeId: item.employeeId,
                          employeeName: item.employeeName,
                        })
                      }
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              ))}

              {selectedTeam && selectedTeam.members.length === 0 && (
                <p className="text-sm text-slate-500">No active members.</p>
              )}
            </div>
          </aside>
        </div>
      )}

      <ActionDialog
        open={removeTarget != null}
        title="Remove team member?"
        description={
          removeTarget
            ? `${removeTarget.employeeName} will be removed from this team. Historical membership is kept.`
            : undefined
        }
        confirmLabel="Remove member"
        tone="danger"
        busy={saving}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => void confirmRemove()}
      />

      <ActionDialog
        open={teamAction?.type === "STATUS"}
        title={
          teamAction?.team.status === "ACTIVE"
            ? "Deactivate team?"
            : "Activate team?"
        }
        description={
          teamAction?.team.status === "ACTIVE"
            ? "The team can be deactivated only when it has no active/planned projects. Membership history is kept."
            : "The team will become available for work and member management again."
        }
        confirmLabel={
          teamAction?.team.status === "ACTIVE" ? "Deactivate" : "Activate"
        }
        tone={teamAction?.team.status === "ACTIVE" ? "danger" : "success"}
        busy={saving}
        onCancel={() => setTeamAction(null)}
        onConfirm={() => void confirmTeamAction()}
      />

      <ActionDialog
        open={teamAction?.type === "DELETE"}
        title="Delete unused team?"
        description="Permanent delete is allowed only for a team with no project history and no member history. Otherwise deactivate it instead."
        confirmLabel="Delete team"
        tone="danger"
        busy={saving}
        onCancel={() => setTeamAction(null)}
        onConfirm={() => void confirmTeamAction()}
      />
    </div>
  );
}

function Field({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={className}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
