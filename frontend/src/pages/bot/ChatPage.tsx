import { useEffect, useRef, useState } from "react";
import {
  BookOpenCheck,
  CalendarClock,
  GraduationCap,
  History,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../hooks/useChat";
import { isSoundOn, setSoundOn } from "../../utils/sound";
import MessageBubble from "../../components/Chat/MessageBubble";
import TypingIndicator from "../../components/Chat/TypingIndicator";
import ChatInput from "../../components/Chat/ChatInput";
import "../../components/Chat/Chat.css";
import "./ChatPage.css";
import botImg from "../../assets/icons/chat-icon-noback.gif";
import BotAvatar from "../../components/Chat/BotAvatar";

const SUGGESTIONS = [
  {
    icon: GraduationCap,
    color: "blue",
    title: "Điểm kỳ này của tôi",
    sub: "Xem bảng điểm",
    q: "Điểm kỳ này của tôi",
  },
  {
    icon: CalendarClock,
    color: "teal",
    title: "Điều kiện tốt nghiệp",
    sub: "Quy chế đào tạo",
    q: "Điều kiện tốt nghiệp là gì?",
  },
  {
    icon: BookOpenCheck,
    color: "violet",
    title: "Quy chế học lại",
    sub: "Học lại, cải thiện điểm",
    q: "Quy chế học lại như thế nào?",
  },
];

/** Trang chat lớn: lịch sử bên trái, khung hội thoại ở giữa. */
export default function ChatPage({ testMode = false }: { testMode?: boolean }) {
  const { user } = useAuth();
  const role = user?.role ?? "guest";

  // CHỈ truyền studentId khi role là 'student'
  const studentId = role === "student" ? user?.studentId : undefined;

  const chat = useChat({ role, studentId });
  const [showHistory, setShowHistory] = useState(false);
  const [sound, setSound] = useState(isSoundOn());
  const endRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null); // <-- THÊM DÒNG NÀY
  const lastBotIdRef = useRef<string | null>(null);

  const firstName = user?.name.split(" ").slice(-1)[0] ?? "bạn";
  const initial = firstName[0] ?? "B";
  const empty = chat.messages.length === 0;

  useEffect(() => {
    if (!threadRef.current) return;

    const lastMessage = chat.messages[chat.messages.length - 1];
    if (!lastMessage) return;

    // Kiểm tra xem có phải thiết bị di động không
    const isMobile = window.matchMedia("(pointer: coarse)").matches;

    if (isMobile) {
      // --- LOGIC DÀNH RIÊNG CHO MOBILE ---
      if (lastMessage.role === "user") {
        endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
        lastBotIdRef.current = null;
      } else if (lastMessage.role === "bot" || lastMessage.role === "advisor") {
        if (lastMessage.id !== lastBotIdRef.current) {
          lastBotIdRef.current = lastMessage.id;

          const latestEl = threadRef.current.querySelector(".is-latest");
          if (latestEl) {
            latestEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      }
    } else {
      // --- LOGIC DÀNH CHO MÁY TÍNH (PC) ---
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [chat.messages, chat.typing, chat.activeId]);

  const groups = (["Hôm nay", "Tuần trước"] as const)
    .map((g) => ({ g, items: chat.conversations.filter((c) => c.group === g) }))
    .filter((x) => x.items.length);

  return (
    <div className="chatpage">
      <aside className={`chat-history ${showHistory ? "open" : ""}`}>
        <button
          className="btn btn-primary chat-new"
          onClick={() => {
            chat.newChat();
            setShowHistory(false);
          }}
        >
          <Plus size={16} /> Cuộc trò chuyện mới
        </button>
        <div className="chat-history-scroll">
          {groups.map(({ g, items }) => (
            <div key={g}>
              <div className="chat-history-group">{g}</div>
              {items.map((c) => (
                <button
                  key={c.id}
                  className={`chat-history-item ${c.id === chat.activeId ? "on" : ""}`}
                  onClick={() => {
                    chat.setActiveId(c.id);
                    setShowHistory(false);
                  }}
                >
                  {c.title}
                </button>
              ))}
            </div>
          ))}
        </div>
      </aside>

      <section className="chat-main">
        <div className="cp-topbar">
          <button
            className="btn btn-outline btn-sm chat-history-toggle"
            onClick={() => setShowHistory((s) => !s)}
          >
            <History size={15} /> Lịch sử
          </button>

          <span className="cp-avatar">
            <span className="cp-avatar-img">
              <BotAvatar size={26} />
            </span>
            <i className="cp-avatar-dot" />
          </span>

          <div className="cp-title">
            <b>{testMode ? "Thử bot" : "Trợ lý TNUT"}</b>
            <small>
              <span className="cp-online">Trực tuyến</span> · phản hồi trong vài
              giây
            </small>
          </div>

          <button
            className="cp-sound"
            onClick={() => {
              const v = !sound;
              setSound(v);
              setSoundOn(v);
            }}
            aria-label={sound ? "Tắt tiếng" : "Bật tiếng"}
          >
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>

        <div className="chat-scroll">
          {empty ? (
            <div className="chat-welcome">
              <span className="welcome-orb">
                <img src={botImg} alt="Trợ lý TNUT" />
              </span>
              <h1>
                {testMode
                  ? "Thử nghiệm trợ lý"
                  : `Chào ${firstName}, mình giúp được gì?`}
              </h1>
              <p>Hỏi về điểm, lịch thi, học phí hoặc quy chế</p>
              <div className="suggest-grid">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.title}
                    className={`suggest suggest-${s.color}`}
                    onClick={() => chat.send(s.q)}
                  >
                    <span className="suggest-ico">
                      <s.icon size={18} />
                    </span>

                    <div className="suggest-text">
                      <b>{s.title}</b>
                      <small>{s.sub}</small>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="chat-thread" ref={threadRef}>
              {chat.messages.map((m, index) => (
                <MessageBubble
                  key={m.id}
                  msg={m}
                  userInitial={initial}
                  isLatest={index === chat.messages.length - 1}
                  onRate={chat.rate}
                  onEscalate={chat.escalate}
                  onSuggest={chat.send}
                />
              ))}
              {chat.typing && <TypingIndicator />}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="chat-dock">
          <ChatInput
            onSend={(t, f) => chat.send(t, f)}
            disabled={chat.typing}
            placeholder="Nhập câu hỏi..."
          />
          <small>
            Trợ lý có thể nhầm lẫn. Với vấn đề quan trọng, hãy chuyển cho cố vấn
            để xác nhận.
          </small>
        </div>
      </section>
    </div>
  );
}
