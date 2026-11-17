import { useEffect, useRef, useState } from "react";
import { Minus, Volume2, VolumeX } from "lucide-react";
import { useChat } from "../../hooks/useChat";
import { CHAT_EVENTS } from "../../config";
import { useAuth } from "../../context/AuthContext";
import { isSoundOn, setSoundOn } from "../../utils/sound";
import type { Role } from "../../types";
import MessageBubble from "./MessageBubble";
import TypingIndicator from "./TypingIndicator";
import ChatInput from "./ChatInput";
import BotAvatar from "./BotAvatar";
import "./Chat.css";

const fabIcons = import.meta.glob<{ default: string }>(
  "../../assets/icons/chat-icon.{svg,png,jpg,jpeg,webp,gif}",
  { eager: true },
);
const fabIconUrl = Object.values(fabIcons)[0]?.default;

interface Props {
  role: Role;
  defaultOpen?: boolean;
}

const QUICK: Record<Role, string[]> = {
  guest: ["Điều kiện tốt nghiệp", "Điều kiện xét tuyển", "Quy chế học lại"],
  student: ["Điều kiện tốt nghiệp", "Quy chế học lại", "Điểm kỳ này"],
  advisor: ["Điều kiện tốt nghiệp", "Quy chế học lại"],
  admin: ["Điều kiện tốt nghiệp", "Quy chế học lại", "Điều kiện xét tuyển"],
};

// Hàm tạo lời chào động dựa trên Tên người dùng
function getWelcomeMessage(role: Role, userName?: string): string {
  const name = userName ? ` **${userName}**` : "";
  switch (role) {
    case "student":
      return `Xin chào${name}! Mình có thể giúp bạn tra cứu **điểm, lịch thi, học phí** và quy chế.`;
    case "advisor":
      return `Xin chào${name}! Mình là trợ lý, bạn có thể thử hỏi nhanh các quy chế tại đây.`;
    case "admin":
      return `Chế độ thử bot: Chào${name}, bạn có thể kiểm tra nhanh câu trả lời của trợ lý.`;
    default:
      return `Xin chào${name}! Mình giải đáp quy chế **tuyển sinh**. Bạn muốn hỏi gì?`;
  }
}

/** Bong bóng chat nổi (góc phải dưới) – dùng cho khách, sinh viên và admin. */
export default function ChatWidget({ role, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [unread, setUnread] = useState(!defaultOpen);
  const [sound, setSound] = useState(isSoundOn());
  const { user } = useAuth();

  // Lấy role thực tế (nếu đã đăng nhập thì dùng role của user, chưa thì dùng prop role)
  const activeRole: Role = user?.role || role;

  // CHỈ truyền studentId khi role là 'student'
  const studentId = activeRole === "student" ? user?.studentId : undefined;

  const chat = useChat({
    role: activeRole,
    studentId: studentId,
    welcome: getWelcomeMessage(activeRole, user?.name),
  });

  const bodyRef = useRef<HTMLDivElement>(null);
  const lastBotIdRef = useRef<string | null>(null);
  const sendRef = useRef(chat.send);
  sendRef.current = chat.send;

  useEffect(() => {
    if (!bodyRef.current) return;

    const lastMessage = chat.messages[chat.messages.length - 1];
    if (!lastMessage) return;

    // Kiểm tra xem có phải thiết bị di động không
    const isMobile = window.matchMedia("(pointer: coarse)").matches;

    if (isMobile) {
      // --- LOGIC DÀNH RIÊNG CHO MOBILE ---
      if (lastMessage.role === "user") {
        // User vừa gửi -> Cuộn xuống đáy
        bodyRef.current.scrollTo({
          top: bodyRef.current.scrollHeight,
          behavior: "smooth",
        });
        lastBotIdRef.current = null;
      } else if (lastMessage.role === "bot" || lastMessage.role === "advisor") {
        // Bot vừa bắt đầu trả lời -> Nhảy lên ĐẦU tin nhắn Bot
        if (lastMessage.id !== lastBotIdRef.current) {
          lastBotIdRef.current = lastMessage.id;

          const latestEl = bodyRef.current.querySelector(".is-latest");
          if (latestEl) {
            latestEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
        // Trong lúc stream (id trùng), không làm gì cả để màn hình đứng yên
      }
    } else {
      // --- LOGIC DÀNH CHO MÁY TÍNH (PC) ---
      // Luôn cuộn xuống đáy mỗi khi có tin nhắn mới hoặc đang stream
      bodyRef.current.scrollTo({
        top: bodyRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [chat.messages, chat.typing, open]);

  useEffect(() => {
    const onOpen = () => {
      setOpen(true);
      setUnread(false);
    };
    const onAsk = (e: Event) => {
      onOpen();
      const text = (e as CustomEvent<string>).detail;
      if (text) void sendRef.current(text);
    };
    window.addEventListener(CHAT_EVENTS.open, onOpen);
    window.addEventListener(CHAT_EVENTS.ask, onAsk);
    return () => {
      window.removeEventListener(CHAT_EVENTS.open, onOpen);
      window.removeEventListener(CHAT_EVENTS.ask, onAsk);
    };
  }, []);

  const showQuick = chat.messages.length <= 1 && !chat.typing;

  return (
    <>
      {/* 1. Khung chat lớn */}
      {open && (
        <section className="widget" aria-label="Trợ lý ảo">
          <header className="widget-head">
            <span className="widget-avatar">
              <BotAvatar size={20} />
              <i className="online" />
            </span>
            <div>
              <b>
                {activeRole === "guest" ? "Trợ lý tuyển sinh" : "Trợ lý TNUT"}
              </b>
              <small>Trực tuyến · phản hồi trong vài giây</small>
            </div>
            <button
              className="widget-min"
              onClick={() => {
                const v = !sound;
                setSound(v);
                setSoundOn(v);
              }}
              aria-label={sound ? "Tắt tiếng" : "Bật tiếng"}
            >
              {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              className="widget-min"
              onClick={() => setOpen(false)}
              aria-label="Thu nhỏ"
            >
              <Minus size={18} />
            </button>
          </header>

          <div className="widget-body" ref={bodyRef}>
            {chat.messages.map((m, index) => (
              <MessageBubble
                key={m.id}
                msg={m}
                compact
                isLatest={index === chat.messages.length - 1}
                canEscalate={activeRole !== "guest"}
                onRate={chat.rate}
                onEscalate={chat.escalate}
                onSuggest={chat.send}
              />
            ))}
            {chat.typing && <TypingIndicator compact />}
          </div>

          {showQuick && (
            <div className="widget-quick">
              {QUICK[activeRole].map((q) => (
                <button key={q} onClick={() => chat.send(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}

          <ChatInput
            compact
            disabled={chat.typing}
            onSend={(t, f) => chat.send(t, f)}
          />
          {activeRole === "guest" && (
            <div className="widget-note">
              Hỏi điểm, lịch thi: vui lòng đăng nhập
            </div>
          )}
        </section>
      )}

      {/* 2. Nút FAB */}
      {!open && (
        <div className="widget-fab-wrap">
          <div className="widget-greeting">
            👋 <b>{user?.name ? `Chào ${user.name}` : "Xin chào!"}</b>
          </div>
          <button
            className="widget-fab"
            onClick={() => {
              setOpen(true);
              setUnread(false);
            }}
            aria-label="Mở trợ lý chat"
          >
            {fabIconUrl ? (
              <img src={fabIconUrl} alt="" className="widget-fab-img" />
            ) : (
              <BotAvatar size={28} />
            )}
            {unread && <i className="widget-badge" />}
          </button>
        </div>
      )}
    </>
  );
}
