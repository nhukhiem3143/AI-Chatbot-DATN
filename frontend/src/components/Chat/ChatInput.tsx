import { useRef, useState, type KeyboardEvent } from "react";
import { Send } from "lucide-react";
import "./ChatInput.css";

interface Props {
  // Giữ chữ ký cũ (text, files) để ChatPage/ChatWidget không phải sửa; files luôn là []
  onSend: (text: string, files: File[]) => void;
  disabled?: boolean;
  placeholder?: string;
  compact?: boolean;
  /** @deprecated đã bỏ tính năng gửi file, giữ lại để không lỗi TypeScript nếu nơi khác còn truyền */
  allowAttach?: boolean;
}

export default function ChatInput({
  onSend,
  disabled,
  placeholder = "Nhập câu hỏi...",
  compact,
}: Props) {
  const [text, setText] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const canSend = !disabled && text.trim().length > 0;

  const submit = () => {
    if (!canSend) return;
    onSend(text, []);
    setText("");
    if (areaRef.current) areaRef.current.style.height = "auto";
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const grow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  return (
    <div className={`chat-input ${compact ? "compact" : ""}`}>
      <div className="chat-input-row">
        <textarea
          ref={areaRef}
          rows={1}
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value);
            grow(e.target);
          }}
          onKeyDown={onKey}
        />
        <button
          className="chat-send"
          disabled={!canSend}
          onClick={submit}
          aria-label="Gửi"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
