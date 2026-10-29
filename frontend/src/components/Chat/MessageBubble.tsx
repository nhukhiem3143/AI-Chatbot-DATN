import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Check, Copy, FileText, Headset, ThumbsDown, ThumbsUp, UserRound } from 'lucide-react'
import type { ChatMessage } from '../../types'
import DataCard from './DataCards'
import Markdown from './Markdown'

interface Props {
  msg: ChatMessage
  compact?: boolean
  canEscalate?: boolean
  userInitial?: string
  onRate: (id: string, v: 'up' | 'down') => void
  onEscalate: (id: string) => void
}

export default function MessageBubble({ msg, compact, canEscalate = true, userInitial = 'B', onRate, onEscalate }: Props) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg.text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard bị chặn */
    }
  }

  if (msg.role === 'user') {
    return (
      <div className="msg msg-user">
        <div className="msg-body">
          {msg.attachments?.map((a) => (
            <div key={a} className="msg-file"><FileText size={14} /> {a}</div>
          ))}
          {msg.text && <div className="bubble bubble-plain">{msg.text}</div>}
          <span className="msg-time">{msg.time}</span>
        </div>
        {!compact && <span className="msg-avatar msg-avatar-user">{userInitial}</span>}
      </div>
    )
  }

  const isAdvisor = msg.role === 'advisor'
  return (
    <div className={`msg msg-bot ${isAdvisor ? 'msg-advisor' : ''}`}>
      <span className={`msg-avatar ${isAdvisor ? 'msg-avatar-advisor' : 'msg-avatar-bot'}`}>
        {isAdvisor ? <UserRound size={compact ? 14 : 17} /> : <Bot size={compact ? 14 : 17} />}
      </span>
      <div className="msg-body">
        <div className="msg-name">{isAdvisor ? 'Cố vấn học tập' : 'Trợ lý TNUT'}</div>
        <div className={`bubble ${msg.error ? 'bubble-error' : ''}`}>
          <Markdown text={msg.text} />
          {msg.cta === 'login' && (
            <Link to="/login" className="btn btn-primary btn-sm msg-cta">Đăng nhập để tiếp tục</Link>
          )}
          {msg.card && <DataCard card={msg.card} />}
          {msg.sources && msg.sources.length > 0 && (
            <div className="msg-sources">
              <span>Nguồn:</span>
              {msg.sources.map((s) => (
                <em key={s}><FileText size={11} /> {s}</em>
              ))}
            </div>
          )}
        </div>

        {!isAdvisor && (
          <div className="msg-actions">
            <button onClick={copy} title="Sao chép">
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {!compact && (copied ? 'Đã chép' : 'Sao chép')}
            </button>
            <button className={msg.feedback === 'up' ? 'on' : ''} onClick={() => onRate(msg.id, 'up')} title="Hữu ích">
              <ThumbsUp size={13} />{!compact && 'Hữu ích'}
            </button>
            <button className={msg.feedback === 'down' ? 'on down' : ''} onClick={() => onRate(msg.id, 'down')} title="Chưa tốt">
              <ThumbsDown size={13} />
            </button>
            {canEscalate && (
              <button
                className={msg.escalated ? 'on' : ''}
                disabled={msg.escalated}
                onClick={() => onEscalate(msg.id)}
                title="Chuyển cho cố vấn"
              >
                <Headset size={13} />
                {msg.escalated ? 'Đã chuyển' : compact ? '' : 'Chuyển cho cố vấn'}
              </button>
            )}
            <span className="msg-time">{msg.time}</span>
          </div>
        )}
        {isAdvisor && <span className="msg-time">{msg.time}</span>}
      </div>
    </div>
  )
}
