import { useState } from "react";
import {
  Search,
  Loader2,
  FileText,
  BrainCircuit,
  Clock,
  Layers,
  Send,
} from "lucide-react";
import { adminService } from "../../services/adminService";
import type { RagTestResponse, RagChunk } from "../../types";
import "./AdminPage.css";

type TabKey = "pre" | "post" | "compare" | "context";

// Component render 1 chunk (đặt ngoài component chính để không bị remount mỗi lần render)
function RenderChunk({
  chunk,
  index,
  isPost,
}: {
  chunk: RagChunk;
  index: number;
  isPost: boolean;
}) {
  return (
    <div className="card" style={{ padding: 16, marginBottom: 12 }}>
      <div className="tp-chunk-head">
        <div className="tp-chunk-src">
          <span className="badge badge-blue">#{index}</span>{" "}
          <FileText size={16} /> {chunk.source}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {isPost && (
            <span className="badge badge-violet">
              Rerank: {chunk.rerank_score?.toFixed(4)}
            </span>
          )}
          <span className="badge badge-green">
            Chroma: {(isPost ? chunk.chroma_score : chunk.score)?.toFixed(4)}
          </span>
        </div>
      </div>
      <div
        style={{
          fontSize: 14,
          lineHeight: 1.6,
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          color: "var(--text)",
        }}
      >
        {chunk.content}
      </div>
    </div>
  );
}

export default function TestRagPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RagTestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Trạng thái công tắc (điều khiển cho lượt tìm kiếm TIẾP THEO)
  const [useRerank, setUseRerank] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);

  // Chế độ đã dùng cho kết quả ĐANG HIỂN THỊ (chốt tại thời điểm tìm kiếm,
  // không đổi khi người dùng bật/tắt công tắc sau đó)
  const [rerankUsed, setRerankUsed] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("pre");

  // Nếu không có rerank thì không cho đứng ở tab post/compare
  const tab: TabKey =
    !rerankUsed && (activeTab === "post" || activeTab === "compare")
      ? "pre"
      : activeTab;

  const handleToggleRerank = async () => {
    if (useRerank) {
      setUseRerank(false);
      return;
    }
    setLoadingModel(true);
    setError(null);
    try {
      await adminService.loadReranker();
      setUseRerank(true);
    } catch (err: any) {
      setError(err?.message || "Lỗi load model Reranker");
      setUseRerank(false);
    } finally {
      setLoadingModel(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    const usedRerank = useRerank; // chốt chế độ tại thời điểm bấm tìm
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await adminService.testRag(query, usedRerank);
      setResult(res);
      setRerankUsed(usedRerank);
      setActiveTab(usedRerank ? "post" : "pre");
    } catch (err: any) {
      setError(err?.message || "Có lỗi xảy ra khi gọi API RAG");
    } finally {
      setLoading(false);
    }
  };

  // Tính thay đổi thứ hạng của 1 chunk sau rerank so với trước rerank
  const rankShift = (c: RagChunk, postIdx: number) => {
    if (!result) return null;
    const preIdx = result.pre_rerank_results.findIndex(
      (p) => p.source === c.source && p.content === c.content,
    );
    if (preIdx === -1) return { text: "ngoài top trước rerank", delta: 0 };
    return {
      text: `#${preIdx + 1} → #${postIdx + 1}`,
      delta: preIdx - postIdx, // > 0: được đẩy lên, < 0: bị đẩy xuống
    };
  };

  const timingItems = result
    ? [
        { label: "Xử lý query", val: result.timings.query_processing_ms },
        { label: "Chroma Search", val: result.timings.chroma_search_ms },
        ...(rerankUsed
          ? [{ label: "Rerank", val: result.timings.rerank_ms }]
          : []),
        { label: "Fetch Docs", val: result.timings.fetch_docs_ms },
        { label: "Build Context", val: result.timings.build_context_ms },
      ]
    : [];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Kiểm thử RAG</h1>
          <p>Đo lường tốc độ và xem chi tiết luồng truy xuất dữ liệu</p>
        </div>
      </div>

      <div className="card" style={{ padding: 20, marginBottom: 20 }}>
        {/* Thanh công tắc bật/tắt Rerank */}
        <div className="tp-toggle-bar">
          <div className="tp-toggle-title">
            <BrainCircuit size={20} style={{ flex: "none" }} />
            Sử dụng Rerank (bge-reranker-v2-m3)
          </div>

          <label
            style={{
              position: "relative",
              display: "inline-block",
              width: 50,
              height: 26,
              flex: "none",
              cursor: loadingModel ? "not-allowed" : "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={useRerank}
              onChange={handleToggleRerank}
              disabled={loadingModel || loading}
              style={{ opacity: 0, width: 0, height: 0 }}
            />
            <span
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: useRerank ? "var(--primary)" : "#cbd5e1",
                borderRadius: 26,
                transition: ".3s",
                opacity: loadingModel ? 0.6 : 1,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  height: 20,
                  width: 20,
                  left: useRerank ? 26 : 4,
                  bottom: 3,
                  backgroundColor: "white",
                  borderRadius: "50%",
                  transition: ".3s",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                }}
              />
            </span>
          </label>

          {loadingModel && (
            <span
              style={{
                fontSize: 13,
                color: "var(--primary)",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Loader2 size={14} className="spin" /> Đang load model vào RAM (có
              thể mất 10-20s)...
            </span>
          )}

          {!loadingModel && useRerank && (
            <span
              style={{ fontSize: 13, color: "var(--success)", fontWeight: 500 }}
            >
              ✓ Model đã sẵn sàng
            </span>
          )}
        </div>

        <form onSubmit={handleSearch} className="tp-search-row">
          <input
            type="text"
            className="form-control flex-1"
            placeholder="Nhập câu hỏi test..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={loadingModel}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || loadingModel || !query.trim()}
          >
            {loading ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Search size={16} />
            )}
            {loading ? "Đang tìm..." : "Truy xuất"}
          </button>
        </form>
        {error && (
          <div className="alert alert-error" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}
      </div>

      {result && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* BẢNG THỐNG KÊ THỜI GIAN */}
          <div className="card" style={{ padding: 20 }}>
            <h3
              style={{
                margin: "0 0 12px 0",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Clock size={20} style={{ flex: "none" }} /> Thời gian xử lý
              Pipeline ({result.timings.total_ms} ms)
            </h3>

            <div style={{ fontSize: 13, marginBottom: 12 }}>
              <span
                className={`badge ${rerankUsed ? "badge-violet" : "badge-blue"}`}
              >
                {rerankUsed
                  ? "Chế độ: Chroma + Rerank"
                  : "Chế độ: Chỉ Chroma (không rerank)"}
              </span>
              <span style={{ marginLeft: 8, color: "var(--text-muted)" }}>
                Số đo chỉ là 1 lượt chạy, chưa phản ánh độ ổn định. Nên chạy lặp
                vài lần.
              </span>
            </div>

            <div
              style={{
                marginBottom: 16,
                fontSize: 13,
                color: "var(--text-muted)",
                background: "#f8fafc",
                padding: 12,
                borderRadius: 8,
                overflowWrap: "anywhere",
              }}
            >
              <b>Query gốc:</b> {result.query} <br />
              <b>Query mở rộng:</b> {result.enhanced_query}
            </div>

            <div className="tp-timing-grid">
              {timingItems.map((t) => (
                <div
                  key={t.label}
                  style={{
                    border: "1px solid #e2e8f0",
                    padding: 12,
                    borderRadius: 8,
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {t.label}
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 600,
                      color: t.val > 500 ? "var(--danger)" : "var(--primary)",
                    }}
                  >
                    {t.val} ms
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* TABS CHUYỂN ĐỔI DỮ LIỆU */}
          <div className="card" style={{ padding: 0, overflow: "hidden" }}>
            <div className="eval-tabs tp-tabs">
              <button
                onClick={() => setActiveTab("pre")}
                className={`eval-tab ${tab === "pre" ? "active" : ""}`}
              >
                <Layers
                  size={16}
                  style={{ display: "inline", marginRight: 8 }}
                />
                {rerankUsed
                  ? `Top ${result.pre_rerank_results.length} Trước Rerank`
                  : `Top ${result.pre_rerank_results.length} Kết quả (Chroma)`}
              </button>

              {rerankUsed && (
                <>
                  <button
                    onClick={() => setActiveTab("post")}
                    className={`eval-tab ${tab === "post" ? "active" : ""}`}
                  >
                    <Layers
                      size={16}
                      style={{ display: "inline", marginRight: 8 }}
                    />
                    Top {result.post_rerank_results.length} Sau Rerank
                  </button>
                  <button
                    onClick={() => setActiveTab("compare")}
                    className={`eval-tab ${tab === "compare" ? "active" : ""}`}
                  >
                    <Layers
                      size={16}
                      style={{ display: "inline", marginRight: 8 }}
                    />
                    So sánh thứ hạng
                  </button>
                </>
              )}

              <button
                onClick={() => setActiveTab("context")}
                className={`eval-tab ${tab === "context" ? "active" : ""}`}
              >
                <Send size={16} style={{ display: "inline", marginRight: 8 }} />
                Context gửi LLM
              </button>
            </div>

            <div className="tp-panel">
              {/* TAB 1: TRƯỚC RERANK / KẾT QUẢ CHROMA */}
              {tab === "pre" && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <p style={{ marginTop: 0, color: "var(--text-muted)" }}>
                    {rerankUsed
                      ? "Dữ liệu thô lấy từ Vector Database theo độ tương đồng (Chroma score), trước khi xếp hạng lại."
                      : "Kết quả theo độ tương đồng Chroma. Chưa bật Rerank nên không có bước xếp hạng lại."}
                  </p>
                  {result.pre_rerank_results.map((c, i) => (
                    <RenderChunk
                      key={i}
                      chunk={c}
                      index={i + 1}
                      isPost={false}
                    />
                  ))}
                </div>
              )}

              {/* TAB 2: SAU RERANK (chỉ khi có rerank) */}
              {rerankUsed && tab === "post" && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <p style={{ marginTop: 0, color: "var(--text-muted)" }}>
                    Kết quả sau khi được xếp hạng lại bằng mô hình
                    Cross-Encoder.
                  </p>
                  {result.post_rerank_results.map((c, i) => (
                    <RenderChunk
                      key={i}
                      chunk={c}
                      index={i + 1}
                      isPost={true}
                    />
                  ))}
                </div>
              )}

              {/* TAB 3: SO SÁNH THỨ HẠNG (chỉ khi có rerank) */}
              {rerankUsed && tab === "compare" && (
                <div>
                  <p style={{ marginTop: 0, color: "var(--text-muted)" }}>
                    Vị trí của từng đoạn trước → sau rerank. ▲ nghĩa là rerank
                    đẩy đoạn đó lên cao hơn, ▼ là bị đẩy xuống.
                  </p>
                  {result.post_rerank_results.map((c, i) => {
                    const s = rankShift(c, i);
                    const up = !!s && s.delta > 0;
                    const down = !!s && s.delta < 0;
                    return (
                      <div
                        key={i}
                        className="card"
                        style={{ padding: 12, marginBottom: 8 }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <span>
                            <FileText size={14} /> {c.source}
                          </span>
                          <span
                            className={`badge ${
                              up
                                ? "badge-green"
                                : down
                                  ? "badge-violet"
                                  : "badge-blue"
                            }`}
                          >
                            {s?.text} {up ? "▲" : down ? "▼" : ""}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: 13,
                            marginTop: 6,
                            color: "var(--text-muted)",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {c.content.slice(0, 160)}
                          {c.content.length > 160 ? "…" : ""}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 4: CONTEXT CUỐI CÙNG */}
              {tab === "context" && (
                <div>
                  <p style={{ marginTop: 0, color: "var(--text-muted)" }}>
                    Đây là toàn bộ Prompt/Context được hệ thống gửi cho LLM
                    (DeepSeek).
                  </p>
                  <textarea
                    readOnly
                    value={result.final_context}
                    className="tp-context"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
