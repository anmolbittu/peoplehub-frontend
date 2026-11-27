import api from "./api";
import type { Asset, AssetAssignment } from "../types";

export interface AssetPayload {
  assetCode: string;
  assetName: string;
  assetType: string;
  serialNumber?: string;
  purchaseDate?: string;
  purchaseCost?: number;
  notes?: string;
}

export const assetService = {
  async list() {
    const { data } = await api.get<Asset[]>("/assets");
    return data;
  },

  async create(payload: AssetPayload) {
    const { data } = await api.post<Asset>("/assets", payload);
    return data;
  },

  async assign(
    assetId: number,
    payload: {
      employeeId: number;
      assignedDate: string;
      conditionOnAssignment?: string;
      remarks?: string;
    },
  ) {
    const { data } = await api.post<AssetAssignment>(
      `/assets/${assetId}/assign`,
      payload,
    );
    return data;
  },

  async returnAsset(
    assignmentId: number,
    payload: {
      returnedDate?: string;
      conditionOnReturn?: string;
      remarks?: string;
    },
  ) {
    const { data } = await api.post<AssetAssignment>(
      `/assets/assignments/${assignmentId}/return`,
      payload,
    );
    return data;
  },

  async mine() {
    const { data } = await api.get<AssetAssignment[]>("/assets/me");
    return data;
  },

  async forEmployee(employeeId: number) {
    const { data } = await api.get<AssetAssignment[]>(
      `/assets/employee/${employeeId}`,
    );
    return data;
  },
};
