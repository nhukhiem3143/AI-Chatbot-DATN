import { useState, useEffect } from "react";
import {
  Loader2,
  Play,
  Save,
  History,
  MessageSquare,
  BookOpen,
  Copy,
  Check,
} from "lucide-react";
import { adminService } from "../../services/adminService";
import "./AdminPage.css";

interface Evaluation {
  id: string;
  timestamp: string;
  question: string;
  answer: string;
  context: string;
  score: number;
  feedback: string;
}

function CopyButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const showCopied = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fallbackCopyTextToClipboard = (text: string) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    // Ẩn textarea để không ảnh hưởng giao diện
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      const successful = document.execCommand("copy");
      if (successful) {
        showCopied();
      } else {
        alert(
          "Trình duyệt không cho phép tự động copy. Vui lòng bôi đen và nhấn Ctrl+C.",
        );
      }
    } catch (err) {
      alert("Lỗi khi copy: " + err);
    }
    document.body.removeChild(textArea);
  };

  const handleCopy = () => {
    // Kiểm tra xem trình duyệt có hỗ trợ API mới và đang ở môi trường an toàn (https/localhost) không
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard
        .writeText(text)
        .then(() => showCopied())
        .catch(() => fallbackCopyTextToClipboard(text)); // Nếu lỗi thì chuyển sang cách cũ
    } else {
      // Dùng cách cũ nếu đang ở HTTP (mạng LAN)
      fallbackCopyTextToClipboard(text);
    }
  };

  return (
    <button
      onClick={handleCopy}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "6px 12px",
        borderRadius: 6,
        border: "1px solid #cbd5e1",
        backgroundColor: copied ? "#dcfce7" : "white",
        color: copied ? "#166534" : "#475569",
        fontSize: 13,
        fontWeight: 500,
        cursor: "pointer",
        transition: "all 0.2s",
      }}
      title={`Sao chép ${label}`}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? "Đã copy" : "Copy"}
    </button>
  );
}

export default function EvaluatePage() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);

  // Kết quả sinh ra
  const [answer, setAnswer] = useState<string | null>(null);
  const [context, setContext] = useState<string | null>(null);

  // Form đánh giá
  const [score, setScore] = useState<number>(5);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  // Lịch sử
  const [history, setHistory] = useState<Evaluation[]>([]);
  const [activeTab, setActiveTab] = useState<"context" | "history">("context");

  const fetchHistory = async () => {
    try {
      const data = await adminService.evaluateList();
      setHistory(data);
    } catch (e) {
      console.error("Lỗi lấy lịch sử", e);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleGenerate = async () => {
    if (!question.trim()) return;
    setLoading(true);
    setAnswer(null);
    setContext(null);
    try {
      const res = await adminService.evaluateGenerate(question);
      setAnswer(res.answer);
      setContext(res.context);
      setScore(5);
      setFeedback("");
      setActiveTab("context");
    } catch (err: any) {
      alert(err.message || "Lỗi khi sinh câu trả lời");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEval = async () => {
    if (!answer || !context) return;
    setSaving(true);
    try {
      await adminService.evaluateSave({
        question,
        answer,
        context,
        score,
        feedback,
      });
      alert("Đã lưu đánh giá thành công!");
      fetchHistory(); // Load lại lịch sử
      // Reset form
      setAnswer(null);
      setContext(null);
      setQuestion("");
    } catch (err: any) {
      alert(err.message || "Lỗi khi lưu đánh giá");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Đánh giá Chatbot (Human Evaluation)</h1>
          <p>
            Kiểm tra chất lượng câu trả lời, phát hiện ảo giác (Hallucination)
            và lưu lại kết quả.
          </p>
        </div>
      </div>

      <div className="eval-grid">
        {/* CỘT TRÁI: TEST & CHẤM ĐIỂM */}
        <div className="eval-col">
          <div className="card" style={{ padding: 20 }}>
            <h3
              style={{
                marginTop: 0,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Play size={18} /> 1. Sinh câu trả lời
            </h3>
            <div className="eval-gen-row">
              <input
                type="text"
                className="form-control flex-1"
                placeholder="Nhập câu hỏi test..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={loading}
                onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
              />
              <button
                className="btn btn-primary"
                onClick={handleGenerate}
                disabled={loading || !question.trim()}
              >
                {loading ? <Loader2 size={16} className="spin" /> : "Chạy"}
              </button>
            </div>
          </div>

          {answer && (
            <div className="card" style={{ padding: 20 }}>
              {/* Tiêu đề + Nút Copy */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: "var(--primary)",
                  }}
                >
                  <MessageSquare size={18} /> Câu trả lời của Bot
                </h3>
                <CopyButton text={answer} label="câu trả lời" />
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: 16,
                  borderRadius: 8,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  lineHeight: 1.6,
                  border: "1px solid #e2e8f0",
                }}
              >
                {answer}
              </div>

              {/* Form Đánh giá */}
              <div
                style={{
                  marginTop: 24,
                  paddingTop: 16,
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <h4 style={{ margin: "0 0 12px 0" }}>
                  2. Chấm điểm & Đánh giá
                </h4>

                <div className="eval-score-row">
                  <span style={{ fontWeight: 500 }}>Điểm chất lượng:</span>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      onClick={() => setScore(s)}
                      className={`eval-score ${score === s ? "active" : ""}`}
                    >
                      {s}
                    </button>
                  ))}
                  <span className="eval-score-hint">
                    (1 = Tệ, 5 = Hoàn hảo)
                  </span>
                </div>

                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="Nhận xét chi tiết (VD: Bot trả lời đúng nhưng bị thiếu ý c, hoặc Bot bịa thông tin...)"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  style={{
                    marginBottom: 16,
                    width: "100%",
                    fontFamily: "inherit",
                  }}
                />

                <button
                  className="btn btn-primary"
                  onClick={handleSaveEval}
                  disabled={saving}
                  style={{
                    display: "flex",
                    gap: 8,
                    width: "100%",
                    justifyContent: "center",
                  }}
                >
                  {saving ? (
                    <Loader2 size={16} className="spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  Lưu kết quả đánh giá
                </button>
              </div>
            </div>
          )}
        </div>

        {/* CỘT PHẢI: CONTEXT & LỊCH SỬ */}
        <div className="card eval-right">
          <div className="eval-tabs">
            <button
              onClick={() => setActiveTab("context")}
              className={`eval-tab ${activeTab === "context" ? "active" : ""}`}
            >
              <BookOpen
                size={16}
                style={{ display: "inline", marginRight: 8 }}
              />{" "}
              Context của Bot
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`eval-tab ${activeTab === "history" ? "active" : ""}`}
            >
              <History
                size={16}
                style={{ display: "inline", marginRight: 8 }}
              />{" "}
              Lịch sử đánh giá
            </button>
          </div>

          <div
            style={{
              padding: 20,
              overflowY: "auto",
              flex: 1,
              background: "#f8fafc",
            }}
          >
            {activeTab === "context" &&
              (context ? (
                <div style={{ position: "relative" }}>
                  {/* Nút Copy nằm ở góc trên bên phải */}
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      zIndex: 10,
                    }}
                  >
                    <CopyButton text={context} label="context" />
                  </div>

                  {/* Nội dung Context, thêm padding-top để không bị nút che */}
                  <div
                    style={{
                      fontSize: 14,
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      fontFamily: "monospace",
                      lineHeight: 1.5,
                      paddingTop: 36,
                    }}
                  >
                    {context}
                  </div>
                </div>
              ) : (
                <div className="empty">
                  Chưa có context. Hãy chạy thử 1 câu hỏi trước.
                </div>
              ))}

            {activeTab === "history" && (
              <div
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                {history.length === 0 && (
                  <div className="empty">Chưa có lịch sử đánh giá nào.</div>
                )}
                {history.map((h) => (
                  <div
                    key={h.id}
                    style={{
                      background: "white",
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      padding: 16,
                    }}
                  >
                    <div className="eval-hist-head">
                      <span
                        style={{ fontWeight: 600, color: "var(--primary)" }}
                      >
                        {h.question}
                      </span>
                      <span
                        className={`badge badge-${h.score >= 4 ? "green" : h.score === 3 ? "amber" : "rose"}`}
                      >
                        {h.score}/5 điểm
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: "var(--text-muted)",
                        marginBottom: 8,
                      }}
                    >
                      {h.timestamp}
                    </div>
                    <div
                      style={{
                        fontSize: 14,
                        marginBottom: 8,
                        fontStyle: "italic",
                        borderLeft: "3px solid #cbd5e1",
                        paddingLeft: 8,
                        overflowWrap: "anywhere",
                      }}
                    >
                      "{h.feedback || "Không có nhận xét"}"
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
