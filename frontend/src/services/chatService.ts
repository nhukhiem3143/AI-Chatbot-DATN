import type { BotReply, ChatMessage, Role } from '../types'
import { apiClient } from './apiClient'
import { AI_URL } from '../config'

/* =========================================================
 *  Gọi ai-service:  POST {AI_URL}/api/chat
 *  (Phần streamChat giữ nguyên vì cần fetch để đọc stream)
 * ========================================================= */

export interface HistoryTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface StreamMeta {
  intent: string
  route: string
  action: string
}

export interface StreamArgs {
  text: string
  role: Role
  studentId?: string
  history: HistoryTurn[]
  signal?: AbortSignal
  onChunk: (chunk: string) => void
}

export interface StreamResult {
  meta: StreamMeta
  extra?: Pick<BotReply, 'card' | 'sources'>
}

export class ChatError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

export function describeChatError(e: unknown): string {
  const status = e instanceof ChatError ? e.status : undefined
  if (status && [502, 503, 504].includes(status)) {
    return '⚠️ Trợ lý đang khởi động hoặc tạm thời không phản hồi. Lần chạy đầu cần vài phút để tải mô hình, bạn vui lòng thử lại sau.'
  }
  if (status) return `⚠️ Trợ lý trả về lỗi (mã ${status}). Vui lòng thử lại.`
  return '⚠️ Không kết nối được tới trợ lý. Hãy kiểm tra ai-service đã chạy chưa (docker compose ps) rồi thử lại.'
}

export async function streamChat(args: StreamArgs): Promise<StreamResult> {
  const { text, role, studentId, history, signal, onChunk } = args
  const loggedIn = role !== 'guest'

  let res: Response
  try {
    res = await fetch(`${AI_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        logged_in: loggedIn,
        ...(loggedIn && studentId ? { ma_sv: studentId } : {}),
        history,
      }),
      signal,
    })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new ChatError('network')
  }
  if (!res.ok) throw new ChatError(res.statusText || 'http', res.status)

  const meta: StreamMeta = {
    intent: res.headers.get('X-Intent') ?? '',
    route: res.headers.get('X-Route') ?? '',
    action: res.headers.get('X-Action') ?? '',
  }

  if (!res.body) {
    onChunk(await res.text())
    return { meta }
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    const chunk = decoder.decode(value, { stream: true })
    if (chunk) onChunk(chunk)
  }
  const tail = decoder.decode()
  if (tail) onChunk(tail)
  return { meta }
}

/* ---------------------------------------------------------
 *  Escalate / feedback
 * --------------------------------------------------------- */
export async function escalateToAdvisor(messageId: string): Promise<void> {
  await apiClient.post<void>('/chat/escalate', { messageId })
}

export async function sendFeedback(messageId: string, value: 'up' | 'down'): Promise<void> {
  await apiClient.post<void>('/chat/feedback', { messageId, value })
}

/* ---------- tiện ích cho hook ---------- */
let seq = 0
export const newId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`
export const timeLabel = () =>
  new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

export type { ChatMessage }

/* ---------------------------------------------------------
 *  GỢI Ý CÂU HỎI (Đã sửa chuẩn xác với apiClient.ts của bạn)
 * --------------------------------------------------------- */
export async function fetchSuggestions({
  message, answer, history, loggedIn
}: {
  message: string
  answer: string
  history: HistoryTurn[]
  loggedIn: boolean
}): Promise<string[]> {
  try {
    // apiClient.post nhận 2 tham số và trả về trực tiếp data (không bọc .data)
    // Khai báo generic <{ suggestions: string[] }> để TypeScript biết kiểu dữ liệu trả về
    const res = await apiClient.post<{ suggestions: string[] }>('/chatbot/suggest', {
      message,
      answer,
      history,
      logged_in: loggedIn
    });

    // Trả về mảng suggestions
    return res?.suggestions || [];
  } catch (error) {
    console.error("Lỗi khi lấy gợi ý:", error);
    return [];
  }
}