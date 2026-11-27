interface StatusBadgeProps {
  status: string;
}

/** Consistent status colors across tables and cards. */
export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toUpperCase();

  const classes =
    normalized.includes("APPROVED") ||
    normalized === "ACTIVE" ||
    normalized === "PRESENT"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
      : normalized.includes("REJECTED") ||
          normalized.includes("TERMINATED") ||
          normalized === "ABSENT"
        ? "bg-rose-50 text-rose-700 ring-rose-100"
        : normalized.includes("PENDING") ||
            normalized === "LATE" ||
            normalized === "ON_LEAVE"
          ? "bg-amber-50 text-amber-700 ring-amber-100"
          : "bg-slate-100 text-slate-600 ring-slate-200";

  return (
    <span className={`badge ring-1 ${classes}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}
