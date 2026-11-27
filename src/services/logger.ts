export type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";

export interface UiLogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
  details?: unknown;
}

const STORAGE_KEY = "peoplehub-ui-logs";
const ENABLED = import.meta.env.VITE_ENABLE_UI_LOGS !== "false";
const MAX_LOGS = 300;

/**
 * Removes common secrets before an object is persisted in browser logs.
 */
function sanitize(details: unknown): unknown {
  if (!details || typeof details !== "object") {
    return details;
  }

  try {
    const copy = JSON.parse(JSON.stringify(details));
    const sensitiveKeys = [
      "password",
      "currentPassword",
      "newPassword",
      "confirmPassword",
      "accessToken",
      "refreshToken",
      "token",
      "authorization",
    ];

    const visit = (value: unknown) => {
      if (!value || typeof value !== "object") return;

      Object.entries(value as Record<string, unknown>).forEach(
        ([key, child]) => {
          if (sensitiveKeys.includes(key)) {
            (value as Record<string, unknown>)[key] = "[REDACTED]";
          } else {
            visit(child);
          }
        },
      );
    };

    visit(copy);
    return copy;
  } catch {
    return "[Unable to serialize log details]";
  }
}

function loadLogs(): UiLogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveLog(entry: UiLogEntry) {
  if (!ENABLED) return;

  const logs = [entry, ...loadLogs()].slice(0, MAX_LOGS);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
}

function write(
  level: LogLevel,
  source: string,
  message: string,
  details?: unknown,
) {
  const entry: UiLogEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    level,
    source,
    message,
    details: sanitize(details),
  };

  saveLog(entry);

  if (level === "ERROR") {
    console.error(`[Iiiqbets:${source}] ${message}`, entry.details ?? "");
  } else if (level === "WARN") {
    console.warn(`[Iiiqbets:${source}] ${message}`, entry.details ?? "");
  } else if (level === "DEBUG") {
    console.debug(`[Iiiqbets:${source}] ${message}`, entry.details ?? "");
  } else {
    console.info(`[Iiiqbets:${source}] ${message}`, entry.details ?? "");
  }
}

export const logger = {
  debug: (source: string, message: string, details?: unknown) =>
    write("DEBUG", source, message, details),

  info: (source: string, message: string, details?: unknown) =>
    write("INFO", source, message, details),

  warn: (source: string, message: string, details?: unknown) =>
    write("WARN", source, message, details),

  error: (source: string, message: string, details?: unknown) =>
    write("ERROR", source, message, details),

  getLogs: () => loadLogs(),

  clear: () => localStorage.removeItem(STORAGE_KEY),
};
