import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  DirectCompose,
  DirectMessageBubble,
} from "../../pages/advisor/DirectChat";
import {
  studentAdvisorApi,
  type StudentThread,
} from "../../services/advisorChatService";
import { playSound } from "../../utils/sound";
import "./StudentAdvisor.css";

export default function StudentAdvisor() {
  const { user } = useAuth();
  const maSv = user?.studentId;
  const [thread, setThread] = useState<StudentThread | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bodyRef = useRef<HTMLDivElement>(null);
  const lastAdvisorId = useRef<string | null>(null);

  /* Ẩn footer + bong bóng chat nổi ở trang nhắn cố vấn */
  useEffect(() => {
    document.body.classList.add("inbox-open");
    return () => document.body.classList.remove("inbox-open");
  }, []);

  const refresh = useCallback(async () => {
    if (!maSv) return;
    try {
      const t = await studentAdvisorApi.thread(maSv); // mở trang = đã đọc tin của cố vấn
      setThread(t);
      setError("");
      // có tin mới từ cố vấn -> phát âm thanh
      const lastAdv =
        [...t.messages].reverse().find((m) => m.sender === "advisor")?.id ??
        null;
      if (
        lastAdvisorId.current !== null &&
        lastAdv &&
        lastAdv !== lastAdvisorId.current
      )
        playSound("receive");
      lastAdvisorId.current = lastAdv ?? lastAdvisorId.current ?? "";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được hội thoại");
    }
  }, [maSv]);

  useEffect(() => {
    refresh();
    const t = window.setInterval(refresh, 4000);
    return () => window.clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [thread?.messages.length]);

  const send = async () => {
    if (!maSv || !draft.trim() || busy) return;
    setBusy(true);
    try {
      await studentAdvisorApi.send(maSv, draft.trim());
      setDraft("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gửi thất bại");
    } finally {
      setBusy(false);
    }
  };

  if (!maSv) {
    return (
      <div className="sadv">
        <div className="sadv-card sadv-empty">
          Chỉ tài khoản sinh viên mới nhắn được cố vấn.
        </div>
      </div>
    );
  }

  const advisor = thread?.advisor;

  return (
    <div className="sadv">
      <div className="sadv-card">
        <header className="sadv-head">
          <span className="sadv-avatar">
            <UserRound size={20} />
          </span>
          <div>
            <b>{advisor?.name ?? "Cố vấn học tập"}</b>
            <small>
              {advisor
                ? "Cố vấn học tập của bạn"
                : "Bạn chưa được phân công cố vấn"}
            </small>
          </div>
        </header>

        <div className="sadv-body" ref={bodyRef}>
          {!thread && !error && <div className="sadv-empty">Đang tải...</div>}
          {thread && thread.messages.length === 0 && (
            <div className="sadv-empty">
              Chưa có tin nhắn. Hãy nhắn cho cố vấn, hoặc bấm{" "}
              <b>Chuyển cho cố vấn</b> ở một câu trả lời của{" "}
              <Link to="/student/chat">Trợ lý học vụ</Link> để gửi kèm nội dung
              đó.
            </div>
          )}
          {thread?.messages.map((m) => (
            <DirectMessageBubble
              key={m.id}
              m={m}
              mine={m.sender === "student"}
            />
          ))}
        </div>

        {error && <div className="sadv-error">{error}</div>}

        <DirectCompose
          value={draft}
          onChange={setDraft}
          onSend={send}
          disabled={busy || !advisor}
          placeholder={advisor ? undefined : "Bạn chưa có cố vấn để nhắn tin"}
        />
      </div>
    </div>
  );
}
