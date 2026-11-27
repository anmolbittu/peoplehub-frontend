import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  brandingService,
  type CompanyBrand,
} from "../services/brandingService";
import { companySlugFromHost } from "../services/saasService";
import { useAuth } from "./AuthContext";
import { useSelectedCompany } from "./SelectedCompany";

export type CompanyBrandContextValue = {
  brand: CompanyBrand | null;
  logoUrl: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const Context = createContext<CompanyBrandContextValue | null>(null);

/**
 * Company name/logo come from the verified login scope or the Super Admin's
 * selected company, NEVER a hardcoded legacy company slug.
 *
 * UI branding is not authorization. Spring Boot still checks the authenticated
 * user's membership/platform privilege on EVERY company-owned API request.
 */
export function CompanyBrandingProvider({ children }: { children: ReactNode }) {
  const { accountScope, loading: authLoading } = useAuth();
  const selected = useSelectedCompany();
  const [brand, setBrand] = useState<CompanyBrand | null>(null);
  const [loading, setLoading] = useState(true);
  const generation = useRef(0);

  const hostSlug = companySlugFromHost();
  const memberships =
    accountScope?.companies.filter((c) => c.status === "ACTIVE") ?? [];
  let companySlug: string | null = null;

  if (accountScope?.platformAdmin) {
    companySlug = selected?.status === "ACTIVE" ? selected.slug : null;
  } else if (accountScope) {
    // On a company subdomain, membership MUST match that hostname.
    if (hostSlug) {
      companySlug = memberships.some((c) => c.slug === hostSlug)
        ? hostSlug
        : null;
    } else if (memberships.length === 1) {
      // Shared localhost:5173 login: company is identified by the backend.
      companySlug = memberships[0].slug;
    }
    // Multiple memberships on a shared origin require an explicit company
    // selection. Never silently choose one company's private context.
  } else if (!authLoading) {
    // Before login a company subdomain may display its public company logo.
    companySlug = hostSlug;
  }

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    setBrand(null);
    if (!companySlug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await brandingService.get(companySlug);
      if (generation.current === request) setBrand(result);
    } catch {
      if (generation.current === request) setBrand(null);
    } finally {
      if (generation.current === request) setLoading(false);
    }
  }, [companySlug]);

  useEffect(() => {
    void refresh();
    const changed = () => {
      void refresh();
    };
    window.addEventListener("peoplehub:branding-changed", changed);
    return () => {
      ++generation.current; // Ignore a stale response after company switch.
      window.removeEventListener("peoplehub:branding-changed", changed);
    };
  }, [refresh]);

  const visibleBrand = brand?.slug === companySlug ? brand : null;
  const value = useMemo(
    () => ({
      brand: visibleBrand,
      logoUrl: visibleBrand ? brandingService.logoUrl(visibleBrand) : null,
      loading,
      refresh,
    }),
    [visibleBrand, loading, refresh],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useCompanyBranding(): CompanyBrandContextValue {
  const value = useContext(Context);
  if (!value) throw new Error("CompanyBrandingProvider missing");
  return value;
}
