import { useAuth } from "../context/AuthContext";
import { useCompanyBranding } from "../context/CompanyBrandingContext";
import { useSelectedCompany } from "../context/SelectedCompany";

interface BrandLogoProps {
  compact?: boolean;
}
/** HRMS sidebar: selected company's name/logo, not the platform's logo. */
export function BrandLogo({ compact = false }: BrandLogoProps) {
  const { brand, logoUrl } = useCompanyBranding();
  const { accountScope } = useAuth();
  const selected = useSelectedCompany();
  const memberships =
    accountScope?.companies.filter((c) => c.status === "ACTIVE") ?? [];
  const fallbackCompany = accountScope?.platformAdmin
    ? selected?.companyName
    : memberships.length === 1
      ? memberships[0].companyName
      : null;
  const name = brand?.companyName ?? fallbackCompany ?? "Iiiqbets";
  const isCompany = Boolean(brand || fallbackCompany);

  return (
    <div className="flex w-full flex-col items-center justify-center text-center">
      <div className="flex items-center justify-center rounded-2xl bg-white px-3 py-2 shadow-lg shadow-slate-950/30">
        {logoUrl || !isCompany ? (
          <img
            src={logoUrl ?? "/iiiqbets-mark.png"}
            alt={`${name} logo`}
            className={
              compact ? "h-8 w-16 object-contain" : "h-11 w-24 object-contain"
            }
          />
        ) : (
          <div
            aria-label={`${name} logo`}
            className="flex h-11 w-20 items-center justify-center text-2xl font-bold text-indigo-800"
          >
            {name.trim().charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div
        className={
          compact
            ? "mt-1.5 text-sm font-black text-white"
            : "mt-2.5 text-lg font-black text-white"
        }
      >
        {name}
      </div>
    </div>
  );
}
