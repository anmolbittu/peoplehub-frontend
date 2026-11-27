import api from "./api";
import type { AssistantChatResponse } from "../types";

export interface AssistantChatPayload {
  message: string;
  contextEmployeeId?: number | null;
}

export const assistantService = {
  async chat(payload: AssistantChatPayload, signal?: AbortSignal) {
    const { data } = await api.post<AssistantChatResponse>(
      "/assistant/chat",
      payload,
      { signal },
    );
    return data;
  },
};
