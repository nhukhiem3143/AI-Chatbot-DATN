import type { BotReply, ChatMessage, Role } from '../types'
import { apiClient, sleep, withFallback } from './apiClient'
import { semesterGrades, upcomingExams } from './mockData'
import { AI_URL, CHAT_MOCK } from '../config'

/* =========================================================
 *  Gọi ai-service:  POST {AI_URL}/api/chat
 *  Body : { message, logged_in, ma_sv?, history:[{role:'user'|'assistant', content}] }
 *  Trả về: text/plain được STREAM từng đoạn.
 *  Header: X-Intent, X-Route, X-Action (reply | refuse | ask_login | clarify | sql | llm_fallback | rag | llm_rag)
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
  /** Gọi mỗi khi nhận thêm một đoạn chữ */
  onChunk: (chunk: string) => void
}

export interface StreamResult {
  meta: StreamMeta
  /** Chỉ có ở chế độ mock (thẻ bảng điểm, nguồn...) */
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
  if (CHAT_MOCK) return mockStream(args)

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

  // Trình duyệt không có ReadableStream -> đọc một lần
  if (!res.body) {
    onChunk(await res.text())
    return { meta }
  }

  // Dùng fetch (không dùng axios) vì axios không đọc được stream trên trình duyệt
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
 *  Escalate / feedback: ai-service chưa có endpoint này,
 *  hiện chỉ gọi khi VITE_USE_MOCK=false (nếu lỗi thì bỏ qua).
 * --------------------------------------------------------- */
export async function escalateToAdvisor(messageId: string): Promise<void> {
  await withFallback(
    () => apiClient.post<void>('/chat/escalate', { messageId }),
    () => sleep(300),
  )
}

export async function sendFeedback(messageId: string, value: 'up' | 'down'): Promise<void> {
  await withFallback(
    () => apiClient.post<void>('/chat/feedback', { messageId, value }),
    () => undefined,
  )
}

/* =========================================================
 *  Chế độ mock (VITE_CHAT_MOCK=true): trả lời mẫu theo từ khóa
 * ========================================================= */
const strip = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')

const LOGIN_HINT =
  'Để xem thông tin cá nhân như **điểm số** hoặc **lịch thi**, bạn vui lòng **đăng nhập** bằng tài khoản sinh viên nhé.'

export function generateReply(text: string, role: Role): BotReply {
  const q = strip(text)
  const loggedIn = role !== 'guest'

  if (/^(hi|hello|xin chao|chao)\b/.test(q)) {
    return { role: 'bot', text: 'Xin chào! Mình là trợ lý ảo của TNUT. Bạn cần hỗ trợ về **tuyển sinh**, **học vụ** hay **học phí**?' }
  }
  if (q.includes('diem')) {
    if (!loggedIn) return { role: 'bot', text: LOGIN_HINT }
    return { role: 'bot', text: 'Đây là bảng điểm học kỳ gần nhất của bạn:', card: { type: 'grades', title: 'Điểm học kỳ gần nhất', rows: semesterGrades }, sources: ['Quy chế đào tạo, Điều 22'] }
  }
  if (q.includes('lich thi') || q.includes('thi')) {
    if (!loggedIn) return { role: 'bot', text: LOGIN_HINT }
    return { role: 'bot', text: 'Bạn có **3 lịch thi** sắp tới:', card: { type: 'exams', items: upcomingExams }, sources: ['Thông báo lịch thi cuối kỳ'] }
  }
  if (q.includes('no mon') || q.includes('tien do') || q.includes('tin chi') || q.includes('con no')) {
    if (!loggedIn) return { role: 'bot', text: LOGIN_HINT }
    return { role: 'bot', text: 'Tiến độ học tập hiện tại của bạn như sau:', card: { type: 'progress', earned: 72, total: 130, debts: [] }, sources: ['Chương trình đào tạo ngành'] }
  }
  if (q.includes('hoc phi')) {
    return { role: 'bot', text: 'Học phí được tính theo **số tín chỉ đăng ký** trong từng học kỳ.\nMức thu cụ thể và hạn nộp được công bố trong thông báo học phí hiện hành của nhà trường.', sources: ['Thông báo học phí', 'Quy chế đào tạo, Điều 5'] }
  }
  if (q.includes('dieu kien') || q.includes('xet tuyen')) {
    return { role: 'bot', text: 'Điều kiện xét tuyển hệ đào tạo từ xa gồm:\n- Đã tốt nghiệp THPT hoặc tương đương\n- Hoàn thiện hồ sơ đăng ký theo hướng dẫn\n- Đáp ứng yêu cầu riêng của từng ngành (nếu có)', sources: ['Đề án tuyển sinh'] }
  }
  if (q.includes('ho so') || q.includes('nhap hoc')) {
    return { role: 'bot', text: 'Hồ sơ đăng ký thường gồm:\n- Phiếu đăng ký xét tuyển\n- Bản sao bằng tốt nghiệp và học bạ\n- Giấy tờ tùy thân và ảnh thẻ', sources: ['Đề án tuyển sinh', 'Câu hỏi thường gặp tuyển sinh'] }
  }
  return { role: 'bot', text: 'Mình chưa chắc chắn về câu hỏi này. Bạn có thể diễn đạt lại, hoặc **chuyển cho cố vấn học tập** để được hỗ trợ trực tiếp.' }
}

async function mockStream({ text, role, signal, onChunk }: StreamArgs): Promise<StreamResult> {
  await sleep(600)
  const reply = generateReply(text, role)
  const words = reply.text.split(/(\s+)/)
  for (let i = 0; i < words.length; i += 3) {
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError')
    onChunk(words.slice(i, i + 3).join(''))
    await sleep(35)
  }
  const needLogin = role === 'guest' && reply.text === LOGIN_HINT
  return {
    meta: { intent: 'mock', route: 'mock', action: needLogin ? 'ask_login' : 'rag' },
    extra: { card: reply.card, sources: reply.sources },
  }
}

/* ---------- tiện ích cho hook ---------- */
let seq = 0
export const newId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`
export const timeLabel = () =>
  new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

export type { ChatMessage }

// --- THÊM VÀO CUỐI FILE chatService.ts ---
export async function fetchSuggestions({
  message, answer, history, loggedIn, signal
}: {
  message: string, answer: string, history: HistoryTurn[], loggedIn: boolean, signal?: AbortSignal
}): Promise<string[]> {
  if (CHAT_MOCK) {
    // Trả mock data nếu đang test UI
    await sleep(500)
    return ["Quy trình chuyển ngành?", "Học phí ngành mới", "Điều kiện năm 2 là gì?"]
  }

  try {
    const res = await fetch(`${AI_URL}/api/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, answer, history, logged_in: loggedIn }),
      signal
    })
    if (!res.ok) return []
    const data = await res.json()
    return data.suggestions || []
  } catch (error) {
    return [] // Lỗi hoặc bị abort thì trả mảng rỗng
  }
}