import os
import time
import re
import json
import yaml
import warnings
import threading
from pathlib import Path
from typing import Generator, List
from functools import lru_cache
from langchain_chroma import Chroma
from langchain_core.embeddings import Embeddings
from sentence_transformers import SentenceTransformer
from openai import OpenAI
from dotenv import load_dotenv
from student_api import get_student_data, format_student_data_for_llm
import asyncio
load_dotenv()

DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY")
DEEPSEEK_API_URL = os.getenv("DEEPSEEK_API_URL", "https://api.deepseek.com/chat/completions")

# CẤU HÌNH DB
DB_PATH          = os.getenv("CHROMA_DB_PATH", "../rag-service/chroma-db")
MODEL_EMBEDDING  = os.getenv("MODEL_EMBEDDING", "BAAI/bge-m3")
SIMILARITY_TOP_K = int(os.getenv("SIMILARITY_TOP_K"))    # số chunk lấy từ Chroma
RERANK_TOP_K     = int(os.getenv("RERANK_TOP_K"))        # số doc tốt nhất gửi LLM (lấy theo similarity)

# Rerank: TẮT HẲN, không load model reranker
ENABLE_RERANK = False
reranker      = None
USE_RERANK    = False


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


# ---------- Embedding "lười": chỉ load bge-m3 khi cần encode lần đầu ----------
_model_lock      = threading.Lock()
_embedding_model = None


def get_embedding_model() -> SentenceTransformerEmbeddings:
    """Load bge-m3 ở lần gọi đầu tiên (upload/reindex đầu tiên hoặc câu hỏi chat đầu tiên)."""
    global _embedding_model
    if _embedding_model is None:
        with _model_lock:
            if _embedding_model is None:
                import torch
                device = "cuda" if torch.cuda.is_available() else "cpu"
                _embedding_model = SentenceTransformerEmbeddings(MODEL_EMBEDDING, device=device)
    return _embedding_model


class LazyEmbeddings(Embeddings):
    """Chroma chỉ gọi tới đây khi add_documents / similarity_search.
    db.get() và db.delete() không cần embedding nên không kích hoạt load model."""

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return get_embedding_model().embed_documents(texts)

    def embed_query(self, text: str) -> List[float]:
        return get_embedding_model().embed_query(text)


# KẾT NỐI DB (chưa load model)
try:
    db = Chroma(persist_directory=DB_PATH, embedding_function=LazyEmbeddings())
    print(f"✅ Kết nối ChromaDB thành công! ({DB_PATH}) - model embedding sẽ load khi dùng lần đầu")
except Exception as e:
    print(f"❌ Lỗi kết nối DB: {e}")
    if __name__ == "__main__":
        exit()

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


# RETRIEVAL: KEY-GROUP → FULL DOC (không rerank)
def _fetch_full_doc(key: str) -> dict | None:
    """
    Lấy tất cả chunk có cùng KEY, ghép lại theo chunk_order.
    Trả về dict: {key, content, source, section, chunk_count}

    Cache Redis: full-doc đã ghép theo KEY → TTL = CACHE_TTL_QUERY (1h).
    Khi admin upload tài liệu mới → invalidate_doc_cache(key) được gọi từ build_db / main.py.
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
    1. similarity_search → top SIMILARITY_TOP_K chunks   (lần đầu sẽ load embedding model)
    2. Group theo KEY    → full document
    3. Lấy top RERANK_TOP_K theo thứ tự similarity (rerank đã tắt hẳn)

    Cache Redis: cùng query (sau clean+enhance) → bỏ qua Chroma hoàn toàn. TTL = CACHE_TTL_QUERY (1h).
    Giữ tiền tố "[norerank]" để cache cũ/mới không lẫn nhau.
    """
    cache_key = f"[norerank]{query}"

    # ── Thử cache query trước ────────────────────────────────────
    try:
        from services.cache import get_cached_query, set_cached_query
        cached = get_cached_query(cache_key)
        if cached is not None:
            print(f"✅ [Cache HIT] vdb:query")
            return cached
    except Exception:
        pass  # Redis không khả dụng → chạy retrieval bình thường

    # ── Retrieval ────────────────────────────────────────────────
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

        print(f"⏭ Bỏ qua rerank → lấy top {RERANK_TOP_K} theo similarity")
        final = full_docs[:RERANK_TOP_K]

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

#  STREAMING (FastAPI /api/chat) 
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


async def generate_suggestions(message: str, answer: str, logged_in: bool, config: dict) -> list:
    if not config.get("enabled", False):
        return []
    
    count = config.get("count", 3)
    prompt_template = config.get("prompt", "")
    login_rule = "Lưu ý: Người dùng CHƯA đăng nhập, KHÔNG gợi ý các câu hỏi liên quan đến điểm cá nhân, lịch thi, học phí." if not logged_in else ""
    
    prompt = prompt_template.format(
        message=message, answer=answer, count=count, login_rule=login_rule
    )

    try:
        # client là OpenAI client đồng bộ (sync),
        # dùng asyncio.to_thread để không block event loop của FastAPI
        def _call_llm():
            return client.chat.completions.create(
                model="deepseek-chat",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=config.get("max_tokens", 120),
                temperature=config.get("temperature", 0.7),
                response_format={"type": "json_object"}
            )

        response = await asyncio.wait_for(
            asyncio.to_thread(_call_llm),
            timeout=config.get("timeout_seconds", 6)
        )
        
        content = response.choices[0].message.content
        data = json.loads(content)
        
        if isinstance(data, dict) and "suggestions" in data:
            return data["suggestions"][:count]
        elif isinstance(data, list):
            return data[:count]
        return []
        
    except asyncio.TimeoutError:
        print("⚠ Timeout khi tạo gợi ý")
        return []
    except Exception as e:
        print(f"⚠ Lỗi tạo gợi ý: {e}")
        return []

if __name__ == "__main__":
    while True:
        q = input("\n💬 Nhập câu hỏi: ")
        if q.lower() in ["exit", "thoat"]: break
        print("\n🤖 MENTOR TRẢ LỜI:\n" + "".join(ask_bot_stream_direct(q)))