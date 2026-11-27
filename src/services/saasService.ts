import api from "./api";

export type Company = {
  id: number;
  slug: string;
  companyName: string;
  status: string;
  createdAt?: string | null;
  adminEmail?: string | null;
  adminName?: string | null;
  employeeCount?: number | null;
  logoVersion?: string | null;
};

export type CompanyAdmin = {
  userId: number;
  employeeId: number | null;
  name: string;
  email: string;
  employeeCode: string | null;
  status: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  protectedAccount: boolean;
};

export type AdminPasswordMode = "TEMPORARY" | "CUSTOM";
export type AdminPasswordRequest = {
  passwordMode: AdminPasswordMode;
  customPassword?: string;
  requirePasswordChange: boolean;
};
export type CompanyAdminUpdate = {
  firstName: string;
  lastName: string;
  email: string;
};
export type CompanyAdminCreate = AdminPasswordRequest & {
  firstName: string;
  lastName: string;
  email: string;
};
export type IssuedAdminCredentials = {
  userId: number;
  loginEmail: string;
  oneTimePassword: string | null;
  mustChangePassword: boolean;
};

export type TenantContext = {
  companyId: number;
  companySlug: string;
  companyName: string;
  userId: number;
  employeeId: number | null;
  membershipRole: "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE";
};

export type CreatedCompany = {
  id: number;
  slug: string;
  url: string;
  adminLoginId: string;
  temporaryPassword: string | null;
  adminEmployeeCode: string;
};

export type CompanyProfileInput = {
  legalName: string;
  industry: string;
  companyEmail: string;
  phone: string;
  website: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateName: string;
  postalCode: string;
  countryCode: string;
  pan: string;
  gstin: string;
  tan: string;
  cin: string;
  currencyCode: string;
};

export type CompanyProfile = CompanyProfileInput & { companyId: number };

export type CompanyCreateRequest = {
  slug: string;
  companyName: string;
  adminEmail: string;
  adminFirstName: string;
  adminLastName: string;
  adminPassword?: string | null;
  requirePasswordChange?: boolean;
  profile?: CompanyProfileInput;
};

export function companySlugFromHost(
  hostname = window.location.hostname,
): string | null {
  const match = hostname.toLowerCase().match(/^([a-z0-9-]+)\.localhost$/);
  return match ? match[1] : null;
}

export const saasService = {
  companies: async () => (await api.get<Company[]>("/platform/companies")).data,
  companyAdmins: async (companyId: number) =>
    (await api.get<CompanyAdmin[]>(`/platform/companies/${companyId}/admins`))
      .data,
  addCompanyAdmin: async (companyId: number, data: CompanyAdminCreate) =>
    (
      await api.post<IssuedAdminCredentials>(
        `/platform/companies/${companyId}/admins`,
        data,
      )
    ).data,
  issueCompanyAdminPassword: async (
    companyId: number,
    userId: number,
    data: AdminPasswordRequest,
  ) =>
    (
      await api.post<IssuedAdminCredentials>(
        `/platform/companies/${companyId}/admins/${userId}/password`,
        data,
      )
    ).data,
  updateCompanyAdmin: async (
    companyId: number,
    userId: number,
    data: CompanyAdminUpdate,
  ) =>
    (
      await api.put<void>(
        `/platform/companies/${companyId}/admins/${userId}`,
        data,
      )
    ).data,
  removeCompanyAdmin: async (companyId: number, userId: number) =>
    (
      await api.delete<void>(
        `/platform/companies/${companyId}/admins/${userId}`,
      )
    ).data,

  createCompany: async (data: CompanyCreateRequest) =>
    (await api.post<CreatedCompany>("/platform/companies", data)).data,
  createCompanyWithLogo: async (data: CompanyCreateRequest, logo: File) => {
    const multipart = new FormData();
    multipart.append(
      "company",
      new Blob([JSON.stringify(data)], { type: "application/json" }),
    );
    multipart.append("logo", logo);
    const response = await api.post<CreatedCompany>(
      "/platform/companies",
      multipart,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60_000,
      },
    );
    return response.data;
  },
  resetCompanyAdminPassword: async (id: number) =>
    (
      await api.post<{ adminEmail: string; temporaryPassword: string }>(
        `/platform/companies/${id}/admin/reset-password`,
      )
    ).data,
  archiveCompany: async (id: number, confirmedSlug: string) =>
    (
      await api.delete<Company>(`/platform/companies/${id}`, {
        headers: { "X-Confirm-Company-Slug": confirmedSlug },
      })
    ).data,
  companyProfile: async (id: number) =>
    (await api.get<CompanyProfile>(`/platform/companies/${id}/profile`)).data,
  saveCompanyProfile: async (id: number, payload: CompanyProfileInput) =>
    (
      await api.put<CompanyProfile>(
        `/platform/companies/${id}/profile`,
        payload,
      )
    ).data,
  renameCompany: async (id: number, companyName: string) =>
    (await api.put<Company>(`/platform/companies/${id}`, { companyName })).data,
  setCompanyStatus: async (id: number, status: "ACTIVE" | "INACTIVE") =>
    (await api.put<Company>(`/platform/companies/${id}/status`, { status }))
      .data,
  modules: async (id: number) =>
    (
      await api.get<Array<{ code: string; enabled: boolean }>>(
        `/platform/companies/${id}/modules`,
      )
    ).data,
  setModule: async (id: number, code: string, enabled: boolean) =>
    (await api.put(`/platform/companies/${id}/modules/${code}`, { enabled }))
      .data,
  inviteMember: async (
    email: string,
    role: "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE",
  ) =>
    (await api.post<{ url: string }>("/tenant/invitations", { email, role }))
      .data,
  myTenant: async () => (await api.get<TenantContext>("/tenant/context")).data,
  myProfile: async () =>
    (
      await api.get<{
        id: number;
        employeeCode: string;
        firstName: string;
        lastName: string;
      }>("/tenant/me")
    ).data,
  employees: async () =>
    (
      await api.get<
        Array<{ id: number; code: string; name: string; email: string }>
      >("/tenant/employees")
    ).data,
  departments: async () =>
    (
      await api.get<Array<{ id: number; code: string; name: string }>>(
        "/tenant/departments",
      )
    ).data,
  acceptInvite: async (data: {
    token: string;
    firstName: string;
    lastName: string;
    password: string;
  }) =>
    (
      await api.post<{ companySlug: string; email: string; role: string }>(
        "/auth/company-invitations/accept",
        data,
      )
    ).data,
};
