import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { useCompanyBranding } from "../context/CompanyBrandingContext";
import { companySlugFromHost } from "../services/saasService";

/** Update the browser title and favicon on one-login and company workspaces. */
export function CompanyBrandingHead() {
  const { brand, logoUrl } = useCompanyBranding();
  const { accountScope } = useAuth();
  const selected = useSelectedCompany();
  const fallbackName = accountScope?.platformAdmin
    ? selected?.companyName
    : accountScope?.companies.filter((c) => c.status === "ACTIVE").length === 1
      ? accountScope.companies.find((c) => c.status === "ACTIVE")?.companyName
      : null;
  const companyName = brand?.companyName ?? fallbackName;
  useEffect(() => {
    document.title = companyName
      ? `${companyName} · Iiiqbets HRMS`
      : "Iiiqbets HRMS";
    let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    const companyHost = Boolean(companySlugFromHost());
    icon.type = logoUrl || !companyHost ? "image/png" : "image/svg+xml";
    icon.href =
      logoUrl ?? (companyHost ? "/saas-default-favicon.svg" : "/favicon.png");
  }, [companyName, logoUrl]);
  return null;
}
