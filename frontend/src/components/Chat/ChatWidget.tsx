import { useEffect, useRef, useState } from 'react'
import { Bot, MessageCircle, Minus } from 'lucide-react'
import { useChat } from '../../hooks/useChat'
import { CHAT_EVENTS } from '../../config'
import { useAuth } from '../../context/AuthContext'
import type { Role } from '../../types'
import MessageBubble from './MessageBubble'
import TypingIndicator from './TypingIndicator'
import ChatInput from './ChatInput'
import './Chat.css'

interface Props {
  role: Role
  defaultOpen?: boolean
}

const QUICK: Record<Role, string[]> = {
  guest: ['Điều kiện tốt nghiệp', 'Điều kiện xét tuyển', 'Quy chế học lại'],
  student: ['Điều kiện tốt nghiệp', 'Quy chế học lại', 'Điểm kỳ này'],
  advisor: ['Điều kiện tốt nghiệp', 'Quy chế học lại'],
  admin: ['Điều kiện tốt nghiệp', 'Quy chế học lại', 'Điều kiện xét tuyển'],
}

const WELCOME: Record<Role, string> = {
  guest: 'Xin chào! Mình giải đáp quy chế **tuyển sinh**. Bạn muốn hỏi gì?',
  student: 'Xin chào! Mình có thể giúp bạn tra cứu **điểm, lịch thi, học phí** và quy chế.',
  advisor: 'Xin chào! Mình là trợ lý, bạn có thể thử hỏi nhanh các quy chế tại đây.',
  admin: 'Chế độ thử bot: bạn có thể kiểm tra nhanh câu trả lời của trợ lý.',
}

/** Bong bóng chat nổi (góc phải dưới) – dùng cho khách, sinh viên và admin. */
export default function ChatWidget({ role, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen)
  const [unread, setUnread] = useState(!defaultOpen)
  const { user } = useAuth()
  const chat = useChat({ role, studentId: user?.studentId, welcome: WELCOME[role] })
  const bodyRef = useRef<HTMLDivElement>(null)
  const sendRef = useRef(chat.send)
  sendRef.current = chat.send

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [chat.messages, chat.typing, open])

  // Cho phép các trang khác mở khung chat / gửi sẵn một câu hỏi
  useEffect(() => {
    const onOpen = () => { setOpen(true); setUnread(false) }
    const onAsk = (e: Event) => {
      onOpen()
      const text = (e as CustomEvent<string>).detail
      if (text) void sendRef.current(text)
    }
    window.addEventListener(CHAT_EVENTS.open, onOpen)
    window.addEventListener(CHAT_EVENTS.ask, onAsk)
    return () => {
      window.removeEventListener(CHAT_EVENTS.open, onOpen)
      window.removeEventListener(CHAT_EVENTS.ask, onAsk)
    }
  }, [])

  const showQuick = chat.messages.length <= 1 && !chat.typing

  return (
    <>
      {open && (
        <section className="widget" aria-label="Trợ lý ảo">
          <header className="widget-head">
            <span className="widget-avatar"><Bot size={20} /><i className="online" /></span>
            <div>
              <b>{role === 'guest' ? 'Trợ lý tuyển sinh' : 'Trợ lý TNUT'}</b>
              <small>Trực tuyến · phản hồi trong vài giây</small>
            </div>
            <button className="widget-min" onClick={() => setOpen(false)} aria-label="Thu nhỏ"><Minus size={18} /></button>
          </header>

          <div className="widget-body" ref={bodyRef}>
            {chat.messages.map((m) => (
              <MessageBubble
                key={m.id}
                msg={m}
                compact
                canEscalate={role !== 'guest'}
                onRate={chat.rate}
                onEscalate={chat.escalate}
                onSuggest={chat.send} // <-- ĐÃ THÊM DÒNG NÀY
              />
            ))}
            {chat.typing && <TypingIndicator compact />}
          </div>

          {showQuick && (
            <div className="widget-quick">
              {QUICK[role].map((q) => (
                <button key={q} onClick={() => chat.send(q)}>{q}</button>
              ))}
            </div>
          )}

          <ChatInput compact disabled={chat.typing} onSend={(t, f) => chat.send(t, f)} />
          {role === 'guest' && (
            <div className="widget-note">Hỏi điểm, lịch thi: vui lòng đăng nhập</div>
          )}
        </section>
      )}

      {!open && (
        <button
          className="widget-fab"
          onClick={() => { setOpen(true); setUnread(false) }}
          aria-label="Mở trợ lý chat"
        >
          <MessageCircle size={26} />
          {unread && <i className="widget-badge" />}
        </button>
      )}
    </>
  )
}