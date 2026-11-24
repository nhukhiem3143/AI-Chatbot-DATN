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

export default function TestRagPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RagTestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [useRerank, setUseRerank] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);

  // State chuyển Tab: 'pre' | 'post' | 'context'
  const [activeTab, setActiveTab] = useState<"pre" | "post" | "context">(
    "post",
  );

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

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await adminService.testRag(query, useRerank);
      setResult(res);
      setActiveTab("post"); // Mặc định mở tab Sau Rerank
    } catch (err: any) {
      setError(err?.message || "Có lỗi xảy ra khi gọi API RAG");
    } finally {
      setLoading(false);
    }
  };

  // Component render 1 chunk
  const RenderChunk = ({
    chunk,
    index,
    isPost,
  }: {
    chunk: RagChunk;
    index: number;
    isPost: boolean;
  }) => (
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
                margin: "0 0 16px 0",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Clock size={20} style={{ flex: "none" }} /> Thời gian xử lý
              Pipeline ({result.timings.total_ms} ms)
            </h3>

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
              {[
                {
                  label: "Xử lý query",
                  val: result.timings.query_processing_ms,
                },
                {
                  label: "Chroma Search",
                  val: result.timings.chroma_search_ms,
                },
                { label: "Rerank", val: result.timings.rerank_ms },
                { label: "Fetch Docs", val: result.timings.fetch_docs_ms },
                {
                  label: "Build Context",
                  val: result.timings.build_context_ms,
                },
              ].map((t, i) => (
                <div
                  key={i}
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
                className={`eval-tab ${activeTab === "pre" ? "active" : ""}`}
              >
                <Layers
                  size={16}
                  style={{ display: "inline", marginRight: 8 }}
                />
                Top {result.pre_rerank_results.length} Trước Rerank
              </button>
              <button
                onClick={() => setActiveTab("post")}
                className={`eval-tab ${activeTab === "post" ? "active" : ""}`}
              >
                <Layers
                  size={16}
                  style={{ display: "inline", marginRight: 8 }}
                />
                Top {result.post_rerank_results.length} Sau Rerank
              </button>
              <button
                onClick={() => setActiveTab("context")}
                className={`eval-tab ${activeTab === "context" ? "active" : ""}`}
              >
                <Send size={16} style={{ display: "inline", marginRight: 8 }} />
                Context gửi LLM
              </button>
            </div>

            <div className="tp-panel">
              {/* TAB 1: TRƯỚC RERANK */}
              {activeTab === "pre" && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <p style={{ marginTop: 0, color: "var(--text-muted)" }}>
                    Dữ liệu thô lấy từ Vector Database dựa trên độ tương đồng
                    (Chroma score).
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

              {/* TAB 2: SAU RERANK */}
              {activeTab === "post" && (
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

              {/* TAB 3: CONTEXT CUỐI CÙNG */}
              {activeTab === "context" && (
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
