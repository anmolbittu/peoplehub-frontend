/**
 * Central formatting helpers for Iiiqbets HRMS.
 *
 * Keep date display in Indian format:
 * DD/MM/YYYY
 *
 * Backend can still send/store:
 * YYYY-MM-DD
 */

const INDIAN_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const INDIAN_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",

  hour: "2-digit",
  minute: "2-digit",

  hour12: true,
});

const INDIAN_MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
});

/**
 * Converts backend date/date-time string
 * into a JavaScript Date safely.
 */
function asDate(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  /*
   * LocalDate usually comes like:
   *
   * 2026-10-05
   *
   * Add local midnight so timezone conversion
   * does not accidentally move it to previous day.
   */
  const normalized = value.length === 10 ? `${value}T00:00:00` : value;

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

/**
 * Indian date format.
 *
 * Input:
 * 2026-10-05
 *
 * Output:
 * 05/10/2026
 */
export function shortDate(value?: string | null): string {
  const date = asDate(value);

  return date ? INDIAN_DATE_FORMATTER.format(date) : "—";
}

/**
 * Indian date + time format.
 *
 * Example:
 * 05/10/2026, 03:20 pm
 */
export function dateTime(value?: string | null): string {
  const date = asDate(value);

  return date ? INDIAN_DATE_TIME_FORMATTER.format(date) : "—";
}

/**
 * Month + year.
 *
 * Example:
 * Oct 2026
 */
export function monthYear(value?: string | null): string {
  const date = asDate(value);

  return date ? INDIAN_MONTH_YEAR_FORMATTER.format(date) : "—";
}

/**
 * Indian money format.
 *
 * Example:
 * 125000
 *
 * becomes:
 * ₹1,25,000.00
 */
export function money(value?: number | null, currency = "INR"): string {
  const amount = value ?? 0;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Normal Indian number formatting.
 *
 * Example:
 * 125000
 *
 * becomes:
 * 1,25,000
 */
export function numberFormat(value?: number | null): string {
  return new Intl.NumberFormat("en-IN").format(value ?? 0);
}

/**
 * Percentage display helper.
 *
 * Example:
 * 12.5
 *
 * becomes:
 * 12.5%
 */
export function percentage(value?: number | null): string {
  if (value === null || value === undefined) {
    return "—";
  }

  return `${value}%`;
}

/**
 * Displays text safely.
 *
 * null / undefined / empty string
 * becomes em dash.
 */
export function textOrDash(value?: string | null): string {
  if (value === null || value === undefined || value.trim() === "") {
    return "—";
  }

  return value;
}

/** Human-readable elapsed work time, never an ambiguous single-letter m. */
export function formatDurationMinutes(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const minutes = Math.floor(Math.max(0, value));
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${remainder} min`;
  return remainder === 0 ? `${hours} hr` : `${hours} hr ${remainder} min`;
}
