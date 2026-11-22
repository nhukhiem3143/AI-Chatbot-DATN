// src/components/Advisor/DirectChat.tsx
// Thành phần dùng chung cho chat Sinh viên <-> Cố vấn (cả hai trang)
import { useRef } from "react";
import { CornerUpRight, Send } from "lucide-react";
// Dùng đúng component hiển thị tin nhắn của chatbot cho phần chuyển tiếp từ bot
// Nếu thư mục khác tên "Chat" thì sửa đường dẫn này
import MessageBubble from "../../components/Chat/MessageBubble";
import { clock, type DirectMessage } from "../../services/advisorChatService";
import "./DirectChat.css";

interface BubbleProps {
  m: DirectMessage;
  /** tin của chính người đang xem (hiện bên phải) */
  mine: boolean;
}

export function DirectMessageBubble({ m, mine }: BubbleProps) {
  const time = clock(m.at);

  if (m.kind === "forward") {
    return (
      <div className={`dmsg ${mine ? "dmsg-mine" : "dmsg-theirs"}`}>
        <div className="dfwd">
          <div className="dfwd-label">
            <CornerUpRight size={13} /> Chuyển tiếp từ Trợ lý ETALI
          </div>
          {m.refQuestion && (
            <MessageBubble
              readOnly
              compact
              canEscalate={false}
              msg={{ id: `${m.id}-q`, role: "user", text: m.refQuestion, time }}
            />
          )}
          <MessageBubble
            readOnly
            compact
            canEscalate={false}
            msg={{ id: m.id, role: "bot", text: m.content, time }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`dmsg ${mine ? "dmsg-mine" : "dmsg-theirs"}`}>
      <div className="dbubble">{m.content}</div>
      <span className="dtime">
        {time}
        {mine && m.read ? " · Đã xem" : ""}
      </span>
    </div>
  );
}

interface ComposeProps {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled?: boolean;
  placeholder?: string;
}

export function DirectCompose({
  value,
  onChange,
  onSend,
  disabled,
  placeholder,
}: ComposeProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="dcompose">
      <textarea
        ref={ref}
        rows={1}
        value={value}
        placeholder={placeholder ?? "Nhập tin nhắn..."}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (!disabled && value.trim()) onSend();
          }
        }}
      />
      <button
        className="btn btn-primary"
        onClick={onSend}
        disabled={disabled || !value.trim()}
      >
        <Send size={16} /> Gửi
      </button>
    </div>
  );
}
