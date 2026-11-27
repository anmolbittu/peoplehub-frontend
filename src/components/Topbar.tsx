import { CheckCircle2, Menu, Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { attendanceService } from "../services/attendanceService";
import { logger } from "../services/logger";
import { NotificationBell } from "./NotificationBell";
import { AccountMenu } from "./AccountMenu";

interface TopbarProps {
  onOpenMenu: () => void;
}

type AttendanceHeaderState = "NONE" | "CHECKED_IN" | "CHECKED_OUT";

export function Topbar({ onOpenMenu }: TopbarProps) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [attendanceState, setAttendanceState] =
    useState<AttendanceHeaderState>("NONE");

  const [attendanceLoading, setAttendanceLoading] = useState(false);

  const localToday = useCallback(() => {
    const now = new Date();

    const year = now.getFullYear();

    const month = String(now.getMonth() + 1).padStart(2, "0");

    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }, []);

  const loadAttendanceState = useCallback(async () => {
    if (!user?.employeeId) {
      setAttendanceState("NONE");
      return;
    }

    try {
      const today = localToday();

      const records = await attendanceService.mine(today, today);

      const record = records.find((item) => item.attendanceDate === today);

      if (record?.checkOut) {
        setAttendanceState("CHECKED_OUT");
      } else if (record?.checkIn) {
        setAttendanceState("CHECKED_IN");
      } else {
        setAttendanceState("NONE");
      }
    } catch (error) {
      logger.warn("ATTENDANCE", "Unable to load header attendance state", {
        error: String(error),
      });
    }
  }, [localToday, user?.employeeId]);

  useEffect(() => {
    void loadAttendanceState();
  }, [loadAttendanceState]);

  const handleAttendanceAction = async () => {
    if (
      !user?.employeeId ||
      attendanceLoading ||
      attendanceState === "CHECKED_OUT"
    ) {
      return;
    }

    setAttendanceLoading(true);

    try {
      if (attendanceState === "CHECKED_IN") {
        await attendanceService.checkOut();
      } else {
        await attendanceService.checkIn();
      }

      await loadAttendanceState();
    } catch (error) {
      logger.warn("ATTENDANCE", "Header attendance action failed", {
        error: String(error),
      });

      navigate("/attendance");
    } finally {
      setAttendanceLoading(false);
    }
  };

  return (
    <header className="topbar-surface sticky top-0 z-30 flex h-20 items-center gap-3 px-3 sm:px-6 md:px-8 dark:border-slate-800 dark:bg-slate-950/95">
      {/* Mobile sidebar button */}
      <button
        type="button"
        aria-label="Open navigation"
        onClick={onOpenMenu}
        className="rounded-2xl border border-slate-200 bg-white p-2.5 text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 lg:hidden"
      >
        <Menu size={20} />
      </button>

      {/* Right side controls */}
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        {/* Dark / Light mode */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          title={theme === "dark" ? "Light mode" : "Dark mode"}
          className="grid h-10 w-10 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notifications */}
        <NotificationBell />

        {/* Attendance is immediately to the LEFT of the account profile. */}
        {/* Already checked out */}
        {user?.employeeId && attendanceState === "CHECKED_OUT" && (
          <div
            title="You already checked out today"
            className="flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-2 py-2 text-xs font-bold text-emerald-700 sm:gap-2 sm:px-3 sm:text-sm dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <CheckCircle2 size={16} />
            Checked Out
          </div>
        )}

        {/* Check in / Check out */}
        {user?.employeeId && attendanceState !== "CHECKED_OUT" && (
          <button
            type="button"
            disabled={attendanceLoading}
            onClick={() => void handleAttendanceAction()}
            className={`flex min-w-[76px] items-center justify-center rounded-2xl px-2 py-2.5 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 sm:min-w-[100px] sm:px-4 sm:text-sm ${
              attendanceState === "CHECKED_IN"
                ? "bg-rose-500 hover:bg-rose-600"
                : "bg-emerald-500 hover:bg-emerald-600"
            }`}
          >
            {attendanceLoading
              ? "Please wait…"
              : attendanceState === "CHECKED_IN"
                ? "Check Out"
                : "Check In"}
          </button>
        )}

        {/* Keep the profile (name + role) as the rightmost header control. */}
        <AccountMenu />
      </div>
    </header>
  );
}
