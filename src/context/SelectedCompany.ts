/**
 * Company selection for Super Admin UI. This is an untrusted UX preference,
 * never authorization. Every API request must independently verify membership
 * or platform admin privilege against X-Company-Slug on the server.
 *
 * sessionStorage retains it across reloads in this tab, not across logout.
 */
import { useSyncExternalStore } from "react";

export interface SelectedCompany {
  id: number;
  slug: string;
  companyName: string;
  status: string;
}

const STORAGE_KEY = "peoplehub_selected_company";
const validSlug = (slug: string) =>
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug);

function readSelection(): SelectedCompany | null {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const value: unknown = JSON.parse(saved);
    if (!value || typeof value !== "object") return null;
    const company = value as Partial<SelectedCompany>;
    // Original company ID 1 was renamed to RDA and its slug changed.
    // Do not continue to send an old iiiqbets X-Company-Slug after reload.
    if (company.id === 1 && company.slug === "iiiqbets") {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (
      typeof company.id !== "number" ||
      !Number.isFinite(company.id) ||
      typeof company.slug !== "string" ||
      !validSlug(company.slug) ||
      typeof company.companyName !== "string" ||
      company.status !== "ACTIVE"
    )
      return null;
    return {
      id: company.id,
      slug: company.slug,
      companyName: company.companyName,
      status: company.status,
    };
  } catch {
    return null;
  }
}

let selected: SelectedCompany | null = readSelection();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const notify = () => listeners.forEach((listener) => listener());
const snapshot = () => selected;

export function useSelectedCompany(): SelectedCompany | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

export function getSelectedCompanySlug(): string | null {
  return selected?.slug ?? null;
}

export function selectCompany(company: SelectedCompany): void {
  if (company.status !== "ACTIVE" || !validSlug(company.slug)) {
    throw new Error("Select an active company");
  }
  selected = { ...company };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selected));
  } catch {
    /* If browser storage is unavailable, the current tab still works. */
  }
  notify();
}

export function clearSelectedCompany(): void {
  selected = null;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* no storage */
  }
  notify();
}
