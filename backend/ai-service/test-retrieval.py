import os
import sys
import time

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))

# Tự nhận môi trường:
#   - Trong container ai-service  -> DB mount tại /app/chroma-db
#   - Trên host                   -> DB ở ../rag-service/chroma-db
_CONTAINER_DB = "/app/chroma-db"
_HOST_DB      = os.path.abspath(os.path.join(CURRENT_DIR, "..", "rag-service", "chroma-db"))

if os.path.isdir(_CONTAINER_DB):
    CHROMA_DB_PATH = _CONTAINER_DB
else:
    CHROMA_DB_PATH = _HOST_DB

print(f"📂 CHROMA_DB_PATH = {CHROMA_DB_PATH}")
if not os.path.isdir(CHROMA_DB_PATH):
    raise SystemExit(f"❌ Không tìm thấy ChromaDB tại {CHROMA_DB_PATH}")
if not os.path.exists(os.path.join(CHROMA_DB_PATH, "chroma.sqlite3")):
    raise SystemExit(f"❌ {CHROMA_DB_PATH} không có chroma.sqlite3 — DB chưa build?")

# Các cấu hình khác
MODEL_EMBEDDING = "BAAI/bge-m3"
SIMILARITY_TOP_K = 20
RERANK_TOP_K = 5

# Cấu hình Rerank
USE_RERANK = True
MODEL_RERANKER = "BAAI/bge-reranker-v2-m3"

# ---------------------------------------------------------
# GHI ĐÈ BIẾN MÔI TRƯỜNG (Phải đặt TRƯỚC KHI import ai_engine)
# ---------------------------------------------------------
os.environ["CHROMA_DB_PATH"] = CHROMA_DB_PATH
os.environ["MODEL_EMBEDDING"] = MODEL_EMBEDDING
os.environ["SIMILARITY_TOP_K"] = str(SIMILARITY_TOP_K)
os.environ["RERANK_TOP_K"] = str(RERANK_TOP_K)

# =========================================================
# IMPORT AI_ENGINE
# =========================================================
import ai_engine
from sentence_transformers import CrossEncoder
import warnings
warnings.filterwarnings("ignore")

reranker = None


def init_reranker():
    global reranker
    if not USE_RERANK:
        print("⏸️  Rerank đang TẮT (USE_RERANK = False)")
        return
    print(f"⏳ Đang load Reranker ({MODEL_RERANKER})...")
    try:
        reranker = CrossEncoder(MODEL_RERANKER, max_length=512, local_files_only=True)
        print("✅ Đã load Reranker LOCAL thành công.")
    except Exception:
        try:
            print("⚠️  Không tìm thấy local, đang tải Reranker từ HuggingFace...")
            reranker = CrossEncoder(MODEL_RERANKER, max_length=512)
            print("✅ Đã tải Reranker thành công.")
        except Exception as e:
            print(f"❌ Lỗi load Reranker: {e}")
            reranker = None


def print_divider(title=""):
    line = "=" * 70
    if title:
        print(f"\n{line}")
        print(f"  {title}")
        print(line)
    else:
        print(line)


def print_full_chunk(idx, doc, score, score_label="Chroma"):
    """In FULL nội dung 1 chunk, không cắt."""
    key = doc.metadata.get("Key", "Không có Key")
    source = doc.metadata.get("source", "?")
    content = doc.page_content
    print(f"\n  [{idx:>2}] {score_label} Score: {score:.4f} | Key: {key} | Source: {source}")
    print(f"       Độ dài: {len(content)} ký tự")
    print("       " + "-" * 60)
    # In full, mỗi dòng thụt 7 space cho dễ đọc
    for line in content.splitlines():
        print(f"       │ {line}")
    print("       " + "-" * 60)


def test_rag_pipeline(user_question):
    print_divider("BẮT ĐẦU TEST RAG PIPELINE")
    t_pipeline_start = time.time()

    # ---------------------------------------------------
    # BƯỚC 0: XỬ LÝ QUERY
    # ---------------------------------------------------
    print(f"🔍 [QUERY GỐC]      : {user_question}")
    t0 = time.time()
    clean_q = ai_engine.clean_input(user_question)
    search_q = ai_engine.enhance_query(clean_q)
    t_query = time.time() - t0
    print(f"🔍 [QUERY ĐÃ XỬ LÝ]: {search_q}")
    print(f"⏱ Xử lý query      : {t_query:.3f}s")

    # ---------------------------------------------------
    # BƯỚC 1: CHROMA SIMILARITY SEARCH
    # ---------------------------------------------------
    print_divider(f"BƯỚC 1: CHROMA SIMILARITY SEARCH (Top {ai_engine.SIMILARITY_TOP_K})")
    t0 = time.time()
    try:
        results = ai_engine.db.similarity_search_with_score(
            search_q, k=ai_engine.SIMILARITY_TOP_K
        )
    except Exception as e:
        print(f"❌ Lỗi khi query ChromaDB: {e}")
        return
    t_chroma = time.time() - t0

    print(f"⏱ Thời gian Chroma : {t_chroma:.3f}s")
    print(f"📊 Tìm thấy         : {len(results)} chunks\n")
    print("📋 FULL NỘI DUNG CÁC CHUNK TRƯỚC RERANK:")
    for i, (doc, score) in enumerate(results, 1):
        print_full_chunk(i, doc, score, score_label="Chroma")

    # ---------------------------------------------------
    # BƯỚC 2: RERANK
    # ---------------------------------------------------
    if USE_RERANK and reranker is not None:
        print_divider("BƯỚC 2: RERANK CHUNKS")
        t0 = time.time()
        pairs = [(user_question, doc.page_content) for doc, _ in results]
        rerank_scores = reranker.predict(pairs)
        t_rerank = time.time() - t0
        print(f"⏱ Thời gian Rerank : {t_rerank:.3f}s")

        ranked_results = sorted(
            zip(results, rerank_scores),
            key=lambda x: x[1],
            reverse=True,
        )

        print("\n📊 BẢNG XẾP HẠNG SAU RERANK (kèm FULL nội dung):")
        final_results = []
        for i, ((doc, old_score), new_score) in enumerate(ranked_results, 1):
            key = doc.metadata.get("Key", "Không có Key")
            print(f"\n  ▶ Hạng {i}: Rerank={new_score:.4f} | Chroma={old_score:.4f} | Key: {key}")
            print_full_chunk(i, doc, new_score, score_label="Rerank")
            final_results.append((doc, new_score))

        matched_keys = list(dict.fromkeys(
            doc.metadata.get("Key") for doc, _ in final_results if doc.metadata.get("Key")
        ))
    else:
        print_divider("BƯỚC 2: BỎ QUA RERANK")
        t_rerank = 0.0
        matched_keys = list(dict.fromkeys(
            doc.metadata.get("Key") for doc, _ in results if doc.metadata.get("Key")
        ))

    # ---------------------------------------------------
    # BƯỚC 3: FETCH FULL DOCUMENT
    # ---------------------------------------------------
    print_divider(f"BƯỚC 3: GOM NHÓM VÀ LẤY FULL DOCUMENT (Tìm thấy {len(matched_keys)} Keys)")
    t0 = time.time()
    full_docs = []
    for key in matched_keys:
        doc = ai_engine._fetch_full_doc(key, use_cache=False)
        if doc:
            full_docs.append(doc)
    t_fetch = time.time() - t0
    print(f"⏱ Thời gian fetch  : {t_fetch:.3f}s")

    final_docs = full_docs[:ai_engine.RERANK_TOP_K]
    print(f"✂️ Cắt lấy Top      : {ai_engine.RERANK_TOP_K} tài liệu đầy đủ nhất\n")

    for i, doc in enumerate(final_docs, 1):
        print(f"\n📄 [TÀI LIỆU {i}] Key: {doc['key']} | File: {doc['source']} | "
              f"Số chunks: {doc['chunk_count']} | Độ dài: {len(doc['content'])} ký tự")
        print("-" * 70)
        # IN FULL nội dung, không cắt
        for line in doc['content'].splitlines():
            print(f"  │ {line}")
        print("-" * 70)

    # ---------------------------------------------------
    # BƯỚC 4: BUILD CONTEXT
    # ---------------------------------------------------
    print_divider("BƯỚC 4: CONTEXT CUỐI CÙNG (GỬI CHO LLM)")
    t0 = time.time()
    ctx = ""
    for i, doc in enumerate(final_docs, 1):
        ctx += f"\n[Đoạn {i} | Chủ đề: {doc['key']}]\n{doc['content']}\n"
    t_build_ctx = time.time() - t0

    print(f"📏 Độ dài context  : {len(ctx)} ký tự")
    print(f"⏱ Thời gian build  : {t_build_ctx:.3f}s")
    print("\n" + "=" * 70)
    print("  📨 NỘI DUNG CONTEXT ĐẦY ĐỦ (đúng những gì LLM sẽ nhận):")
    print("=" * 70)
    print(ctx)
    print("=" * 70)
    print("  🔚 HẾT CONTEXT")
    print("=" * 70)

    # ---------------------------------------------------
    # TỔNG KẾT THỜI GIAN
    # ---------------------------------------------------
    t_total = time.time() - t_pipeline_start
    t_llm_ready = t_query + t_chroma + t_rerank + t_fetch + t_build_ctx

    print_divider("⏱ TỔNG KẾT THỜI GIAN PIPELINE (chưa gọi LLM)")
    print(f"  {'Bước':<40} {'Thời gian':>12}  {'%':>8}")
    print(f"  {'-' * 40} {'-' * 12}  {'-' * 8}")

    def row(name, t):
        pct = (t / t_llm_ready * 100) if t_llm_ready > 0 else 0
        print(f"  {name:<40} {t:>10.3f}s  {pct:>7.1f}%")

    row("1. Xử lý query (clean + enhance)", t_query)
    row(f"2. Chroma search (Top {ai_engine.SIMILARITY_TOP_K})", t_chroma)
    row("3. Rerank" if (USE_RERANK and reranker is not None) else "3. (Rerank tắt)", t_rerank)
    row(f"4. Fetch full docs ({len(final_docs)} docs)", t_fetch)
    row("5. Build context cho LLM", t_build_ctx)
    print(f"  {'-' * 40} {'-' * 12}  {'-' * 8}")
    print(f"  {'TỔNG (sẵn sàng gửi LLM)':<40} {t_llm_ready:>10.3f}s  100.0%")
    print(f"  {'TỔNG đo thực tế (gồm overhead)':<40} {t_total:>10.3f}s")
    print_divider()


if __name__ == "__main__":
    print("🚀 KHỞI ĐỘNG RAG DEBUG CLI (CẤU HÌNH RIÊNG - KHÔNG ẢNH HƯỞNG AI_ENGINE)")
    print(f"📂 Đường dẫn DB     : {ai_engine.DB_PATH}")
    print(f"🤖 Embedding Model  : {ai_engine.MODEL_EMBEDDING}")
    print(f"🎯 Similarity Top K : {ai_engine.SIMILARITY_TOP_K}")
    print(f"🎯 Rerank Top K     : {ai_engine.RERANK_TOP_K}")
    print(f"🔄 Trạng thái Rerank: {'BẬT' if USE_RERANK else 'TẮT'}")

    init_reranker()

    while True:
        try:
            q = input("\n[?] Question (or 'exit'): ").strip()
            if q.lower() in ['exit', 'quit', 'thoat']:
                break
            if not q:
                continue
            test_rag_pipeline(q)
        except KeyboardInterrupt:
            print("\n👋 Tạm biệt!")
            break
        except Exception as e:
            print(f"❌ Có lỗi xảy ra: {e}")