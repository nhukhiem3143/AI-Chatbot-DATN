import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { ArrowLeft, CheckCheck, Hand, Send, Undo2 } from "lucide-react";
// Dùng đúng component hiển thị tin nhắn của chatbot (markdown, ô Lưu ý/Mẹo, avatar)
// Nếu thư mục khác tên "Chat" thì sửa đường dẫn này cho khớp chỗ đặt MessageBubble.tsx
import MessageBubble from "../../components/Chat/MessageBubble";
import { COLORS, tooltipStyle } from "../../components/Charts/chartTheme";
import {
  advisorApi,
  timeAgo,
  type TicketDetail,
  type TicketSummary,
  type TicketTab,
} from "../../services/advisorInboxService";
import "./AdvisorInbox.css";

const TABS: { key: TicketTab; label: string }[] = [
  { key: "new", label: "Cần trả lời" },
  { key: "doing", label: "Đang xử lý" },
  { key: "done", label: "Đã xong" },
];
const reasonTone = (r: string) =>
  r.includes("Cảnh báo") ? "rose" : r.includes("Bot") ? "amber" : "blue";
const agoText = (iso: string) => {
  const a = timeAgo(iso);
  return a === "vừa xong" ? a : `${a} trước`;
};
const initial = (name: string) =>
  (name.trim().split(" ").slice(-1)[0]?.[0] ?? "?").toUpperCase();
const dash = (v: unknown) =>
  v === null || v === undefined || v === "" ? "—" : String(v);

export default function AdvisorInbox() {
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TicketTab>("new");
  const [selId, setSelId] = useState<string | null>(null);
  const [showThread, setShowThread] = useState(false); // mobile: đang mở hội thoại
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const noteLoadedFor = useRef<string | null>(null);
  const noteDirty = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  /* ---------- Ẩn footer ở trang hộp thư ---------- */
  useEffect(() => {
    document.body.classList.add("inbox-open");
    return () => document.body.classList.remove("inbox-open");
  }, []);

  /* ---------- Danh sách ticket (dữ liệu thật) ---------- */
  const refreshList = useCallback(async () => {
    try {
      setTickets(await advisorApi.list());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được hộp thư");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshList();
    const t = window.setInterval(refreshList, 10000);
    return () => window.clearInterval(t);
  }, [refreshList]);

  const list = useMemo(
    () => tickets.filter((t) => t.status === tab),
    [tickets, tab],
  );
  const sel = tickets.find((t) => t.id === selId) ?? list[0];
  const selectedId = sel?.id;
  const count = (s: TicketTab) => tickets.filter((t) => t.status === s).length;
  const draft = selectedId ? (drafts[selectedId] ?? "") : "";

  /* ---------- Chi tiết hội thoại ---------- */
  const refreshDetail = useCallback(async (id: string) => {
    try {
      const d = await advisorApi.detail(id);
      setDetail(d.messages ? d : { messages: [], note: "" });
      if (noteLoadedFor.current !== id) {
        noteLoadedFor.current = id;
        noteDirty.current = false;
        setNote(d.note || "");
      }
    } catch {
      /* giữ dữ liệu cũ, lần poll sau thử lại */
    }
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    setDetail(null);
    noteLoadedFor.current = null;
    refreshDetail(selectedId);
    const t = window.setInterval(() => refreshDetail(selectedId), 5000);
    return () => window.clearInterval(t);
  }, [selectedId, refreshDetail]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [detail?.messages.length, selectedId]);

  /* ---------- Ghi chú nội bộ (tự lưu sau 800ms) ---------- */
  useEffect(() => {
    if (!selectedId || !noteDirty.current) return;
    const t = window.setTimeout(() => {
      advisorApi
        .saveNote(selectedId, note)
        .catch(() => setError("Không lưu được ghi chú"));
      noteDirty.current = false;
    }, 800);
    return () => window.clearTimeout(t);
  }, [note, selectedId]);

  /* ---------- Hành động ---------- */
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      after?.();
      await refreshList();
      if (selectedId) await refreshDetail(selectedId);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Thao tác thất bại");
    } finally {
      setBusy(false);
    }
  };

  const takeOver = () =>
    sel &&
    run(
      () => advisorApi.take(sel.id),
      () => setTab("doing"),
    );
  const giveBack = () =>
    sel &&
    run(
      () => advisorApi.giveBack(sel.id),
      () => setTab("done"),
    );
  const send = () => {
    if (!sel || !draft.trim()) return;
    const id = sel.id;
    run(
      () => advisorApi.reply(id, draft.trim()),
      () => {
        setDrafts((d) => ({ ...d, [id]: "" }));
        setTab("doing");
      },
    );
  };

  const p = sel?.profile;
  const hasChart = !!p && p.gpaHistory.length > 1;

  return (
    <div className={`inbox ${sel && showThread ? "has-chat" : ""}`}>
      <aside className="inbox-list">
        <h2>Hộp thư cố vấn</h2>
        <div className="inbox-tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={tab === t.key ? "on" : ""}
              onClick={() => setTab(t.key)}
            >
              {t.label} <em>{count(t.key)}</em>
            </button>
          ))}
        </div>
        {error && (
          <div className="empty" style={{ color: "var(--rose)" }}>
            {error}
          </div>
        )}
        <div className="inbox-items">
          {loading && <div className="empty">Đang tải...</div>}
          {!loading && list.length === 0 && (
            <div className="empty">Không có yêu cầu nào</div>
          )}
          {list.map((t) => (
            <button
              key={t.id}
              className={`ticket ${sel?.id === t.id ? "on" : ""}`}
              onClick={() => {
                setSelId(t.id);
                setShowThread(true);
              }}
            >
              <span className="avatar sm">{initial(t.student)}</span>
              <div>
                <b>{t.student}</b>
                <small>
                  <span className={`dot dot-${reasonTone(t.reason)}`} />{" "}
                  {t.reason} · {timeAgo(t.lastActivity)}
                </small>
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
              onClick={() => setShowThread(false)}
              aria-label="Quay lại danh sách"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <b>{sel.student}</b>
              <small>
                {sel.reason} · {agoText(sel.lastActivity)}
              </small>
            </div>
            {sel.status === "new" && (
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={takeOver}
              >
                <Hand size={16} /> Tiếp quản
              </button>
            )}
            {sel.status === "doing" && (
              <span className="badge badge-amber">Đang xử lý</span>
            )}
            {sel.status === "done" && (
              <span className="badge badge-green">
                <CheckCheck size={13} /> Đã xong
              </span>
            )}
          </header>

          <div className="thread-body" ref={bodyRef}>
            {!detail && <div className="empty">Đang tải hội thoại...</div>}
            {detail?.messages.map((m) => (
              <MessageBubble
                key={m.id}
                readOnly
                canEscalate={false}
                userInitial={initial(sel.student)}
                msg={{
                  id: m.id,
                  role:
                    m.from === "student"
                      ? "user"
                      : m.from === "advisor"
                        ? "advisor"
                        : "bot",
                  text: m.text,
                  time: new Date(m.at).toLocaleTimeString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                }}
              />
            ))}
          </div>

          {sel.status !== "done" && (
            <div className="ai-draft">
              <div className="ai-draft-head">Trả lời sinh viên</div>
              <textarea
                rows={4}
                value={draft}
                placeholder="Soạn câu trả lời..."
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [sel.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send();
                }}
              />
              <div className="ai-draft-actions">
                <button
                  className="btn btn-primary"
                  onClick={send}
                  disabled={busy || !draft.trim()}
                >
                  <Send size={15} /> Gửi
                </button>
                <button
                  className="btn btn-outline"
                  onClick={giveBack}
                  disabled={busy}
                >
                  <Undo2 size={15} /> Trả lại cho bot
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="inbox-thread inbox-empty">
          {loading ? "Đang tải..." : "Chọn một yêu cầu để xem"}
        </section>
      )}

      {sel && p && (
        <aside className="inbox-profile">
          <h3>Hồ sơ sinh viên</h3>
          <dl>
            <div>
              <dt>MSSV</dt>
              <dd>{dash(p.maSv)}</dd>
            </div>
            <div>
              <dt>Lớp</dt>
              <dd style={{ fontSize: 12, textAlign: "right" }}>
                {dash(p.tenLop ?? p.maLop)}
              </dd>
            </div>
            <div>
              <dt>Khóa</dt>
              <dd>{dash(p.namNhapHoc)}</dd>
            </div>
            <div>
              <dt>Trạng thái</dt>
              <dd>{dash(p.trangThai)}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd style={{ fontSize: 12, wordBreak: "break-all" }}>
                {dash(p.email)}
              </dd>
            </div>
            <div>
              <dt>SĐT</dt>
              <dd>{dash(p.sdt)}</dd>
            </div>
            <div>
              <dt>GPA</dt>
              <dd>{p.gpa != null ? p.gpa.toFixed(2) : "—"}</dd>
            </div>
            <div>
              <dt>Tín chỉ</dt>
              <dd>{dash(p.credits)}</dd>
            </div>
            <div>
              <dt>Môn nợ</dt>
              <dd>{dash(p.debts)}</dd>
            </div>
            {p.warning && (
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
          {hasChart && (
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
          <label className="note-label">Ghi chú nội bộ</label>
          <textarea
            className="note-area"
            rows={5}
            placeholder="Ghi chú chỉ cố vấn nhìn thấy..."
            value={note}
            onChange={(e) => {
              noteDirty.current = true;
              setNote(e.target.value);
            }}
          />
        </aside>
      )}
    </div>
  );
}
