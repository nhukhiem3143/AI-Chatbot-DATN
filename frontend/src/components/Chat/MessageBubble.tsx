import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Copy,
  FileText,
  Headset,
  Lightbulb,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import type { ChatMessage } from "../../types";
import DataCard from "./DataCards";
import Markdown from "./Markdown";
import BotAvatar from "./BotAvatar";

interface Props {
  msg: ChatMessage;
  compact?: boolean;
  canEscalate?: boolean;
  userInitial?: string;
  isLatest?: boolean;
  /** Chế độ chỉ xem (trang cố vấn): ẩn nút Thích / Chuyển cố vấn, chỉ giữ Sao chép */
  readOnly?: boolean;
  onRate?: (id: string, v: "up" | "down") => void;
  onEscalate?: (id: string) => void;
  onSuggest?: (text: string) => void;
}

/* Ảnh user: thả file vào src/assets/icons/user.png (hoặc .svg) — tự động dùng */
const userIcons = import.meta.glob<{ default: string }>(
  "../../assets/icons/student.{svg,png,jpg,jpeg,webp,gif}",
  { eager: true },
);
const userIconUrl = Object.values(userIcons)[0]?.default;

/* ---------------------------------------------------------
 * Tách câu trả lời thành: đoạn markdown thường + hộp "Lưu ý" / "Mẹo".
 * Chỉ thay đổi cách HIỂN THỊ, không đổi nội dung msg.text.
 * --------------------------------------------------------- */
type Kind = "md" | "warn" | "tip";
interface Part {
  kind: Kind;
  text: string;
}

const CALLOUT_RE = /^\s*(?:⚠️?|💡)\s*/u;
const LABEL_RE =
  /^(?:\*\*)?(?:lưu ý quan trọng|lưu ý|chú ý|tip thực tế|tip|mẹo nhỏ|mẹo)(?:\*\*)?\s*[:：]\s*(?:\*\*)?\s*/iu;
const CHECK_RE = /^(\s*(?:[-*+]|\d+\.)\s+)(?:✅|✔️?|☑️)\s*/gmu;

function splitParts(raw: string): Part[] {
  const tagged: { kind: Kind; group: number; text: string }[] = [];
  let mode: Kind = "md";
  let group = 0;
  let fence = false;

  for (const line of raw.split("\n")) {
    if (/^\s*```/.test(line)) fence = !fence;

    if (!fence && CALLOUT_RE.test(line)) {
      mode = line.trim().startsWith("💡") ? "tip" : "warn";
      group += 1;
      tagged.push({ kind: mode, group, text: line.replace(CALLOUT_RE, "") });
      continue;
    }
    if (mode !== "md") {
      if (line.trim() === "") {
        mode = "md";
        tagged.push({ kind: "md", group: 0, text: line });
      } else {
        tagged.push({ kind: mode, group, text: line });
      }
      continue;
    }
    tagged.push({ kind: "md", group: 0, text: line });
  }

  const parts: Part[] = [];
  let i = 0;
  while (i < tagged.length) {
    const { kind, group: g } = tagged[i];
    const lines: string[] = [];
    while (
      i < tagged.length &&
      tagged[i].kind === kind &&
      tagged[i].group === g
    ) {
      lines.push(tagged[i].text);
      i += 1;
    }
    let text = lines.join("\n").trim();
    if (kind === "md") text = text.replace(CHECK_RE, "$1");
    else text = text.replace(LABEL_RE, "");
    if (text) parts.push({ kind, text });
  }
  return parts;
}

/* Sao chép an toàn: clipboard API chỉ chạy ở HTTPS/localhost,
 * còn lại dùng textarea + execCommand làm phương án dự phòng. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* rơi xuống phương án dự phòng */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function MessageBubble({
  msg,
  compact,
  canEscalate = true,
  userInitial = "B",
  isLatest,
  readOnly = false,
  onRate = () => {},
  onEscalate = () => {},
  onSuggest = () => {},
}: Props) {
  const [copied, setCopied] = useState(false);
  const parts = useMemo(() => splitParts(msg.text ?? ""), [msg.text]);

  const copyTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const copy = async () => {
    const ok = await copyText(msg.text ?? "");
    if (!ok) return;
    setCopied(true);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  if (msg.role === "user") {
    return (
      <div className={`msg msg-user ${isLatest ? "is-latest" : ""}`}>
        <div className="msg-body">
          {msg.attachments?.map((a) => (
            <div key={a} className="msg-file">
              <FileText size={14} /> {a}
            </div>
          ))}
          {msg.text && <div className="bubble bubble-plain">{msg.text}</div>}
          <span className="msg-time">{msg.time}</span>
        </div>
        {!compact && (
          <span className="msg-avatar msg-avatar-user">
            {userIconUrl ? <img src={userIconUrl} alt="" /> : userInitial}
          </span>
        )}
      </div>
    );
  }

  const isAdvisor = msg.role === "advisor";

  return (
    <div
      className={`msg msg-bot ${isAdvisor ? "msg-advisor" : ""} ${isLatest ? "is-latest" : ""}`}
    >
      <span
        className={`msg-avatar ${isAdvisor ? "msg-avatar-advisor" : "msg-avatar-bot"}`}
      >
        <BotAvatar
          variant={isAdvisor ? "advisor" : "bot"}
          size={compact ? 14 : 18}
        />
      </span>

      <div className="msg-body">
        <div className="msg-name">
          {isAdvisor ? "Cố vấn học tập" : "Trợ lý ETALI"}
        </div>

        <div className={`bubble ${msg.error ? "bubble-error" : ""}`}>
          {parts.length === 0 ? (
            <Markdown text={msg.text} />
          ) : (
            parts.map((p, i) =>
              p.kind === "md" ? (
                <Markdown key={i} text={p.text} />
              ) : (
                <div key={i} className={`callout callout-${p.kind}`}>
                  <div className="callout-ico" aria-hidden="true">
                    {p.kind === "warn" ? (
                      "!"
                    ) : (
                      <Lightbulb size={compact ? 15 : 18} />
                    )}
                  </div>
                  <div className="callout-main">
                    <div className="callout-title">
                      {p.kind === "warn" ? "Lưu ý quan trọng" : "Mẹo nhỏ"}
                    </div>
                    <Markdown text={p.text} />
                  </div>
                </div>
              ),
            )
          )}

          {msg.cta === "login" && (
            <Link to="/login" className="btn btn-primary btn-sm msg-cta">
              Đăng nhập để tiếp tục
            </Link>
          )}

          {msg.card && <DataCard card={msg.card} />}

          {msg.sources && msg.sources.length > 0 && (
            <div className="msg-sources">
              <span>Nguồn:</span>
              {msg.sources.map((s) => (
                <em key={s}>
                  <FileText size={11} /> {s}
                </em>
              ))}
            </div>
          )}

          {isLatest && msg.suggestions && msg.suggestions.length > 0 && (
            <div className="suggest-chips">
              {msg.suggestions.map((s) => (
                <button
                  key={s}
                  className="suggest-chip"
                  onClick={() => onSuggest(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {!isAdvisor && (
          <div className="msg-actions">
            <button type="button" onClick={copy} title="Sao chép">
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {!compact && (copied ? "Đã chép" : "Sao chép")}
            </button>
            {!readOnly && (
              <button
                type="button"
                className={msg.feedback === "up" ? "on" : ""}
                onClick={() => onRate(msg.id, "up")}
                title="Hữu ích"
              >
                <ThumbsUp size={13} />
                {!compact && "Hữu ích"}
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                className={msg.feedback === "down" ? "on down" : ""}
                onClick={() => onRate(msg.id, "down")}
                title="Chưa tốt"
              >
                <ThumbsDown size={13} />
              </button>
            )}
            {canEscalate && !readOnly && (
              <button
                type="button"
                className={msg.escalated ? "on" : ""}
                disabled={msg.escalated}
                onClick={() => onEscalate(msg.id)}
                title="Chuyển cho cố vấn"
              >
                <Headset size={13} />
                {msg.escalated
                  ? "Đã chuyển"
                  : compact
                    ? ""
                    : "Chuyển cho cố vấn"}
              </button>
            )}
            <span className="msg-time">{msg.time}</span>
          </div>
        )}
        {isAdvisor && <span className="msg-time">{msg.time}</span>}
      </div>
    </div>
  );
}
