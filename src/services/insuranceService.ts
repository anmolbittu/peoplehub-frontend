import api from "./api";
export type Rules = {
  baseCoverage: number;
  maxCoverage: number;
  basePremium: number;
  companyBase: number;
  upgradePerLakh: number;
  parentMethod: "FIXED" | "AGE_BANDS";
  parentFixed: number;
  parentBands: { maxAge: number; premium: number }[];
  parentContributionMethod: "FIXED" | "PERCENT";
  parentContribution: number;
  parentCap: number;
  prorate: boolean;
  adjustment: number;
  adjustmentReason: string;
  requireAadhaar: boolean;
  requirePan: boolean;
};
export type Policy = {
  id: number;
  name: string;
  insurer: string;
  policy_number: string;
  tpa: string;
  support_email: string;
  support_phone: string;
  claims_url: string;
  hospitals_url: string;
  benefits: string;
  start_date: string;
  end_date: string;
  enrollment_deadline: string;
  revision: number;
  active: boolean | number;
  rules: Rules;
};
export type PolicyInput = {
  revision?: number;
  name: string;
  insurer: string;
  policyNumber: string;
  tpa: string;
  supportEmail: string;
  supportPhone: string;
  claimsUrl: string;
  hospitalsUrl: string;
  benefits: string;
  startDate: string;
  endDate: string;
  enrollmentDeadline: string;
  active: boolean;
  rules: Rules;
};
export type ProfileDocument = {
  id: number;
  file_name: string;
  document_name: string;
  document_type: string;
  code: string;
  expiry_date: string | null;
};
export type Employee = {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  official_email: string;
  date_of_birth?: string;
  gender?: string;
};
export type InsuranceDocument = {
  id: number;
  kind: string;
  file_name: string | null;
  employee_document_id: number | null;
};
export type Member = {
  id?: number;
  relationship: string;
  name: string;
  dateOfBirth: string;
  gender: string;
  documents?: InsuranceDocument[];
};
export type Quote = {
  lines: { label: string; total: number; company: number }[];
  total: number;
  company: number;
  employee: number;
  installments: number[];
  effectiveDate: string;
};
export type Enrollment = {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_code: string;
  status: string;
  coverage: number;
  payment_method: "SALARY" | "DIRECT";
  installments: number;
  first_month: string | null;
  consent: boolean | number;
  revision: number;
  invitation_status: string | null;
  invited_at: string | null;
  review_note: string | null;
  insurer_reference: string | null;
  member_number: string | null;
};
export type EnrollmentDetail = Enrollment & {
  profileDocuments: ProfileDocument[];
  changeRequests: {
    id: number;
    note: string;
    status: string;
    created_at: string;
  }[];
  employee: Employee;
  policy: Policy;
  members: {
    id: number;
    relationship: string;
    name: string;
    date_of_birth: string;
    gender: string;
    documents: InsuranceDocument[];
  }[];
  quote?: Quote;
  history: {
    id: number;
    action: string;
    note: string | null;
    actor: string;
    created_at: string;
  }[];
  schedule: { pay_month: string; amount: number; status: string }[];
};
export type Draft = {
  revision: number;
  policyRevision: number;
  expectedEmployeeShare: number | null;
  coverage: number;
  paymentMethod: string;
  installments: number;
  firstMonth: string | null;
  consent: boolean;
  members: Member[];
};
const root = "/insurance";
export const insuranceService = {
  requestChange: async (id: number, note: string) =>
    api.post(`${root}/enrollments/${id}/change-requests`, { note }),
  closeChange: async (id: number, change: number, note: string) =>
    api.post(`${root}/enrollments/${id}/change-requests/${change}/close`, {
      note,
    }),
  profileDocument: async (id: number, document: number) =>
    (
      await api.get<Blob>(
        `${root}/enrollments/${id}/profile-documents/${document}`,
        { responseType: "blob" },
      )
    ).data,
  bootstrap: async () =>
    (
      await api.get<{
        canManage: boolean;
        employeeId: number;
        policies: Policy[];
      }>(root)
    ).data,
  employees: async (search: string) =>
    (await api.get<Employee[]>(`${root}/employees`, { params: { search } }))
      .data,
  policy: async (input: PolicyInput, id?: number) =>
    id
      ? api.put(`${root}/policies/${id}`, input)
      : api.post(`${root}/policies`, input),
  list: async (policy: number) =>
    (await api.get<Enrollment[]>(`${root}/policies/${policy}/enrollments`))
      .data,
  enroll: async (policy: number, employeeIds: number[]) =>
    (
      await api.post<number[]>(`${root}/policies/${policy}/enrollments`, {
        employeeIds,
      })
    ).data,
  invite: async (policy: number, enrollmentIds: number[], email: boolean) =>
    (
      await api.post<{ message: string }>(`${root}/policies/${policy}/invite`, {
        enrollmentIds,
        email,
      })
    ).data,
  detail: async (id: number) =>
    (await api.get<EnrollmentDetail>(`${root}/enrollments/${id}`)).data,
  save: async (id: number, input: Draft, submit = false) =>
    (
      await (submit
        ? api.post<EnrollmentDetail>(`${root}/enrollments/${id}/submit`, input)
        : api.put<EnrollmentDetail>(`${root}/enrollments/${id}`, input))
    ).data,
  quote: async (id: number, input: Draft) =>
    (await api.post<Quote>(`${root}/enrollments/${id}/quote`, input)).data,
  review: async (
    id: number,
    revision: number,
    action: string,
    note: string,
    insurerReference: string,
    memberNumber: string,
  ) =>
    (
      await api.post<EnrollmentDetail>(`${root}/enrollments/${id}/review`, {
        revision,
        action,
        note,
        insurerReference,
        memberNumber,
      })
    ).data,
  reusable: async (id: number, member: number) =>
    (
      await api.get<{ id: number; file_name: string; code: string }[]>(
        `${root}/enrollments/${id}/members/${member}/reusable`,
      )
    ).data,
  reuse: async (id: number, member: number, kind: string, sourceId: number) =>
    api.post(
      `${root}/enrollments/${id}/members/${member}/documents/${kind}/reuse`,
      { sourceId },
    ),
  upload: async (id: number, member: number, kind: string, file: File) => {
    const data = new FormData();
    data.append("file", file);
    await api.post(
      `${root}/enrollments/${id}/members/${member}/documents/${kind}`,
      data,
      { headers: { "Content-Type": undefined } },
    );
  },
  download: async (id: number, member: number, kind: string) =>
    (
      await api.get<Blob>(
        `${root}/enrollments/${id}/members/${member}/documents/${kind}`,
        { responseType: "blob" },
      )
    ).data,
};
