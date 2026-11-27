import {
  CalendarClock,
  CalendarCheck2,
  Clock3,
  WalletCards,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { StatCard } from "./StatCard";
import { attendanceService } from "../services/attendanceService";
import { leaveService } from "../services/leaveService";
import { payrollService } from "../services/payrollService";
import type { Attendance, LeaveOverview, PayrollRecord } from "../types";
import { money, formatDurationMinutes } from "../utils/format";

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthStart() {
  const now = new Date();
  return localDate(new Date(now.getFullYear(), now.getMonth(), 1));
}

function minutesForRecord(record: Attendance, today: string) {
  if (record.workingMinutes && record.workingMinutes > 0) {
    return record.workingMinutes;
  }

  if (record.attendanceDate !== today || !record.checkIn || record.checkOut) {
    return 0;
  }

  const [hour, minute] = record.checkIn.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return 0;
  }

  const now = new Date();
  return Math.max(
    0,
    now.getHours() * 60 + now.getMinutes() - (hour * 60 + minute),
  );
}

function formatPayMonth(payMonth?: string) {
  if (!payMonth) return "No payslip yet";

  const [year, month] = payMonth.split("-").map(Number);
  if (!year || !month) return payMonth;

  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

/**
 * Personal dashboard KPI row shared by HR, Manager and Employee.
 *
 * There are intentionally NO check-in/check-out controls here.
 * Attendance actions stay on the Attendance page / header flow.
 */
export function PersonalSummaryCards() {
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leave, setLeave] = useState<LeaveOverview | null>(null);
  const [payslips, setPayslips] = useState<PayrollRecord[]>([]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const today = localDate();

      const results = await Promise.allSettled([
        attendanceService.mine(monthStart(), today),
        leaveService.mine(),
        payrollService.mine(),
      ]);

      if (!active) return;

      if (results[0].status === "fulfilled") {
        setAttendance(results[0].value);
      }

      if (results[1].status === "fulfilled") {
        setLeave(results[1].value);
      }

      if (results[2].status === "fulfilled") {
        setPayslips(results[2].value);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  const presentThisMonth = useMemo(
    () =>
      attendance.filter((record) => ["PRESENT", "LATE"].includes(record.status))
        .length,
    [attendance],
  );

  const lateThisMonth = useMemo(
    () => attendance.filter((record) => record.status === "LATE").length,
    [attendance],
  );

  const pendingLeave = useMemo(
    () =>
      leave?.requests.filter((request) =>
        ["PENDING_MANAGER", "PENDING_ADMIN"].includes(request.status),
      ).length ?? 0,
    [leave],
  );

  const latestPayslip = useMemo(
    () => [...payslips].sort((a, b) => b.payMonth.localeCompare(a.payMonth))[0],
    [payslips],
  );

  const workingMinutesThisMonth = useMemo(() => {
    const today = localDate();
    return attendance.reduce(
      (sum, record) => sum + minutesForRecord(record, today),
      0,
    );
  }, [attendance]);

  return (
    <section className="mb-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Present this month"
          value={presentThisMonth}
          icon={CalendarCheck2}
          tone="emerald"
          helper={`${lateThisMonth} late`}
        />

        <StatCard
          label="Pending leave"
          value={pendingLeave}
          icon={CalendarClock}
          tone="amber"
          helper={
            pendingLeave > 0 ? "Awaiting approval" : "No pending requests"
          }
        />

        <StatCard
          label="Latest net pay"
          value={latestPayslip ? money(latestPayslip.netSalary) : "—"}
          icon={WalletCards}
          tone="cyan"
          helper={formatPayMonth(latestPayslip?.payMonth)}
        />

        <StatCard
          label="Working hours this month"
          value={formatDurationMinutes(workingMinutesThisMonth)}
          icon={Clock3}
          tone="violet"
          helper="Recorded attendance time"
        />
      </div>
    </section>
  );
}
