import type { BotReply, ChatMessage, Role } from "../types";
import { apiClient } from "./apiClient";
import { AI_URL } from "../config";

export interface HistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface StreamMeta {
  intent: string;
  route: string;
  action: string;
}

export interface StreamArgs {
  text: string;
  role: Role;
  studentId?: string;
  userId: string; // <-- QUAN TRỌNG: BẮT BUỘC PHẢI CÓ
  history: HistoryTurn[];
  signal?: AbortSignal;
  conversationId?: string | null;
  onChunk: (chunk: string) => void;
}

export interface StreamResult {
  meta: StreamMeta;
  extra?: Pick<BotReply, "card" | "sources">;
  conversationId?: string | null;
  /** message_id của câu trả lời bot nếu AI service gửi header X-Message-Id */
  messageId?: string | null;
}

export class ChatError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export function describeChatError(e: unknown): string {
  const status = e instanceof ChatError ? e.status : undefined;
  if (status && [502, 503, 504].includes(status)) {
    return "⚠️ Trợ lý đang khởi động hoặc tạm thời không phản hồi...";
  }
  if (status) return `⚠️ Trợ lý trả về lỗi (mã ${status}). Vui lòng thử lại.`;
  return "⚠️ Không kết nối được tới trợ lý...";
}

export async function streamChat(args: StreamArgs): Promise<StreamResult> {
  const {
    text,
    role,
    studentId,
    userId,
    history,
    signal,
    conversationId,
    onChunk,
  } = args;
  const loggedIn = role !== "guest";

  let res: Response;
  try {
    res = await fetch(`${AI_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        logged_in: loggedIn,
        ...(loggedIn && studentId ? { ma_sv: studentId } : {}),
        history,
        conversation_id: conversationId,
        user_id: userId, // <-- GỬI USER_ID LÊN BACKEND
      }),
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ChatError("network");
  }
  if (!res.ok) throw new ChatError(res.statusText || "http", res.status);

  const meta: StreamMeta = {
    intent: res.headers.get("X-Intent") ?? "",
    route: res.headers.get("X-Route") ?? "",
    action: res.headers.get("X-Action") ?? "",
  };

  const newConvId = res.headers.get("X-Conversation-Id");
  const messageId = res.headers.get("X-Message-Id");

  if (!res.body) {
    onChunk(await res.text());
    return { meta, conversationId: newConvId, messageId };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    if (chunk) onChunk(chunk);
  }
  const tail = decoder.decode();
  if (tail) onChunk(tail);

  return { meta, conversationId: newConvId, messageId };
}

/** Chuyển hội thoại cho cố vấn (ghi vào chat_conversations.status). */
export async function escalateToAdvisor(args: {
  userId: string;
  conversationId: string;
  messageId?: string | null;
}): Promise<void> {
  await apiClient.post<void>("/chatbot/escalate", {
    user_id: args.userId,
    conversation_id: args.conversationId,
    message_id: args.messageId ?? null,
  });
}

/** value = null nghĩa là bỏ đánh giá (xoá khỏi chat_feedbacks). */
export async function sendFeedback(args: {
  userId: string;
  conversationId: string;
  messageId: string;
  value: "up" | "down" | null;
}): Promise<void> {
  await apiClient.post<void>("/chatbot/feedback", {
    user_id: args.userId,
    conversation_id: args.conversationId,
    message_id: args.messageId,
    value: args.value,
  });
}

/** Lấy danh sách message_id (DB) của các tin nhắn bot theo thứ tự thời gian. */
export async function fetchBotMessageIds(convId: string): Promise<string[]> {
  const meta = await fetchMessageMeta(convId);
  return meta
    .filter((m) => m.role !== "user" && m.role !== "advisor")
    .map((m) => m.message_id);
}

interface MessageMeta {
  message_id: string;
  role: string;
  rating: number | null;
}

/** id thật + đánh giá của từng tin nhắn (backend: GET /chatbot/message-meta/:id) */
async function fetchMessageMeta(convId: string): Promise<MessageMeta[]> {
  try {
    const res = await apiClient.get<{ success: boolean; data: MessageMeta[] }>(
      `/chatbot/message-meta/${convId}`,
    );
    return res.success && res.data ? res.data : [];
  } catch {
    return [];
  }
}

let seq = 0;
export const newId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;
export const timeLabel = () =>
  new Date().toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });

export type { ChatMessage };

export async function fetchSuggestions({
  message,
  answer,
  history,
  loggedIn,
}: {
  message: string;
  answer: string;
  history: HistoryTurn[];
  loggedIn: boolean;
}): Promise<string[]> {
  try {
    const res = await apiClient.post<{ suggestions: string[] }>(
      "/chatbot/suggest",
      {
        message,
        answer,
        history,
        logged_in: loggedIn,
      },
    );
    return res?.suggestions || [];
  } catch (error) {
    console.error("[Chat] fetchSuggestions lỗi:", error);
    return [];
  }
}

export async function fetchChatHistory(convId: string): Promise<ChatMessage[]> {
  try {
    const res = await apiClient.get<{ success: boolean; data: any[] }>(
      `/chatbot/messages/${convId}`,
    );
    if (res.success && res.data) {
      // API cũ có thể không trả message_id -> lấy từ /message-meta (cùng thứ tự)
      const needMeta = res.data.some((m: any) => m.message_id == null);
      const meta = needMeta ? await fetchMessageMeta(convId) : [];
      const aligned = meta.length === res.data.length;
      return res.data.map((m: any, i: number) => ({
        id: newId(),
        dbId:
          m.message_id != null
            ? String(m.message_id)
            : aligned
              ? meta[i].message_id
              : undefined,
        role:
          m.role === "user" ? "user" : m.role === "advisor" ? "advisor" : "bot",
        text: m.message,
        feedback: ((m.rating ?? (aligned ? meta[i].rating : null)) === 1
          ? "up"
          : (m.rating ?? (aligned ? meta[i].rating : null)) === -1
            ? "down"
            : undefined) as "up" | "down" | undefined,
        time: m.created_at
          ? new Date(m.created_at).toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : timeLabel(),
      }));
    }
    return [];
  } catch (error) {
    return [];
  }
}

export async function fetchConversations(userId: string): Promise<any[]> {
  try {
    const res = await apiClient.get<{ success: boolean; data: any[] }>(
      `/chatbot/conversations/${userId}`,
    );
    if (res.success && res.data) {
      return res.data.map((c: any) => ({
        id: c.conversation_id,
        title: c.title || "Hội thoại",
        group:
          c.last_activity === new Date().toISOString().split("T")[0]
            ? "Hôm nay"
            : "Tuần trước",
        messages: [],
      }));
    }
    return [];
  } catch (error) {
    return [];
  }
}
