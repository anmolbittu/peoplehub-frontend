import api, { API_ORIGIN } from "./api";

/** Public metadata for the active company (logo bytes are served separately). */
export interface CompanyBrand {
  slug: string;
  companyName: string;
  logoVersion: string | null;
}

/** Only company subdomains are treated as company workspaces. */
function currentSlug(): string | null {
  const match = window.location.hostname
    .toLowerCase()
    .match(/^([a-z0-9-]+)\.localhost$/);
  return match ? match[1] : null;
}

function logoUrl(brand: CompanyBrand): string | null {
  if (!brand.logoVersion) return null;
  const version = encodeURIComponent(brand.logoVersion);
  return `${API_ORIGIN}/api/v1/branding/${encodeURIComponent(brand.slug)}/logo?v=${version}`;
}

/** CompanyAdmin: no id; Platform Super Admin: include companyId. */
export const brandingService = {
  currentSlug,
  logoUrl,
  get: async (slug: string): Promise<CompanyBrand> =>
    (await api.get<CompanyBrand>(`/branding/${encodeURIComponent(slug)}`)).data,

  upload: async (file: File, companyId?: number): Promise<CompanyBrand> => {
    const form = new FormData();
    form.append("file", file, file.name);
    const path =
      companyId === undefined
        ? "/tenant/branding/logo"
        : `/platform/companies/${companyId}/logo`;
    // Remove the JSON default; Axios/browser generates multipart boundary.
    const response = await api.put<CompanyBrand>(path, form, {
      headers: { "Content-Type": undefined },
    });
    return response.data;
  },

  remove: async (companyId?: number): Promise<void> => {
    const path =
      companyId === undefined
        ? "/tenant/branding/logo"
        : `/platform/companies/${companyId}/logo`;
    await api.delete(path);
  },
};
