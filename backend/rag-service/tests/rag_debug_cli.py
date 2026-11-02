"""
RAG DEBUG CLI (có Reranker)
Chạy độc lập để kiểm tra:
- Chuẩn hóa câu hỏi
- Query sau khi enhance
- Kết quả RAG TRƯỚC rerank (Chroma similarity search)
- Kết quả RAG SAU rerank  (CrossEncoder bge-reranker-v2-m3)
- Context cuối cùng trước khi đưa cho LLM

KHÔNG gọi LLM.
Logic giữ nguyên từ ai_engine.py.

Chạy:
    python rag_debug_cli.py
"""

import os
import sys
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
import re
import yaml
import warnings

from langchain_chroma import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from sentence_transformers import CrossEncoder

from actions.student_api import get_student_data, format_student_data_for_llm

warnings.filterwarnings("ignore")
# python -c "from sentence_transformers import CrossEncoder; CrossEncoder('BAAI/bge-reranker-v2-m3', max_length=512)"
# =========================
# CONFIG
# =========================
# Dùng đường dẫn tuyệt đối tính từ vị trí file này
# để tránh tạo DB mới khi chạy từ thư mục khác
_BASE_DIR       = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DB_PATH         = os.path.join(_BASE_DIR, "chroma_db")
MODEL_EMBEDDING = "BAAI/bge-m3"
MODEL_RERANKER  = "BAAI/bge-reranker-v2-m3"
# MODEL_RERANKER  = "BAAI/bge-reranker-base"
RERANK_TOP_K    = 15
USE_RERANK      = True   # True = bật rerank, False = tắt
# Các biến toàn cục, được khởi tạo trong init_models() (gọi từ __main__)
embedding_model = None
db              = None
reranker        = None


def init_models():
    """Khởi tạo model + DB. Phải gọi trong `if __name__ == '__main__'`
    để tránh lỗi multiprocessing (spawn) trên Windows."""
    global embedding_model, db, reranker

    print("⏳ Khởi động RAG debug...")

    embedding_model = HuggingFaceEmbeddings(model_name=MODEL_EMBEDDING)
    db = Chroma(persist_directory=DB_PATH, embedding_function=embedding_model)
    print("✅ Kết nối Chroma DB thành công")

    if USE_RERANK:
        try:
            reranker = CrossEncoder(
                MODEL_RERANKER,
                max_length=512,
                local_files_only=True
            )
            print(f"✅ Đã load Reranker LOCAL ({MODEL_RERANKER})")
        except Exception as e:
            reranker = None
            print("⚠️  Không tìm thấy model reranker LOCAL → bỏ qua rerank")
    else:
        reranker = None
        print("⏸️  Rerank đang TẮT (USE_RERANK = False)")

# =========================
# LOAD CONFIG
# =========================

def load_bot_config():
    base_path   = os.path.dirname(__file__)
    config_path = os.path.join(base_path, "..", "actions", "bot_config.yml")
    try:
        with open(config_path, "r", encoding="utf-8") as f:
            return yaml.safe_load(f)
    except Exception as e:
        print("❌ Lỗi đọc bot_config.yml:", e)
        return {}

_CONFIG       = load_bot_config()
ABBREVIATIONS = _CONFIG.get("abbreviations", {})
SEMANTIC_MAP  = _CONFIG.get("semantic_map", {})


# =========================
# TEXT NORMALIZATION
# =========================

def clean_input(text):
    if not text:
        return ""
    text  = text.lower().strip()
    words = text.split()
    return " ".join(
        ABBREVIATIONS.get(re.sub(r"[^\w\s]", "", w), w)
        for w in words
    )


# =========================
# QUERY EXPANSION
# =========================

def enhance_query(original_query):
    query_lower = original_query.lower()
    extra = [v for k, v in SEMANTIC_MAP.items() if k in query_lower]
    return f"{original_query} {' '.join(extra)}" if extra else original_query


# =========================
# HELPERS IN
# =========================

def _divider(title=""):
    line = "=" * 60
    if title:
        print(f"\n{line}")
        print(f"  {title}")
        print(line)
    else:
        print(line)


def _print_doc_list(label, docs_with_scores, score_label="score"):
    """In danh sách doc dạng bảng tóm tắt."""
    _divider(label)
    for i, (doc, score) in enumerate(docs_with_scores, 1):
        key     = doc.metadata.get("Key", "?")
        preview = doc.page_content[:120].replace("\n", " ").strip()
        print(f"  [{i:>2}] {score_label}={score:.4f} | Key={key}")
        print(f"       ↳ {preview}...")
    print()


def _print_doc_full(label, docs_with_scores, score_label="score"):
    """In toàn bộ nội dung từng doc."""
    _divider(label)
    for i, (doc, score) in enumerate(docs_with_scores, 1):
        key = doc.metadata.get("Key", "?")
        print(f"\n{'─'*60}")
        print(f"  Rank {i} | {score_label}={score:.4f} | Key={key}")
        print(f"{'─'*60}")
        print(doc.page_content)
    print()

# =========================
# BUILD CONTEXT + DEBUG
# =========================

def build_context_debug(user_question, ma_sv=None):

    parts = []
    timing = {}  # {'chroma': float, 'rerank': float}

    # ── STUDENT DATA ─────────────────────────────────────────
    if ma_sv:
        _divider("DỮ LIỆU SINH VIÊN")
        print(f"  Mã SV: {ma_sv}")
        student_data = get_student_data(ma_sv)
        if student_data:
            formatted = format_student_data_for_llm(student_data)
            parts.append("=== DỮ LIỆU SINH VIÊN ===\n" + formatted)
            print(formatted)
            print("✅ Đã load dữ liệu sinh viên")
        else:
            print("⚠️  Không tìm thấy dữ liệu sinh viên")

    # ── QUERY NORMALIZATION ──────────────────────────────────
    _divider("XỬ LÝ QUERY")
    clean_q  = clean_input(user_question)
    search_q = enhance_query(clean_q)
    print(f"  [GỐC]      : {user_question}")
    print(f"  [CLEAN]    : {clean_q}")
    print(f"  [ENHANCED] : {search_q}")

    # ── CHROMA SEARCH ────────────────────────────────────────
    try:
        import time
        t_chroma_start  = time.time()
        chroma_results  = db.similarity_search_with_score(search_q, k=20)
        timing["chroma"] = round(time.time() - t_chroma_start, 3)
        print(f"⚡ Chroma xong trong {timing['chroma']}s")

        if not chroma_results:
            print("❌ Không tìm thấy tài liệu liên quan")
            return

        # ── IN KẾT QUẢ TRƯỚC RERANK ──────────────────────────
        _print_doc_list(
            f"KẾT QUẢ CHROMA TRƯỚC RERANK  (tổng {len(chroma_results)} đoạn)",
            chroma_results,
            score_label="chroma_score",
        )
        _print_doc_full(
            "NỘI DUNG ĐẦY ĐỦ — TRƯỚC RERANK",
            chroma_results,
            score_label="chroma_score",
        )

        # ── RERANK ────────────────────────────────────────────
        if reranker is not None:
            pairs  = [(user_question, doc.page_content) for doc, _ in chroma_results]

            t_rerank_start  = time.time()
            scores          = reranker.predict(pairs)
            timing["rerank"] = round(time.time() - t_rerank_start, 3)
            print(f"⚡ Rerank xong trong {timing['rerank']}s\n")

            ranked = sorted(
                zip(chroma_results, scores),
                key=lambda x: x[1],
                reverse=True,
            )
            all_reranked = [(doc, float(rk_score)) for (doc, _orig), rk_score in ranked]
            top_reranked = all_reranked[:RERANK_TOP_K]

            _print_doc_list(
                f"BẢNG XẾP HẠNG SAU RERANK  (tất cả {len(all_reranked)} đoạn)",
                all_reranked,
                score_label="rerank_score",
            )
            _print_doc_full(
                f"NỘI DUNG ĐẦY ĐỦ — SAU RERANK  (top {RERANK_TOP_K} đưa vào LLM)",
                top_reranked,
                score_label="rerank_score",
            )

            final_results = top_reranked
        else:
            print("⚠️  Reranker không khả dụng — dùng kết quả Chroma gốc")
            timing["rerank"] = 0.0
            final_results = chroma_results

        # ── BẢNG THỐNG KÊ THỜI GIAN ──────────────────────────
        _print_timing_table(timing, len(chroma_results))

        # ── BUILD CONTEXT ─────────────────────────────────────
        ctx = ""
        for i, (doc, _score) in enumerate(final_results, 1):
            ctx += f"\n[Đoạn {i} | Chủ đề: {doc.metadata.get('Key','')}]\n{doc.page_content}\n"

        # parts.append("=== TÀI LIỆU QUY CHẾ & HƯỚNG DẪN ===\n" + ctx)

        # _divider(f"CONTEXT CUỐI CÙNG GỬI CHO LLM  ({len(final_results)} đoạn)")
        # print("\n".join(parts))

    except Exception as e:
        print(f"❌ Lỗi RAG: {e}")


def _print_timing_table(timing: dict, n_docs: int):
    """In bảng tổng hợp thời gian RAG + Rerank."""
    t_chroma = timing.get("chroma", 0.0)
    t_rerank = timing.get("rerank", 0.0)
    t_total  = round(t_chroma + t_rerank, 3)
    rerank_label = f"{MODEL_RERANKER}" if t_rerank else "DISABLED"

    col_w = [28, 22, 14]   # độ rộng cột: mô tả | chi tiết | thời gian

    def row(cells, sep="│"):
        parts = [f" {str(c):<{col_w[i]}}" for i, c in enumerate(cells)]
        return sep + sep.join(parts) + sep

    hr_thin  = "├" + "┼".join("─" * (w + 2) for w in col_w) + "┤"
    hr_top   = "┌" + "┬".join("─" * (w + 2) for w in col_w) + "┐"
    hr_bot   = "└" + "┴".join("─" * (w + 2) for w in col_w) + "┘"
    hr_thick = "╞" + "╪".join("═" * (w + 2) for w in col_w) + "╡"

    _divider("⏱  BẢNG THỐNG KÊ THỜI GIAN")
    print(hr_top)
    print(row(["Bước", "Chi tiết", "Thời gian"]))
    print(hr_thick)
    print(row(["Chroma retrieval", f"k={n_docs} đoạn", f"{t_chroma:.3f} s"]))
    print(hr_thin)
    rerank_detail = f"{n_docs} pairs" if t_rerank else "bỏ qua"
    print(row([f"Reranker ({rerank_label[:18]})", rerank_detail, f"{t_rerank:.3f} s"]))
    print(hr_thick)
    print(row(["Tổng", "–", f"{t_total:.3f} s"]))
    print(hr_bot)
    print()

# =========================
# CLI LOOP
# =========================

if __name__ == "__main__":

    # Khởi tạo model TRONG __main__ để tiến trình con (spawn) không chạy lại
    init_models()

    _divider("RAG DEBUG MODE (NO LLM)")
    print(f"  Reranker : {MODEL_RERANKER if reranker else 'DISABLED'}")
    print(f"  Top K    : {RERANK_TOP_K}")
    _divider()

    while True:
        q = input("\n💬 Nhập câu hỏi (exit để thoát): ").strip()
        if q.lower() in ["exit", "quit", "thoat"]:
            break

        ma_sv = input("Mã sinh viên (Enter nếu không có): ").strip()

        # validate
        if ma_sv and not ma_sv.isdigit():
            print("⚠️  Mã SV không hợp lệ → bỏ qua")
            ma_sv = None

        build_context_debug(q, ma_sv)

        _divider("KẾT THÚC VÒNG DEBUG")