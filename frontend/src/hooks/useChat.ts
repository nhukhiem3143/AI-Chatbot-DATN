import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  describeChatError, escalateToAdvisor, newId, sendFeedback, streamChat, timeLabel, fetchSuggestions,
  type HistoryTurn,
} from '../services/chatService'
import type { ChatMessage, Conversation, Role } from '../types'
import { playSound } from '../utils/sound'

interface Options {
  role: Role
  /** Mã sinh viên (nếu đã đăng nhập) – gửi kèm cho ai-service */
  studentId?: string
  /** Có welcome => chế độ widget (1 cuộc trò chuyện duy nhất, mở đầu bằng lời chào) */
  welcome?: string
}

const NEW_TITLE = 'Cuộc trò chuyện mới'
const MAX_HISTORY = 12 // ai-service chỉ dùng HISTORY_TURNS*2 tin gần nhất

function userMsg(text: string): ChatMessage {
  return { id: newId(), role: 'user', text, time: timeLabel() }
}

/** Đổi tin nhắn đã có sang history của ai-service (bỏ lời chào đầu, tin cố vấn, tin rỗng). */
function toHistory(msgs: ChatMessage[]): HistoryTurn[] {
  const turns: HistoryTurn[] = msgs
    .filter((m) => m.role !== 'advisor' && !m.error && m.text.trim())
    .map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
  while (turns.length && turns[0].role === 'assistant') turns.shift()
  return turns.slice(-MAX_HISTORY)
}

function buildInitial(welcome?: string): Conversation[] {
  if (welcome) {
    return [{ id: 'c-widget', title: 'Trợ lý', group: 'Hôm nay', messages: [{ id: newId(), role: 'bot', text: welcome, time: timeLabel() }] }]
  }
  const fresh: Conversation = { id: 'c-new', title: NEW_TITLE, group: 'Hôm nay', messages: [] }
  return [fresh]
}

export function useChat({ role, studentId, welcome }: Options) {
  const [conversations, setConversations] = useState<Conversation[]>(() => buildInitial(welcome))
  const [activeId, setActiveId] = useState<string>(() => conversations[0].id)
  const [typing, setTyping] = useState(false)
  const activeRef = useRef(activeId)
  activeRef.current = activeId
  const convRef = useRef(conversations)
  convRef.current = conversations
  const abortRef = useRef<AbortController | null>(null)
  // const suggestAbortRef = useRef<AbortController | null>(null) // <-- Đã xóa vì không dùng nữa
  const isWidget = Boolean(welcome)

  // Huỷ yêu cầu đang stream khi rời trang
  useEffect(() => () => {
    abortRef.current?.abort()
    // suggestAbortRef.current?.abort()
  }, [])

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0],
    [conversations, activeId],
  )

  const patch = useCallback((convId: string, fn: (c: Conversation) => Conversation) => {
    setConversations((cs) => cs.map((c) => (c.id === convId ? fn(c) : c)))
  }, [])

  const send = useCallback(
    async (text: string, files: File[] = []) => {
      const clean = text.trim()
      if (!clean && !files.length) return
      const convId = activeRef.current
      const history = toHistory(convRef.current.find((c) => c.id === convId)?.messages ?? [])
      const names = files.map((f) => f.name)
      const msg: ChatMessage = { ...userMsg(clean), attachments: names.length ? names : undefined }

      patch(convId, (c) => ({
        ...c,
        title: !isWidget && c.messages.length === 0 ? (clean || names[0]).slice(0, 34) : c.title,
        messages: [...c.messages, msg],
      }))

      playSound('send')

      if (!clean) {
        patch(convId, (c) => ({
          ...c,
          messages: [...c.messages, { id: newId(), role: 'bot', text: 'Mình đã nhận tệp đính kèm, nhưng hiện chỉ hỗ trợ trả lời câu hỏi bằng văn bản. Bạn hãy nhập câu hỏi nhé.', time: timeLabel() }],
        }))
        return
      }

      setTyping(true)
      const ctrl = new AbortController()
      abortRef.current = ctrl
      const botId = newId()
      const time = timeLabel()
      let acc = ''
      let started = false

      const upsert = (textNow: string, extra: Partial<ChatMessage> = {}) =>
        patch(convId, (c) => {
          const exists = c.messages.some((m) => m.id === botId)
          return {
            ...c,
            messages: exists
              ? c.messages.map((m) => (m.id === botId ? { ...m, text: textNow, ...extra } : m))
              : [...c.messages, { id: botId, role: 'bot', text: textNow, time, ...extra }],
          }
        })

      try {
        const { meta, extra } = await streamChat({
          text: clean,
          role,
          studentId,
          history,
          signal: ctrl.signal,
          onChunk: (chunk) => {
            acc += chunk
            if (!started) {
              started = true
              setTyping(false)
              playSound('receive')
            }
            upsert(acc)
          },
        })
        const finish: Partial<ChatMessage> = { ...extra }
        if (meta.action === 'ask_login') finish.cta = 'login'
        if (!started) upsert(acc || 'Mình chưa có câu trả lời cho câu hỏi này.', finish)
        else if (Object.keys(finish).length) upsert(acc, finish)

        // --- GỌI SUGGESTIONS (ĐÃ XÓA SIGNAL) ---
        if (meta.action !== 'ask_login' && meta.action !== 'refuse') {
          fetchSuggestions({
            message: clean,
            answer: acc,
            history,
            loggedIn: role !== 'guest',
          }).then((suggs) => {
            if (suggs.length > 0) {
              patch(convId, (c) => ({
                ...c,
                messages: c.messages.map((m) => (m.id === botId ? { ...m, suggestions: suggs } : m)),
              }))
            }
          })
        }
        // -----------------------
      } catch (e) {
        if (ctrl.signal.aborted) return
        const note = describeChatError(e)
        upsert(acc ? `${acc}\n\n${note}` : note, { error: true })
      } finally {
        if (!ctrl.signal.aborted) setTyping(false)
      }
    },
    [patch, role, studentId, isWidget],
  )

  const newChat = useCallback(() => {
    const current = convRef.current.find((c) => c.id === activeRef.current)
    if (current && current.messages.length === 0) return
    const id = `c-${Date.now()}`
    setConversations((cs) => [{ id, title: NEW_TITLE, group: 'Hôm nay', messages: [] }, ...cs])
    setActiveId(id)
  }, [])

  const rate = useCallback(
    (messageId: string, value: 'up' | 'down') => {
      patch(activeRef.current, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === messageId ? { ...m, feedback: m.feedback === value ? undefined : value } : m)),
      }))
      void sendFeedback(messageId, value)
    },
    [patch],
  )

  const escalate = useCallback(
    async (messageId: string) => {
      const convId = activeRef.current
      patch(convId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === messageId ? { ...m, escalated: true } : m)),
      }))
      await escalateToAdvisor(messageId)
      patch(convId, (c) => ({
        ...c,
        messages: [
          ...c.messages,
          { id: newId(), role: 'advisor', text: 'Mình đã chuyển câu hỏi của bạn cho **cố vấn học tập**. Cố vấn sẽ phản hồi trong thời gian sớm nhất.', time: timeLabel() },
        ],
      }))
    },
    [patch],
  )

  return { conversations, active, activeId, setActiveId, messages: active.messages, typing, send, newChat, rate, escalate }
}