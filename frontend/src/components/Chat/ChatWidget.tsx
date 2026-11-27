import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Volume2, VolumeX, Loader2, RotateCcw } from "lucide-react"; // Thêm RotateCcw
import { CHAT_EVENTS } from "../../config";
import { useAuth } from "../../context/AuthContext";
import { useChatContext } from "../../context/ChatContext";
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

// Phải trùng với media query trong Chat.css
const MOBILE_QUERY = "(max-width: 480px), (pointer: coarse)";

// Khóa cuộn trang phía sau khi mở chat trên mobile
function useMobileScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked || !window.matchMedia(MOBILE_QUERY).matches) return;

    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const path = window.location.pathname;

    const prevBody = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    const prevHtmlOverflow = html.style.overflow;
    const prevOverscroll = html.style.overscrollBehavior;

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none"; // hạn chế kéo để tải lại trang
    Object.assign(body.style, {
      position: "fixed",
      top: `-${scrollY}px`,
      left: "0",
      right: "0",
      width: "100%",
      overflow: "hidden",
    });

    return () => {
      Object.assign(body.style, prevBody);
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevOverscroll;

      // Chỉ trả lại vị trí cuộn nếu vẫn đang ở trang cũ
      if (window.location.pathname === path) {
        const prevBehavior = html.style.scrollBehavior;
        html.style.scrollBehavior = "auto"; // tránh trang bị trượt khi đóng chat
        window.scrollTo(0, scrollY);
        html.style.scrollBehavior = prevBehavior;
      }
    };
  }, [locked]);
}

export default function ChatWidget({ role, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [unread, setUnread] = useState(!defaultOpen);
  const [sound, setSound] = useState(isSoundOn());
  useMobileScrollLock(open);
  const { user } = useAuth();
  const activeRole: Role = user?.role || role;

  const chat = useChatContext();

  const bodyRef = useRef<HTMLDivElement>(null);
  const lastBotIdRef = useRef<string | null>(null);
  const sendRef = useRef(chat.send);
  sendRef.current = chat.send;

  const welcomeMsg = getWelcomeMessage(activeRole, user?.name);
  // Nếu đang ở hội thoại trống thì hiện lời chào
  const displayMessages =
    chat.messages.length === 0
      ? [
          {
            id: "welcome-temp",
            role: "bot" as const,
            text: welcomeMsg,
            time: "",
          },
        ]
      : chat.messages;

  useEffect(() => {
    if (!bodyRef.current) return;
    const timer = setTimeout(() => {
      if (!bodyRef.current) return;
      const lastMessage = chat.messages[chat.messages.length - 1];
      if (!lastMessage) return;
      const isMobile = window.matchMedia("(pointer: coarse)").matches;
      if (isMobile) {
        if (lastMessage.role === "user") {
          bodyRef.current.scrollTo({
            top: bodyRef.current.scrollHeight,
            behavior: "smooth",
          });
          lastBotIdRef.current = null;
        } else if (
          lastMessage.role === "bot" ||
          lastMessage.role === "advisor"
        ) {
          if (lastMessage.id !== lastBotIdRef.current) {
            lastBotIdRef.current = lastMessage.id;
            const latestEl = bodyRef.current.querySelector(".is-latest");
            if (latestEl)
              latestEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      } else {
        bodyRef.current.scrollTo({
          top: bodyRef.current.scrollHeight,
          behavior: "smooth",
        });
      }
    }, 100);
    return () => clearTimeout(timer);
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

  const showQuick =
    !chat.loadingSidebar && chat.messages.length === 0 && !chat.typing;

  return (
    <>
      {open &&
        createPortal(
          <>
            {/* Lớp phủ: chặn tương tác bên ngoài, chạm vào thì thu nhỏ */}
            <div
              className="widget-backdrop"
              aria-hidden="true"
              onClick={() => setOpen(false)}
            />

            <section className="widget" aria-label="Trợ lý ảo">
              <header className="widget-head">
                <span className="widget-avatar">
                  <BotAvatar size={20} />
                  <i className="online" />
                </span>
                <div>
                  <b>
                    {activeRole === "guest"
                      ? "Trợ lý tuyển sinh"
                      : "Trợ lý ETALI"}
                  </b>
                  <small>Trực tuyến · phản hồi trong vài giây</small>
                </div>

                {/* NÚT RESET HỘI THOẠI MỚI */}
                <button
                  className="widget-min"
                  onClick={() => chat.newChat()}
                  title="Cuộc trò chuyện mới"
                >
                  <RotateCcw size={16} />
                </button>

                <button
                  className="widget-min"
                  onClick={() => {
                    const v = !sound;
                    setSound(v);
                    setSoundOn(v);
                  }}
                >
                  {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button className="widget-min" onClick={() => setOpen(false)}>
                  <Minus size={18} />
                </button>
              </header>

              <div className="widget-body" ref={bodyRef}>
                {chat.loadingSidebar ? (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      padding: 20,
                    }}
                  >
                    <Loader2 className="spin" />
                  </div>
                ) : (
                  displayMessages.map((m, index) => (
                    <MessageBubble
                      key={m.id}
                      msg={m}
                      compact
                      isLatest={index === displayMessages.length - 1}
                      canEscalate={activeRole !== "guest"}
                      onRate={chat.rate}
                      onEscalate={chat.escalate}
                      onSuggest={chat.send}
                    />
                  ))
                )}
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
                disabled={chat.typing || chat.loadingSidebar}
                onSend={(t, f) => chat.send(t, f)}
              />
              {activeRole === "guest" && (
                <div className="widget-note">
                  Hỏi điểm, lịch thi: vui lòng đăng nhập
                </div>
              )}
            </section>
          </>,
          document.body,
        )}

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
