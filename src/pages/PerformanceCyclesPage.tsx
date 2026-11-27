import { GaugeCircle, Plus, Target } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmployeePicker } from "../components/EmployeePicker";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { performanceCycleService } from "../services/performanceCycleService";
import type { Employee, PerformanceCycle, PerformanceGoal } from "../types";
import { shortDate } from "../utils/format";

const today = new Date().toISOString().slice(0, 10);

export default function PerformanceCyclesPage() {
  const { user } = useAuth();
  const canCreateCycle = user?.role === "ADMIN" || user?.role === "HR";
  const canCreateGoal = canCreateCycle || user?.role === "MANAGER";
  const [cycles, setCycles] = useState<PerformanceCycle[]>([]);
  const [goals, setGoals] = useState<PerformanceGoal[]>([]);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [cycleForm, setCycleForm] = useState({
    name: "",
    cycleType: "QUARTERLY",
    startDate: today,
    endDate: "",
    selfReviewDeadline: "",
    managerReviewDeadline: "",
    status: "ACTIVE",
  });
  const [goalForm, setGoalForm] = useState({
    cycleId: "",
    title: "",
    description: "",
    metric: "",
    targetValue: "",
    weight: "100",
    dueDate: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cycleData, goalData] = await Promise.all([
        performanceCycleService.cycles(),
        performanceCycleService.myGoals(),
      ]);
      setCycles(cycleData);
      setGoals(goalData);
      if (!goalForm.cycleId && cycleData[0])
        setGoalForm((current) => ({
          ...current,
          cycleId: String(cycleData[0].id),
        }));
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [goalForm.cycleId]);

  useEffect(() => {
    void load();
  }, [load]);

  const createCycle = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      await performanceCycleService.createCycle({
        ...cycleForm,
        selfReviewDeadline: cycleForm.selfReviewDeadline || undefined,
        managerReviewDeadline: cycleForm.managerReviewDeadline || undefined,
      });
      setCycleForm({
        name: "",
        cycleType: "QUARTERLY",
        startDate: today,
        endDate: "",
        selfReviewDeadline: "",
        managerReviewDeadline: "",
        status: "ACTIVE",
      });
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const createGoal = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!employee) return;
    setError("");
    try {
      await performanceCycleService.createGoal({
        cycleId: Number(goalForm.cycleId),
        employeeId: employee.id,
        title: goalForm.title,
        description: goalForm.description,
        metric: goalForm.metric,
        targetValue: goalForm.targetValue,
        weight: Number(goalForm.weight || 0),
        dueDate: goalForm.dueDate || undefined,
      });
      setGoalForm((current) => ({
        ...current,
        title: "",
        description: "",
        metric: "",
        targetValue: "",
        weight: "100",
        dueDate: "",
      }));
      setEmployee(null);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const updateProgress = async (goal: PerformanceGoal) => {
    const next = window.prompt(
      "Progress percentage (0-100)",
      String(goal.progressPercentage),
    );
    if (next == null) return;
    const progress = Number(next);
    if (Number.isNaN(progress) || progress < 0 || progress > 100) return;
    try {
      await performanceCycleService.updateProgress(goal.id, {
        progressPercentage: progress,
        status:
          progress >= 100
            ? "COMPLETED"
            : progress > 0
              ? "IN_PROGRESS"
              : "NOT_STARTED",
      });
      await load();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Performance Cycles & Goals"
        description="Create review windows, assign measurable goals and track employee KPI progress."
      />
      <ErrorAlert message={error} />

      {canCreateCycle && (
        <form onSubmit={createCycle} className="card mb-6 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="phase3-icon">
              <GaugeCircle size={19} />
            </div>
            <div>
              <h2 className="section-title">Create performance cycle</h2>
              <p className="text-sm text-slate-500">
                HR/Admin controls review windows; goals can then be assigned to
                employees.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <label>
              <span className="label">Cycle name</span>
              <input
                required
                className="input"
                value={cycleForm.name}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, name: e.target.value })
                }
                placeholder="2026 Q4 Review"
              />
            </label>
            <label>
              <span className="label">Type</span>
              <select
                className="select"
                value={cycleForm.cycleType}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, cycleType: e.target.value })
                }
              >
                <option>MONTHLY</option>
                <option>QUARTERLY</option>
                <option>HALF_YEARLY</option>
                <option>ANNUAL</option>
              </select>
            </label>
            <label>
              <span className="label">Start date</span>
              <input
                required
                type="date"
                className="input"
                value={cycleForm.startDate}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, startDate: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">End date</span>
              <input
                required
                type="date"
                className="input"
                value={cycleForm.endDate}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, endDate: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">Self review deadline</span>
              <input
                type="date"
                className="input"
                value={cycleForm.selfReviewDeadline}
                onChange={(e) =>
                  setCycleForm({
                    ...cycleForm,
                    selfReviewDeadline: e.target.value,
                  })
                }
              />
            </label>
            <label>
              <span className="label">Manager review deadline</span>
              <input
                type="date"
                className="input"
                value={cycleForm.managerReviewDeadline}
                onChange={(e) =>
                  setCycleForm({
                    ...cycleForm,
                    managerReviewDeadline: e.target.value,
                  })
                }
              />
            </label>
            <label>
              <span className="label">Status</span>
              <select
                className="select"
                value={cycleForm.status}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, status: e.target.value })
                }
              >
                <option>DRAFT</option>
                <option>ACTIVE</option>
                <option>CLOSED</option>
              </select>
            </label>
          </div>
          <button className="btn-primary mt-5">
            <Plus size={16} />
            Create cycle
          </button>
        </form>
      )}

      {canCreateGoal && cycles.length > 0 && (
        <form onSubmit={createGoal} className="card mb-6 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="phase3-icon">
              <Target size={19} />
            </div>
            <div>
              <h2 className="section-title">Assign performance goal</h2>
              <p className="text-sm text-slate-500">
                Managers can assign goals only to direct reports; HR/Admin can
                assign company-wide.
              </p>
            </div>
          </div>
          <EmployeePicker
            value={employee?.id}
            onChange={setEmployee}
            label="Goal employee"
          />
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <label>
              <span className="label">Cycle</span>
              <select
                required
                className="select"
                value={goalForm.cycleId}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, cycleId: e.target.value })
                }
              >
                {cycles.map((cycle) => (
                  <option key={cycle.id} value={cycle.id}>
                    {cycle.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Goal title</span>
              <input
                required
                className="input"
                value={goalForm.title}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, title: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">Metric</span>
              <input
                className="input"
                value={goalForm.metric}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, metric: e.target.value })
                }
                placeholder="Delivery %, tickets, revenue..."
              />
            </label>
            <label>
              <span className="label">Target</span>
              <input
                className="input"
                value={goalForm.targetValue}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, targetValue: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">Weight %</span>
              <input
                type="number"
                min="0"
                max="100"
                className="input"
                value={goalForm.weight}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, weight: e.target.value })
                }
              />
            </label>
            <label>
              <span className="label">Due date</span>
              <input
                type="date"
                className="input"
                value={goalForm.dueDate}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, dueDate: e.target.value })
                }
              />
            </label>
          </div>
          <label className="mt-4 block">
            <span className="label">Description</span>
            <textarea
              className="input min-h-24"
              value={goalForm.description}
              onChange={(e) =>
                setGoalForm({ ...goalForm, description: e.target.value })
              }
            />
          </label>
          <button disabled={!employee} className="btn-primary mt-5">
            <Plus size={16} />
            Assign goal
          </button>
        </form>
      )}

      <section className="mb-6">
        <h2 className="mb-3 section-title">Review cycles</h2>
        {loading ? (
          <LoadingBlock />
        ) : cycles.length === 0 ? (
          <EmptyState title="No performance cycles" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cycles.map((cycle) => (
              <article key={cycle.id} className="card p-5">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-violet-600">
                      {cycle.cycleType}
                    </p>
                    <h3 className="mt-1 text-lg font-black text-slate-900">
                      {cycle.name}
                    </h3>
                  </div>
                  <StatusBadge status={cycle.status} />
                </div>
                <p className="mt-3 text-sm text-slate-500">
                  {shortDate(cycle.startDate)} → {shortDate(cycle.endDate)}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 section-title">My goals</h2>
        {goals.length === 0 ? (
          <EmptyState title="No goals assigned" />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {goals.map((goal) => (
              <article key={goal.id} className="card p-5">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-violet-600">
                      {goal.cycleName}
                    </p>
                    <h3 className="mt-1 text-lg font-black text-slate-900">
                      {goal.title}
                    </h3>
                  </div>
                  <StatusBadge status={goal.status} />
                </div>
                <p className="mt-3 text-sm text-slate-600">
                  {goal.description || "No description."}
                </p>
                <div className="mt-4">
                  <div className="mb-2 flex justify-between text-xs font-bold text-slate-500">
                    <span>Progress</span>
                    <span>{goal.progressPercentage}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-500"
                      style={{
                        width: `${Math.min(100, goal.progressPercentage)}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-slate-500">
                    Due {shortDate(goal.dueDate)}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void updateProgress(goal)}
                  >
                    Update progress
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
