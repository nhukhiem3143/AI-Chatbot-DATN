import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { ArrowLeft, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { COLORS, tooltipStyle } from "../../components/Charts/chartTheme";
import { DirectCompose, DirectMessageBubble } from "./DirectChat";
import {
  advisorChatApi,
  shortTime,
  type ChatDetail,
  type Contact,
} from "../../services/advisorChatService";
import { playSound } from "../../utils/sound";
import "./AdvisorInbox.css";

const initial = (name: string) =>
  (name.trim().split(" ").slice(-1)[0]?.[0] ?? "?").toUpperCase();
const dash = (v: unknown) =>
  v === null || v === undefined || v === "" ? "—" : String(v);

export default function AdvisorChat() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [selMa, setSelMa] = useState<string | null>(null);
  const [detail, setDetail] = useState<ChatDetail | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const prevUnread = useRef<number | null>(null);
  const contactsRef = useRef<Contact[]>([]);
  contactsRef.current = contacts;

  /* ---------- Bấm từ chuông header: /advisor?sv=MSSV -> mở sẵn chat sinh viên đó ---------- */
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const sv = searchParams.get("sv");
    if (sv) {
      setSelMa(sv);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  /* ---------- Ẩn footer ở trang nhắn tin ---------- */
  useEffect(() => {
    document.body.classList.add("inbox-open");
    return () => document.body.classList.remove("inbox-open");
  }, []);

  /* ---------- Danh sách sinh viên (kiểu Zalo) ---------- */
  const refreshContacts = useCallback(async () => {
    try {
      const list = await advisorChatApi.contacts();
      setContacts(list);
      setError("");
      // có tin mới ở sinh viên khác -> phát âm thanh
      const total = list.reduce((a, c) => a + c.unread, 0);
      if (prevUnread.current !== null && total > prevUnread.current)
        playSound("receive");
      prevUnread.current = total;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được danh sách");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshContacts();
    const t = window.setInterval(refreshContacts, 4000);
    return () => window.clearInterval(t);
  }, [refreshContacts]);

  const totalUnread = contacts.reduce((a, c) => a + c.unread, 0);
  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return contacts.filter((c) => {
      if (onlyUnread && c.unread === 0) return false;
      if (
        kw &&
        !`${c.hoTen} ${c.maSv} ${c.tenLop ?? c.maLop ?? ""}`
          .toLowerCase()
          .includes(kw)
      )
        return false;
      return true;
    });
  }, [contacts, q, onlyUnread]);
  const sel = contacts.find((c) => c.maSv === selMa);

  /* ---------- Chat với sinh viên đang chọn ---------- */
  const refreshDetail = useCallback(
    async (maSv: string) => {
      try {
        const d = await advisorChatApi.chat(maSv); // mở chat = đã đọc
        setDetail(d);
        // vừa đọc xong -> xoá số chưa đọc trong danh sách
        if ((contactsRef.current.find((c) => c.maSv === maSv)?.unread ?? 0) > 0)
          refreshContacts();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Không tải được hội thoại");
      }
    },
    [refreshContacts],
  );

  useEffect(() => {
    if (!selMa) {
      setDetail(null);
      return;
    }
    setDetail(null);
    refreshDetail(selMa);
    const t = window.setInterval(() => refreshDetail(selMa), 3000);
    return () => window.clearInterval(t);
  }, [selMa, refreshDetail]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [detail?.messages.length, selMa]);

  /* ---------- Gửi tin ---------- */
  const draft = selMa ? (drafts[selMa] ?? "") : "";
  const send = async () => {
    if (!selMa || !draft.trim() || busy) return;
    const ma = selMa;
    const text = draft.trim();
    setBusy(true);
    try {
      await advisorChatApi.send(ma, text);
      setDrafts((d) => ({ ...d, [ma]: "" }));
      await Promise.all([refreshDetail(ma), refreshContacts()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gửi thất bại");
    } finally {
      setBusy(false);
    }
  };

  const p = detail?.profile;
  const hasChart = !!p && p.gpaHistory.length > 1;

  return (
    <div className={`inbox advisor-chat ${sel ? "has-chat" : ""}`}>
      <aside className="inbox-list">
        <h2>Giải đáp sinh viên</h2>
        <label className="inbox-search">
          <Search size={15} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm sinh viên..."
          />
        </label>
        <div className="inbox-filter">
          <button
            className={!onlyUnread ? "on" : ""}
            onClick={() => setOnlyUnread(false)}
          >
            Tất cả
          </button>
          <button
            className={onlyUnread ? "on" : ""}
            onClick={() => setOnlyUnread(true)}
          >
            Chưa đọc {totalUnread > 0 && <em>{totalUnread}</em>}
          </button>
        </div>
        {error && (
          <div className="empty" style={{ color: "var(--rose)" }}>
            {error}
          </div>
        )}
        <div className="inbox-items">
          {loading && <div className="empty">Đang tải...</div>}
          {!loading && list.length === 0 && (
            <div className="empty">Không có sinh viên nào</div>
          )}
          {list.map((c) => (
            <button
              key={c.maSv}
              className={`contact ${selMa === c.maSv ? "on" : ""} ${c.unread > 0 ? "unread" : ""}`}
              onClick={() => setSelMa(c.maSv)}
            >
              <span className="avatar sm">{initial(c.hoTen)}</span>
              <div className="contact-main">
                <div className="contact-top">
                  <b>{c.hoTen}</b>
                  <time>{shortTime(c.lastAt)}</time>
                </div>
                <div className="contact-bottom">
                  <span className="contact-preview">
                    {c.lastContent ? (
                      `${c.lastSender === "advisor" ? "Bạn: " : ""}${c.lastContent}`
                    ) : (
                      <i>{c.tenLop ?? c.maLop ?? c.maSv}</i>
                    )}
                  </span>
                  {c.unread > 0 && (
                    <span className="unread-badge">
                      {c.unread > 99 ? "99+" : c.unread}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {sel ? (
        <section className="inbox-thread">
          <header>
            <button
              type="button"
              className="inbox-back"
              onClick={() => setSelMa(null)}
              aria-label="Quay lại danh sách"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <b>{sel.hoTen}</b>
              <small>
                {sel.maSv} · {dash(sel.tenLop ?? sel.maLop)}
              </small>
            </div>
          </header>

          <div className="thread-body" ref={bodyRef}>
            {!detail && <div className="empty">Đang tải hội thoại...</div>}
            {detail && detail.messages.length === 0 && (
              <div className="empty">
                Chưa có tin nhắn. Hãy gửi lời chào đến sinh viên.
              </div>
            )}
            {detail?.messages.map((m) => (
              <DirectMessageBubble
                key={m.id}
                m={m}
                mine={m.sender === "advisor"}
              />
            ))}
          </div>

          <DirectCompose
            value={draft}
            onChange={(v) => setDrafts((d) => ({ ...d, [sel.maSv]: v }))}
            onSend={send}
            disabled={busy}
          />
        </section>
      ) : (
        <section className="inbox-thread inbox-empty">
          {loading ? "Đang tải..." : "Chọn một sinh viên để bắt đầu trò chuyện"}
        </section>
      )}

      {sel && (
        <aside className="inbox-profile">
          <h3>Hồ sơ sinh viên</h3>
          <dl>
            <div>
              <dt>MSSV</dt>
              <dd>{sel.maSv}</dd>
            </div>
            <div>
              <dt>Lớp</dt>
              <dd style={{ fontSize: 12, textAlign: "right" }}>
                {dash(p?.tenLop ?? sel.tenLop ?? sel.maLop)}
              </dd>
            </div>
            <div>
              <dt>Khóa</dt>
              <dd>{dash(p?.namNhapHoc)}</dd>
            </div>
            <div>
              <dt>Trạng thái</dt>
              <dd>{dash(p?.trangThai)}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd style={{ fontSize: 12, wordBreak: "break-all" }}>
                {dash(p?.email)}
              </dd>
            </div>
            <div>
              <dt>SĐT</dt>
              <dd>{dash(p?.sdt)}</dd>
            </div>
            <div>
              <dt>GPA</dt>
              <dd>{p?.gpa != null ? p.gpa.toFixed(2) : "—"}</dd>
            </div>
            <div>
              <dt>Tín chỉ</dt>
              <dd>{dash(p?.credits)}</dd>
            </div>
            <div>
              <dt>Môn nợ</dt>
              <dd>{dash(p?.debts)}</dd>
            </div>
            {p?.warning && (
              <div>
                <dt>Cảnh báo</dt>
                <dd>
                  <span
                    className={`badge badge-${p.warning === "Không" ? "green" : "rose"}`}
                  >
                    {p.warning}
                  </span>
                </dd>
              </div>
            )}
          </dl>
          {hasChart && p && (
            <div className="mini-chart">
              <small>Xu hướng GPA</small>
              <ResponsiveContainer width="100%" height={80}>
                <LineChart
                  data={p.gpaHistory.map((v, i) => ({ i: i + 1, v }))}
                  margin={{ top: 6, right: 6, left: 6, bottom: 0 }}
                >
                  <YAxis hide domain={["dataMin - 0.3", "dataMax + 0.3"]} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number) => [v, "GPA"]}
                    labelFormatter={(l) => `Kỳ ${l}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="v"
                    stroke={(p.gpa ?? 4) < 2.5 ? COLORS.rose : COLORS.primary}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
