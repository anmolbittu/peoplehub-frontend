import api from "./api";

export interface OptionalHolidayPolicy {
  annualQuota: number;
  approvalRequired: boolean;
}
export interface OptionalHolidayRequest {
  id: number;
  employeeId: number;
  employeeName: string;
  holidayId: number;
  holidayName: string;
  holidayDate: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  reason: string | null;
  reviewRemarks: string | null;
  createdAt: string;
}
export interface OptionalHolidayOverview {
  policy: OptionalHolidayPolicy;
  year: number;
  used: number;
  pending: number;
  remaining: number;
  requests: OptionalHolidayRequest[];
}

export const optionalHolidayService = {
  async policy(): Promise<OptionalHolidayPolicy> {
    const { data } = await api.get<OptionalHolidayPolicy>(
      "/optional-holidays/policy",
    );
    return data;
  },
  async setPolicy(
    input: OptionalHolidayPolicy,
  ): Promise<OptionalHolidayPolicy> {
    const { data } = await api.put<OptionalHolidayPolicy>(
      "/optional-holidays/policy",
      input,
    );
    return data;
  },
  async mine(year: number): Promise<OptionalHolidayOverview> {
    const { data } = await api.get<OptionalHolidayOverview>(
      "/optional-holidays/me",
      { params: { year } },
    );
    return data;
  },
  async apply(
    holidayId: number,
    reason: string,
  ): Promise<OptionalHolidayRequest> {
    const { data } = await api.post<OptionalHolidayRequest>(
      "/optional-holidays/requests",
      { holidayId, reason },
    );
    return data;
  },
  async cancel(id: number): Promise<OptionalHolidayRequest> {
    const { data } = await api.post<OptionalHolidayRequest>(
      `/optional-holidays/requests/${id}/cancel`,
    );
    return data;
  },
  async requests(year: number): Promise<OptionalHolidayRequest[]> {
    const { data } = await api.get<OptionalHolidayRequest[]>(
      "/optional-holidays/manage/requests",
      { params: { year } },
    );
    return data;
  },
  async decide(
    id: number,
    action: "approve" | "reject",
    remarks: string,
  ): Promise<OptionalHolidayRequest> {
    const { data } = await api.post<OptionalHolidayRequest>(
      `/optional-holidays/requests/${id}/${action}`,
      { remarks },
    );
    return data;
  },
};
