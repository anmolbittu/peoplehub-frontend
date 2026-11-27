import {
  Award,
  CheckCircle2,
  History,
  Search,
  Star,
  Target,
  UserCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { EmployeePicker } from "../components/EmployeePicker";
import { EmptyState, ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../services/api";
import { departmentService } from "../services/departmentService";
import { performanceCycleService } from "../services/performanceCycleService";
import { performanceService } from "../services/performanceService";
import type {
  Department,
  Employee,
  PerformanceCycle,
  PerformanceGoal,
  PerformanceReview,
} from "../types";
import { shortDate } from "../utils/format";

const statusOptions = [
  "ALL",
  "SELF_REVIEW",
  "MANAGER_REVIEW",
  "HR_REVIEW",
  "FINALIZED",
  "LOCKED",
];

export default function PerformancePage() {
  const { user } = useAuth();

  const canSelectEmployee =
    user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER";

  const canManagerReview =
    user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER";

  const canFinalize = user?.role === "ADMIN" || user?.role === "HR";

  const canViewCompanyHistory = canFinalize;

  const [employee, setEmployee] = useState<Employee | null>(null);

  const [reviews, setReviews] = useState<PerformanceReview[]>([]);

  const [goals, setGoals] = useState<PerformanceGoal[]>([]);

  const [cycles, setCycles] = useState<PerformanceCycle[]>([]);

  const [selectedCycleId, setSelectedCycleId] = useState("");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [message, setMessage] = useState("");

  const targetId = employee?.id ?? user?.employeeId ?? null;

  const isOwnEmployee = Boolean(
    targetId && user?.employeeId && targetId === user.employeeId,
  );

  const selectedCycle =
    cycles.find((cycle) => String(cycle.id) === selectedCycleId) ?? null;

  const currentReview =
    reviews.find(
      (review) =>
        review.cycleId != null && String(review.cycleId) === selectedCycleId,
    ) ?? null;

  useEffect(() => {
    performanceCycleService
      .cycles()
      .then((data) => {
        setCycles(data);

        if (data[0]) {
          setSelectedCycleId(String(data[0].id));
        }
      })
      .catch((exception) => setError(apiErrorMessage(exception)));
  }, []);

  const load = useCallback(async () => {
    if (!targetId) {
      setReviews([]);
      setGoals([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [reviewData, goalData] = await Promise.all([
        isOwnEmployee
          ? performanceService.mine()
          : performanceService.forEmployee(targetId),

        isOwnEmployee
          ? performanceCycleService.myGoals()
          : performanceCycleService.employeeGoals(targetId),
      ]);

      setReviews(reviewData);
      setGoals(goalData);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [isOwnEmployee, targetId]);

  useEffect(() => {
    void load();
  }, [load]);

  const cycleGoals = useMemo(
    () => goals.filter((goal) => String(goal.cycleId) === selectedCycleId),
    [goals, selectedCycleId],
  );

  const totalGoalWeight = useMemo(
    () =>
      cycleGoals.reduce((total, goal) => total + Number(goal.weight || 0), 0),
    [cycleGoals],
  );

  const weightedProgress = useMemo(() => {
    if (totalGoalWeight <= 0) return 0;

    const weighted = cycleGoals.reduce(
      (total, goal) =>
        total + Number(goal.progressPercentage || 0) * Number(goal.weight || 0),
      0,
    );

    return weighted / totalGoalWeight;
  }, [cycleGoals, totalGoalWeight]);

  const completedFinal =
    currentReview?.status === "FINALIZED" || currentReview?.status === "LOCKED";

  return (
    <div className="page-shell">
      <PageHeader
        title="Performance"
        description="Goals, self review, manager review, HR finalization and historical performance records."
      />

      <ErrorAlert message={error} />

      {message && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      )}

      <section className="card mb-5 p-5 sm:p-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          {canSelectEmployee ? (
            <EmployeePicker
              value={employee?.id}
              onChange={setEmployee}
              label="Performance employee"
            />
          ) : (
            <div>
              <span className="label">Employee</span>
              <div className="input flex items-center">My performance</div>
            </div>
          )}

          <label>
            <span className="label">Performance cycle</span>
            <select
              className="select"
              value={selectedCycleId}
              onChange={(event) => setSelectedCycleId(event.target.value)}
            >
              <option value="">Select cycle</option>
              {cycles.map((cycle) => (
                <option key={cycle.id} value={cycle.id}>
                  {cycle.name}
                  {` · ${cycle.status}`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {!targetId ? (
        <EmptyState
          title="Select an employee"
          description="Choose an employee to view goals and performance reviews."
        />
      ) : loading ? (
        <LoadingBlock label="Loading performance…" />
      ) : (
        <>
          {selectedCycle && (
            <PerformanceSummary
              cycle={selectedCycle}
              review={currentReview}
              totalGoalWeight={totalGoalWeight}
              weightedProgress={weightedProgress}
            />
          )}

          <GoalsSection
            goals={cycleGoals}
            totalWeight={totalGoalWeight}
            onUpdated={load}
            ownEmployee={isOwnEmployee}
          />

          {isOwnEmployee && selectedCycle && !completedFinal && (
            <SelfReviewForm
              cycle={selectedCycle}
              review={currentReview}
              onSaved={async () => {
                setMessage("Self review saved and sent to manager stage.");
                await load();
              }}
              onError={setError}
            />
          )}

          {canManagerReview &&
            !isOwnEmployee &&
            targetId &&
            selectedCycle &&
            !completedFinal && (
              <ManagerReviewForm
                employeeId={targetId}
                cycle={selectedCycle}
                review={currentReview}
                onSaved={async () => {
                  setMessage("Manager review saved and sent to HR review.");
                  await load();
                }}
                onError={setError}
              />
            )}

          {canFinalize &&
            !isOwnEmployee &&
            targetId &&
            selectedCycle &&
            currentReview?.managerRating != null &&
            !completedFinal && (
              <HrFinalizeForm
                employeeId={targetId}
                cycle={selectedCycle}
                review={currentReview}
                totalGoalWeight={totalGoalWeight}
                onSaved={async () => {
                  setMessage("Performance review finalized.");
                  await load();
                }}
                onError={setError}
              />
            )}

          <ReviewHistory
            reviews={reviews}
            canUnlock={user?.role === "ADMIN"}
            onUnlock={async (reviewId) => {
              const ok = window.confirm(
                "Unlock this finalized review for correction? This action is audited.",
              );
              if (!ok) return;

              try {
                await performanceService.unlock(reviewId);
                setMessage("Performance review unlocked.");
                await load();
              } catch (exception) {
                setError(apiErrorMessage(exception));
              }
            }}
          />

          {canViewCompanyHistory && (
            <CompanyPerformanceHistory cycles={cycles} />
          )}
        </>
      )}
    </div>
  );
}

function PerformanceSummary({
  cycle,
  review,
  totalGoalWeight,
  weightedProgress,
}: {
  cycle: PerformanceCycle;
  review: PerformanceReview | null;
  totalGoalWeight: number;
  weightedProgress: number;
}) {
  const rating =
    review?.finalRating ?? review?.managerRating ?? review?.selfRating ?? null;

  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SummaryCard
        label="Workflow Status"
        value={review?.status?.replaceAll("_", " ") ?? "NOT STARTED"}
      />

      <SummaryCard
        label="Overall Rating"
        value={rating == null ? "—" : `${Number(rating).toFixed(2)} / 5`}
      />

      <SummaryCard
        label="Goal Weight"
        value={`${totalGoalWeight.toFixed(0)}%`}
      />

      <SummaryCard
        label="Goal Progress"
        value={`${weightedProgress.toFixed(1)}%`}
      />

      <div className="sm:col-span-2 lg:col-span-4 text-xs text-slate-500">
        {cycle.selfReviewDeadline
          ? `Self review deadline: ${shortDate(cycle.selfReviewDeadline)}. `
          : ""}
        {cycle.managerReviewDeadline
          ? `Manager review deadline: ${shortDate(cycle.managerReviewDeadline)}.`
          : ""}
      </div>
    </div>
  );
}

function GoalsSection({
  goals,
  totalWeight,
  onUpdated,
  ownEmployee,
}: {
  goals: PerformanceGoal[];
  totalWeight: number;
  onUpdated: () => Promise<void>;
  ownEmployee: boolean;
}) {
  const [error, setError] = useState("");

  const updateProgress = async (goal: PerformanceGoal) => {
    const next = window.prompt(
      "Progress percentage (0-100)",
      String(goal.progressPercentage),
    );

    if (next == null) return;

    const progress = Number(next);

    if (Number.isNaN(progress) || progress < 0 || progress > 100) {
      return;
    }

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

      await onUpdated();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    }
  };

  return (
    <section className="mb-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="section-title">Goals / KRA / KPI</h2>
          <p className="text-sm text-slate-500">
            Total goal weight must equal 100% before HR finalization.
          </p>
        </div>

        <div
          className={`text-sm font-black ${
            totalWeight === 100 ? "text-emerald-600" : "text-amber-600"
          }`}
        >
          Weight {totalWeight.toFixed(0)}%
        </div>
      </div>

      <ErrorAlert message={error} />

      {goals.length === 0 ? (
        <EmptyState
          title="No goals for this cycle"
          description="HR or the reporting manager can assign measurable goals from Performance Cycles & Goals."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {goals.map((goal) => (
            <article key={goal.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-violet-600">
                    Weight {goal.weight}%
                  </p>
                  <h3 className="mt-1 text-lg font-black text-slate-900">
                    {goal.title}
                  </h3>
                </div>
                <StatusBadge status={goal.status} />
              </div>

              <p className="mt-3 text-sm leading-6 text-slate-600">
                {goal.description || "No description."}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <Info label="Metric" value={goal.metric} />
                <Info label="Target" value={goal.targetValue} />
              </div>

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

              {ownEmployee && (
                <button
                  type="button"
                  className="btn-secondary mt-4"
                  onClick={() => void updateProgress(goal)}
                >
                  Update progress
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function SelfReviewForm({
  cycle,
  review,
  onSaved,
  onError,
}: {
  cycle: PerformanceCycle;
  review: PerformanceReview | null;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [saving, setSaving] = useState(false);

  const [rating, setRating] = useState(String(review?.selfRating ?? 3));

  const [comments, setComments] = useState(review?.selfComments ?? "");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);

    try {
      await performanceService.submitSelfReview(cycle.id, {
        selfRating: Number(rating),
        selfComments: comments,
      });

      await onSaved();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="card mb-5 p-5 sm:p-6"
      onSubmit={(event) => void submit(event)}
    >
      <SectionTitle
        icon={<UserCheck size={19} />}
        title="Employee self review"
        text="Rate your own performance and add evidence/comments before manager review."
      />

      <div className="mt-5 grid gap-4 md:grid-cols-[220px_1fr]">
        <RatingInput label="Self rating" value={rating} onChange={setRating} />

        <label>
          <span className="label">Self-review comments</span>
          <textarea
            className="input min-h-32"
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            placeholder="Major achievements, challenges, learning and evidence…"
          />
        </label>
      </div>

      <button className="btn-primary mt-5" disabled={saving}>
        <CheckCircle2 size={16} />
        {saving ? "Saving…" : "Submit self review"}
      </button>
    </form>
  );
}

function ManagerReviewForm({
  employeeId,
  cycle,
  review,
  onSaved,
  onError,
}: {
  employeeId: number;
  cycle: PerformanceCycle;
  review: PerformanceReview | null;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    rating: String(review?.managerRating ?? 3),
    strengths: review?.strengths ?? "",
    improvements: review?.improvements ?? "",
    managerComments: review?.managerComments ?? "",
    promotionRecommended: review?.promotionRecommended ?? false,
    suggestedDesignation: review?.suggestedDesignation ?? "",
    incrementPercentage:
      review?.incrementPercentage == null
        ? ""
        : String(review.incrementPercentage),
    trainingNeeds: review?.trainingNeeds ?? "",
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);

    try {
      await performanceService.submitManagerReview(employeeId, cycle.id, {
        managerRating: Number(form.rating),
        strengths: form.strengths,
        improvements: form.improvements,
        managerComments: form.managerComments,
        promotionRecommended: form.promotionRecommended,
        suggestedDesignation: form.suggestedDesignation,
        incrementPercentage: form.incrementPercentage
          ? Number(form.incrementPercentage)
          : null,
        trainingNeeds: form.trainingNeeds,
      });

      await onSaved();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="card mb-5 p-5 sm:p-6"
      onSubmit={(event) => void submit(event)}
    >
      <SectionTitle
        icon={<Target size={19} />}
        title="Manager review"
        text="Managers review direct reports. HR/Admin can correct or complete the manager stage for other employees."
      />

      {review?.selfComments && (
        <div className="mt-5 rounded-2xl bg-violet-50 p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-violet-600">
            Employee self review
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            {review.selfComments}
          </p>
        </div>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <RatingInput
          label="Manager rating"
          value={form.rating}
          onChange={(value) =>
            setForm((current) => ({
              ...current,
              rating: value,
            }))
          }
        />

        <label>
          <span className="label">Training / upskilling needs</span>
          <input
            className="input"
            value={form.trainingNeeds}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                trainingNeeds: event.target.value,
              }))
            }
          />
        </label>

        <TextArea
          label="Strengths"
          value={form.strengths}
          onChange={(value) =>
            setForm((current) => ({
              ...current,
              strengths: value,
            }))
          }
        />

        <TextArea
          label="Improvement areas"
          value={form.improvements}
          onChange={(value) =>
            setForm((current) => ({
              ...current,
              improvements: value,
            }))
          }
        />

        <TextArea
          label="Manager comments"
          value={form.managerComments}
          onChange={(value) =>
            setForm((current) => ({
              ...current,
              managerComments: value,
            }))
          }
        />

        <div>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.promotionRecommended}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  promotionRecommended: event.target.checked,
                }))
              }
            />
            Recommend promotion
          </label>

          <label className="mt-4 block">
            <span className="label">Suggested designation</span>
            <input
              className="input"
              value={form.suggestedDesignation}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  suggestedDesignation: event.target.value,
                }))
              }
            />
          </label>

          <label className="mt-4 block">
            <span className="label">Recommended increment %</span>
            <input
              className="input"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={form.incrementPercentage}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  incrementPercentage: event.target.value,
                }))
              }
            />
          </label>
        </div>
      </div>

      <button className="btn-primary mt-5" disabled={saving}>
        <Star size={16} />
        {saving ? "Saving…" : "Submit manager review"}
      </button>
    </form>
  );
}

function HrFinalizeForm({
  employeeId,
  cycle,
  review,
  totalGoalWeight,
  onSaved,
  onError,
}: {
  employeeId: number;
  cycle: PerformanceCycle;
  review: PerformanceReview;
  totalGoalWeight: number;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [saving, setSaving] = useState(false);

  const [rating, setRating] = useState(
    String(review.finalRating ?? review.managerRating ?? 3),
  );

  const [comments, setComments] = useState(review.hrComments ?? "");

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    if (totalGoalWeight !== 0 && totalGoalWeight !== 100) {
      onError(
        `Goal weight must total 100% before finalization. Current: ${totalGoalWeight}%.`,
      );
      return;
    }

    const ok = window.confirm(
      "Finalize this performance review? Finalized reviews are locked until Admin explicitly unlocks them.",
    );

    if (!ok) return;

    setSaving(true);

    try {
      await performanceService.finalize(employeeId, cycle.id, {
        finalRating: Number(rating),
        hrComments: comments,
      });

      await onSaved();
    } catch (exception) {
      onError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="card mb-5 p-5 sm:p-6"
      onSubmit={(event) => void submit(event)}
    >
      <SectionTitle
        icon={<Award size={19} />}
        title="HR finalization / calibration"
        text="Final rating does not automatically change salary. Promotion/increment remains a recommendation until HR/Admin creates a salary revision."
      />

      <div className="mt-5 grid gap-4 md:grid-cols-[220px_1fr]">
        <RatingInput label="Final rating" value={rating} onChange={setRating} />

        <TextArea label="HR comments" value={comments} onChange={setComments} />
      </div>

      <button className="btn-primary mt-5" disabled={saving}>
        <CheckCircle2 size={16} />
        {saving ? "Finalizing…" : "Finalize performance review"}
      </button>
    </form>
  );
}

function ReviewHistory({
  reviews,
  canUnlock,
  onUnlock,
}: {
  reviews: PerformanceReview[];
  canUnlock: boolean;
  onUnlock: (reviewId: number) => Promise<void>;
}) {
  return (
    <section className="mb-6">
      <div className="mb-3 flex items-center gap-2">
        <History size={18} />
        <h2 className="section-title">Performance history</h2>
      </div>

      {reviews.length === 0 ? (
        <EmptyState title="No performance history" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {reviews.map((review) => (
            <article key={review.id} className="card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-violet-600">
                    {review.cycleName || review.reviewPeriod}
                  </p>
                  <h3 className="mt-1 text-lg font-black text-slate-900">
                    {review.employeeName}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {review.departmentName || "No department"}
                    {review.reviewerName
                      ? ` · Reviewed by ${review.reviewerName}`
                      : ""}
                  </p>
                </div>
                <StatusBadge status={review.status} />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3">
                <RatingBox label="Self" value={review.selfRating} />
                <RatingBox label="Manager" value={review.managerRating} />
                <RatingBox label="Final" value={review.finalRating} />
              </div>

              <div className="mt-4 grid gap-3">
                <ReviewBlock title="Strengths" text={review.strengths} />
                <ReviewBlock title="Improvement" text={review.improvements} />
                <ReviewBlock title="HR Comments" text={review.hrComments} />
              </div>

              {(review.promotionRecommended ||
                review.incrementPercentage != null ||
                review.trainingNeeds) && (
                <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-slate-700">
                  <div className="font-black text-amber-700">
                    Manager recommendations
                  </div>
                  <div className="mt-2">
                    Promotion: {review.promotionRecommended ? "Yes" : "No"}
                  </div>
                  {review.suggestedDesignation && (
                    <div>
                      Suggested designation: {review.suggestedDesignation}
                    </div>
                  )}
                  {review.incrementPercentage != null && (
                    <div>Increment: {review.incrementPercentage}%</div>
                  )}
                  {review.trainingNeeds && (
                    <div>Training: {review.trainingNeeds}</div>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-400">
                <span>Review date {shortDate(review.reviewDate)}</span>

                {canUnlock && review.status === "FINALIZED" && (
                  <button
                    type="button"
                    className="font-bold text-amber-600"
                    onClick={() => void onUnlock(review.id)}
                  >
                    Unlock
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function CompanyPerformanceHistory({ cycles }: { cycles: PerformanceCycle[] }) {
  const [departments, setDepartments] = useState<Department[]>([]);

  const [rows, setRows] = useState<PerformanceReview[]>([]);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    cycleId: "",
    departmentId: "",
    status: "ALL",
    search: "",
  });

  useEffect(() => {
    departmentService
      .list()
      .then(setDepartments)
      .catch((exception) => setError(apiErrorMessage(exception)));
  }, []);

  const searchRows = async () => {
    setLoading(true);
    setError("");

    try {
      setRows(
        await performanceService.history({
          cycleId: filters.cycleId ? Number(filters.cycleId) : undefined,
          departmentId: filters.departmentId
            ? Number(filters.departmentId)
            : undefined,
          status: filters.status === "ALL" ? undefined : filters.status,
          search: filters.search.trim() || undefined,
        }),
      );
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="card p-5 sm:p-6">
      <SectionTitle
        icon={<Search size={19} />}
        title="Company performance history"
        text="HR/Admin can filter past reviews by cycle, department, employee search and workflow status."
      />

      <ErrorAlert message={error} />

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <label>
          <span className="label">Cycle</span>
          <select
            className="select"
            value={filters.cycleId}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                cycleId: event.target.value,
              }))
            }
          >
            <option value="">All cycles</option>
            {cycles.map((cycle) => (
              <option key={cycle.id} value={cycle.id}>
                {cycle.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="label">Department</span>
          <select
            className="select"
            value={filters.departmentId}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                departmentId: event.target.value,
              }))
            }
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.departmentName}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="label">Status</span>
          <select
            className="select"
            value={filters.status}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                status: event.target.value,
              }))
            }
          >
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="label">Employee search</span>
          <input
            className="input"
            value={filters.search}
            placeholder="Name / code / email"
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                search: event.target.value,
              }))
            }
          />
        </label>
      </div>

      <button
        type="button"
        className="btn-secondary mt-4"
        onClick={() => void searchRows()}
      >
        <Search size={16} />
        Search history
      </button>

      {loading ? (
        <div className="mt-5">
          <LoadingBlock />
        </div>
      ) : rows.length > 0 ? (
        <div className="table-shell mt-5 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Manager</th>
                <th className="px-4 py-3">Final Rating</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-800">
                      {row.employeeName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {row.employeeCode}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {row.departmentName || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {row.cycleName || row.reviewPeriod}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {row.managerName || "—"}
                  </td>
                  <td className="px-4 py-3 font-black text-slate-800">
                    {row.finalRating == null
                      ? "—"
                      : `${Number(row.finalRating).toFixed(2)} / 5`}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="mt-2 text-xl font-black text-slate-900">{value}</div>
    </div>
  );
}

function SectionTitle({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="phase2-icon">{icon}</div>
      <div>
        <h2 className="section-title">{title}</h2>
        <p className="text-sm text-slate-500">{text}</p>
      </div>
    </div>
  );
}

function RatingInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <select
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="1">1 - Needs Improvement</option>
        <option value="2">2 - Below Expectations</option>
        <option value="3">3 - Meets Expectations</option>
        <option value="4">4 - Exceeds Expectations</option>
        <option value="5">5 - Outstanding</option>
      </select>
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <textarea
        className="input min-h-28"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="mt-1 font-semibold text-slate-700">{value || "—"}</div>
    </div>
  );
}

function RatingBox({ label, value }: { label: string; value?: number | null }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3 text-center">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="mt-1 font-black text-slate-800">
        {value == null ? "—" : `${Number(value).toFixed(1)}/5`}
      </div>
    </div>
  );
}

function ReviewBlock({ title, text }: { title: string; text?: string | null }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {title}
      </p>
      <p className="mt-2 text-sm leading-6 text-slate-700">{text || "—"}</p>
    </div>
  );
}
