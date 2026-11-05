import { useEffect, useRef, useState } from 'react'
import { Minus, Volume2, VolumeX } from 'lucide-react'
import { useChat } from '../../hooks/useChat'
import { CHAT_EVENTS } from '../../config'
import { useAuth } from '../../context/AuthContext'
import { isSoundOn, setSoundOn } from '../../utils/sound'
import type { Role } from '../../types'
import MessageBubble from './MessageBubble'
import TypingIndicator from './TypingIndicator'
import ChatInput from './ChatInput'
import BotAvatar from './BotAvatar'
import './Chat.css'

/* Ảnh icon cho nút chat nổi — thả file vào src/assets/icons/chat-icon.* */
const fabIcons = import.meta.glob<{ default: string }>(
  '../../assets/icons/chat-icon.{svg,png,jpg,jpeg,webp,gif}',
  { eager: true },
)
const fabIconUrl = Object.values(fabIcons)[0]?.default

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
  const [sound, setSound] = useState(isSoundOn())
  const { user } = useAuth()
  const chat = useChat({ role, studentId: user?.studentId, welcome: WELCOME[role] })
  const bodyRef = useRef<HTMLDivElement>(null)
  const sendRef = useRef(chat.send)
  sendRef.current = chat.send

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [chat.messages, chat.typing, open])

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
      {/* 1. Khung chat lớn (chỉ hiện khi open = true) */}
      {open && (
        <section className="widget" aria-label="Trợ lý ảo">
          <header className="widget-head">
            <span className="widget-avatar"><BotAvatar size={20} /><i className="online" /></span>
            <div>
              <b>{role === 'guest' ? 'Trợ lý tuyển sinh' : 'Trợ lý TNUT'}</b>
              <small>Trực tuyến · phản hồi trong vài giây</small>
            </div>
            <button
              className="widget-min"
              onClick={() => { const v = !sound; setSound(v); setSoundOn(v) }}
              aria-label={sound ? 'Tắt tiếng' : 'Bật tiếng'}
            >
              {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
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
                onSuggest={chat.send}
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

      {/* 2. Nút FAB & Bong bóng chat (chỉ hiện khi open = false) */}
      {!open && (
        <div className="widget-fab-wrap">
          <div className="widget-greeting">
            👋 <b>Xin chào!</b>
          </div>
          <button
            className="widget-fab"
            onClick={() => { setOpen(true); setUnread(false) }}
            aria-label="Mở trợ lý chat"
          >
            {fabIconUrl ? <img src={fabIconUrl} alt="" className="widget-fab-img" /> : <BotAvatar size={28} />}
            {unread && <i className="widget-badge" />}
          </button>
        </div>
      )}
    </>
  )
}