import os
import time
import re
import json
import yaml
import warnings
from pathlib import Path
from typing import Generator, List
from functools import lru_cache
from langchain_chroma import Chroma
from langchain_core.embeddings import Embeddings
from sentence_transformers import SentenceTransformer, CrossEncoder
from openai import OpenAI
from dotenv import load_dotenv
from student_api import get_student_data, format_student_data_for_llm

load_dotenv()

DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY")
DEEPSEEK_API_URL = os.getenv("DEEPSEEK_API_URL", "https://api.deepseek.com/chat/completions")

# CẤU HÌNH DB
DB_PATH          = os.getenv("CHROMA_DB_PATH", "../rag-service/chroma-db")
MODEL_EMBEDDING  = os.getenv("MODEL_EMBEDDING", "BAAI/bge-m3")
MODEL_RERANKER   = os.getenv("MODEL_RERANKER", "BAAI/bge-reranker-v2-m3")
SIMILARITY_TOP_K = int(os.getenv("SIMILARITY_TOP_K"))    # số chunk lấy từ Chroma
MAX_RERANK_DOCS  = int(os.getenv("MAX_RERANK_DOCS"))     # số full-doc đưa vào reranker
RERANK_TOP_K     = int(os.getenv("RERANK_TOP_K"))        # số doc tốt nhất gửi LLM
MAX_RERANK_CHARS = int(os.getenv("MAX_RERANK_CHARS"))    # cắt tạm cho reranker

# BẬT/TẮT RERANK (true/false, 1/0, yes/no, on/off)
ENABLE_RERANK = os.getenv("ENABLE_RERANK", "false").strip().lower() in ("1", "true", "yes", "on")


warnings.filterwarnings("ignore")
print("⏳ Đang khởi động hệ thống AI...")

# EMBEDDING WRAPPER
class SentenceTransformerEmbeddings(Embeddings):
    def __init__(self, model_name: str, device: str = "cuda"):
        print(f"⏳ Đang load Embedding model {model_name} trên {device} ...")
        self.model = SentenceTransformer(model_name, device=device, trust_remote_code=True)
        print("✅ Embedding model loaded")

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        try:
            return self.model.encode(
                texts,
                batch_size=16,
                show_progress_bar=False,
                normalize_embeddings=True,
                convert_to_numpy=True
            ).tolist()
        except RuntimeError as e:
            if "out of memory" in str(e):
                print("⚠ GPU hết bộ nhớ! Đang thử lại với CPU...")
                self.model.to("cpu")
                return self.embed_documents(texts)
            raise e

    def embed_query(self, text: str) -> List[float]:
        return self.model.encode(
            text,
            normalize_embeddings=True,
            convert_to_numpy=True
        ).tolist()


# KHỞI TẠO MODEL + DB 
try:
    import torch
    _device         = "cuda" if torch.cuda.is_available() else "cpu"
    embedding_model = SentenceTransformerEmbeddings(MODEL_EMBEDDING, device=_device)
    db              = Chroma(persist_directory=DB_PATH, embedding_function=embedding_model)
    print(f"✅ Kết nối ChromaDB thành công! ({DB_PATH})")
except Exception as e:
    print(f"❌ Lỗi kết nối DB: {e}")
    if __name__ == "__main__":
        exit()

# Chỉ load Reranker khi được bật (tắt rerank => tiết kiệm RAM và thời gian khởi động)
if ENABLE_RERANK:
    try:
        reranker = CrossEncoder(MODEL_RERANKER, device="cpu", max_length=512)
        print(f"✅ Reranker loaded ({MODEL_RERANKER})")
    except Exception as e:
        reranker = None
        print(f"⚠ Không load được Reranker: {e}")
else:
    reranker = None
    print("⏭ ENABLE_RERANK=false → bỏ qua Reranker, lấy top theo similarity")

# Trạng thái rerank thực tế (bật và load thành công)
USE_RERANK = ENABLE_RERANK and reranker is not None

client = OpenAI(api_key=DEEPSEEK_API_KEY, base_url=DEEPSEEK_API_URL)

# CONFIG 
def load_bot_config():
    config_path = os.path.join(os.path.dirname(__file__), "bot_config.yml")
    try:
        with open(config_path, 'r', encoding='utf-8') as f:
            return yaml.safe_load(f)
    except Exception as e:
        print(f"❌ Lỗi đọc file cấu hình: {e}")
        return {}

# Từ điển viết tắt dùng chung với intent-service (config/abbreviations.json)
ABBREVIATIONS_PATH = os.getenv(
    "ABBREVIATIONS_PATH",
    str(Path(__file__).resolve().parent.parent / "intent-service" / "config" / "abbreviations.json"),
)

def load_abbreviations():
    try:
        with open(ABBREVIATIONS_PATH, 'r', encoding='utf-8') as f:
            raw = json.load(f)
        # khóa bắt đầu bằng "_" là ghi chú -> bỏ qua (giống preprocess.py của intent-service)
        return {k.lower(): v for k, v in raw.items() if not k.startswith("_")}
    except Exception as e:
        print(f"❌ Lỗi đọc từ điển viết tắt ({ABBREVIATIONS_PATH}): {e}")
        return {}

_CONFIG       = load_bot_config()
ABBREVIATIONS = load_abbreviations()
SEMANTIC_MAP  = _CONFIG.get('semantic_map', {})
SYSTEM_PROMPT = _CONFIG.get('system_prompt', "")


# QUERY HELPERS 
def clean_input(text):
    if not text: return ""
    text  = text.lower().strip()
    words = text.split()
    return " ".join(
        ABBREVIATIONS.get(re.sub(r'[^\w\s]', '', w), w) for w in words
    )

def enhance_query(original_query):
    query_lower = original_query.lower()
    extra = [v for k, v in SEMANTIC_MAP.items() if k in query_lower]
    return f"{original_query} {' '.join(extra)}" if extra else original_query


# RETRIEVAL: KEY-GROUP → FULL DOC → RERANK
def _truncate_for_rerank(text: str) -> str:
    """Cắt tạm để rerank nhanh hơn, không thay đổi nội dung gốc."""
    if len(text) <= MAX_RERANK_CHARS:
        return text
    return text[:MAX_RERANK_CHARS].rsplit(' ', 1)[0] + " ... [cắt ngắn cho rerank]"


def _fetch_full_doc(key: str) -> dict | None:
    """
    Lấy tất cả chunk có cùng KEY, ghép lại theo chunk_order.
    Trả về dict: {key, content, source, section, chunk_count}

    Cache Redis: full-doc đã ghép theo KEY → TTL = CACHE_TTL_QUERY (1h).
    Khi admin upload tài liệu mới → gọi invalidate_doc_cache(key) từ admin.py.
    """
    # ── Thử cache trước ──────────────────────────────────────────
    try:
        from services.cache import get_cached_doc, set_cached_doc
        cached = get_cached_doc(key)
        if cached is not None:
            return cached
    except Exception:
        pass  # Redis không khả dụng → fetch từ Chroma bình thường

    # ── Fetch từ ChromaDB ────────────────────────────────────────
    try:
        res = db.get(where={"Key": key})
        if not (res and res.get("documents")):
            return None
        pairs = sorted(
            zip(res["documents"], res["metadatas"]),
            key=lambda x: x[1].get("chunk_order", 0)
        )
        full_text = "\n\n".join(doc for doc, _ in pairs if doc.strip())
        meta      = pairs[0][1] if pairs else {}
        result = {
            "key"        : key,
            "content"    : full_text,
            "source"     : meta.get("source", "unknown"),
            "section"    : meta.get("Section", ""),
            "chunk_count": len(pairs),
        }

        # ── Lưu cache sau khi fetch thành công ───────────────────
        try:
            from services.cache import set_cached_doc
            set_cached_doc(key, result)
        except Exception:
            pass

        return result
    except Exception as e:
        print(f"⚠ Lỗi fetch KEY={key}: {e}")
        return None


def _retrieve_and_rerank(query: str) -> list[dict]:
    """
    1. similarity_search → top SIMILARITY_TOP_K chunks
    2. Group theo KEY    → full document
    3. CrossEncoder rerank trên full doc (nếu ENABLE_RERANK=true)
       hoặc lấy theo thứ tự similarity (nếu false)
    4. Trả về top RERANK_TOP_K docs

    Cache Redis: cùng query (sau clean+enhance) → bỏ qua Chroma + CrossEncoder hoàn toàn.
    TTL = CACHE_TTL_QUERY (1h).
    Cache key có tiền tố riêng khi tắt rerank để 2 chế độ không dùng lẫn kết quả của nhau.
    """
    cache_key = query if USE_RERANK else f"[norerank]{query}"

    # ── Thử cache query trước ────────────────────────────────────
    try:
        from services.cache import get_cached_query, set_cached_query
        cached = get_cached_query(cache_key)
        if cached is not None:
            print(f"✅ [Cache HIT] vdb:query")
            return cached
    except Exception:
        pass  # Redis không khả dụng → chạy retrieval bình thường

    # ── Retrieval + Rerank thật ──────────────────────────────────
    try:
        results      = db.similarity_search_with_score(query, k=SIMILARITY_TOP_K)
        # Giữ thứ tự similarity (gần nhất trước), loại trùng KEY
        matched_keys = list(dict.fromkeys(
            doc.metadata.get("Key") for doc, _ in results if doc.metadata.get("Key")
        ))
        print(f"\n🔎 Top {SIMILARITY_TOP_K} chunks (trước group):")
        for i, (doc, score) in enumerate(results[:3], 1):
            print(f"  {i}. score={score:.3f} | Key={doc.metadata.get('Key','?')}")

        # Group theo KEY → fetch full doc (mỗi _fetch_full_doc đã có cache riêng)
        full_docs = []
        for key in matched_keys:
            doc = _fetch_full_doc(key)
            if doc:
                full_docs.append(doc)

        if not full_docs:
            return []

        # Rerank trên full document
        if not USE_RERANK:
            if ENABLE_RERANK:
                print("⚠ Reranker không khả dụng → lấy top theo similarity")
            else:
                print(f"⏭ Bỏ qua rerank → lấy top {RERANK_TOP_K} theo similarity")
            final = full_docs[:RERANK_TOP_K]
        else:
            rerank_pool  = full_docs[:MAX_RERANK_DOCS]
            if len(full_docs) > MAX_RERANK_DOCS:
                print(f"⚡ Giới hạn rerank chỉ {MAX_RERANK_DOCS} documents")

            rerank_pairs = [(query, _truncate_for_rerank(d["content"])) for d in rerank_pool]

            t0           = time.time()
            scores       = reranker.predict(rerank_pairs, show_progress_bar=False)
            sorted_docs  = sorted(zip(rerank_pool, scores), key=lambda x: x[1], reverse=True)

            print(f"\n🏆 Top {RERANK_TOP_K} sau Rerank ({round(time.time()-t0, 2)}s):")
            for i, (doc, score) in enumerate(sorted_docs[:RERANK_TOP_K], 1):
                print(f"  {i}. rerank={score:.4f} | Key={doc['key']} | Source={doc['source']}")
            print("====================================\n")

            final = [doc for doc, _ in sorted_docs[:RERANK_TOP_K]]

        # ── Lưu cache kết quả query ──────────────────────────────
        try:
            from services.cache import set_cached_query
            set_cached_query(cache_key, final)
        except Exception:
            pass

        return final

    except Exception as e:
        print(f"❌ [RETRIEVAL ERROR] {e}")
        return []

# BUILD CONTEXT 
def _build_context(user_question: str, ma_sv, chat_history) -> str:
    parts = []

    if chat_history:
        parts.append(
            "=== LỊCH SỬ HỘI THOẠI GẦN ĐÂY ===\n"
            f"{chat_history}\n"
            "(Dựa vào lịch sử để hiểu ngữ cảnh. KHÔNG lặp lại câu trả lời cũ.)\n"
        )

    if ma_sv:
        student_data = get_student_data(ma_sv)  # đã có cache Redis trong student_api.py
        if student_data:
            parts.append(
                "=== DỮ LIỆU SINH VIÊN (HỆ THỐNG ĐÃ XÁC THỰC) ===\n"
                + format_student_data_for_llm(student_data)
            )

    clean_q  = clean_input(user_question)
    search_q = enhance_query(clean_q)
    print(f"🔍 [QUERY GỐC]     : {user_question}")
    print(f"🔍 [QUERY TÌM KIẾM]: {search_q}")

    top_docs = _retrieve_and_rerank(search_q)

    if top_docs:
        ctx = ""
        for i, doc in enumerate(top_docs, 1):
            ctx += f"\n[Đoạn {i} | Chủ đề: {doc['key']}]\n{doc['content']}\n"
        parts.append(f"=== TÀI LIỆU QUY CHẾ & HƯỚNG DẪN ===\n{ctx}")

    return "\n".join(parts).strip()


def _build_user_message(context: str, question: str) -> str:
    return (
        f"DỮ LIỆU:\n{context}\n\n"
        "YÊU CẦU:\n"
        "- Trả lời ĐÚNG TRỌNG TÂM câu hỏi.\n"
        "- Nếu câu hỏi liên quan đến năm học, nợ môn, tín chỉ, tốt nghiệp → PHẢI dùng số liệu trong dữ liệu trên.\n"
        "- Trả lời có cấu trúc, gạch đầu dòng, rõ ràng.\n\n"
        f"CÂU HỎI: {question}"
    )

#  STREAMING (Flask /api/chat) 
def ask_bot_stream_direct(
    user_question: str,
    ma_sv=None,
    chat_history=None,
) -> Generator[str, None, None]:
    cleaned = (user_question or "").strip()
    if not cleaned or len(cleaned) < 4:
        yield "Chào bạn! Bạn cần hỏi gì về học vụ, quy chế hay thủ tục ạ?"
        return
    ctx          = _build_context(user_question, ma_sv, chat_history)
    user_message = _build_user_message(ctx, user_question)
    start        = time.time()

    stream = client.chat.completions.create(
        model="deepseek-chat",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": user_message},
        ],
        temperature=0.3,
        max_tokens=4000,
        stream=True,
    )

    for chunk in stream:
        delta = chunk.choices[0].delta
        if delta and delta.content:
            yield delta.content

    print(f"⚡ Xử lý (stream): {round(time.time()-start, 2)}s")


if __name__ == "__main__":
    while True:
        q = input("\n💬 Nhập câu hỏi: ")
        if q.lower() in ["exit", "thoat"]: break
        print(f"\n🤖 MENTOR TRẢ LỜI:\n{ask_bot_stream_direct(q)}")