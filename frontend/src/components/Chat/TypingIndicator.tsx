import BotAvatar from './BotAvatar'

export default function TypingIndicator({ compact }: { compact?: boolean }) {
  return (
    <div className="msg msg-bot">
      <span className="msg-avatar msg-avatar-bot"><BotAvatar size={compact ? 14 : 17} /></span>
      <div className="msg-body">
        <div className="bubble typing" aria-label="Trợ lý đang soạn câu trả lời">
          <i /><i /><i />
        </div>
      </div>
    </div>
  )
}