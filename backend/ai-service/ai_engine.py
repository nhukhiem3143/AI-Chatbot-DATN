import os
import time
import re
import json
import yaml
import warnings
import threading
from pathlib import Path
from typing import Generator, List
from langchain_chroma import Chroma
from langchain_core.embeddings import Embeddings
from sentence_transformers import SentenceTransformer
from openai import OpenAI
from dotenv import load_dotenv
import asyncio

load_dotenv()

DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY")
DEEPSEEK_API_URL = os.getenv("DEEPSEEK_API_URL", "https://api.deepseek.com/chat/completions")

# CẤU HÌNH DB
DB_PATH          = os.getenv("CHROMA_DB_PATH", "../rag-service/chroma-db")
MODEL_EMBEDDING  = os.getenv("MODEL_EMBEDDING", "BAAI/bge-m3")
SIMILARITY_TOP_K = int(os.getenv("SIMILARITY_TOP_K", "20"))
RERANK_TOP_K     = int(os.getenv("RERANK_TOP_K", "5"))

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
    global _embedding_model
    if _embedding_model is None:
        with _model_lock:
            if _embedding_model is None:
                import torch
                device = "cuda" if torch.cuda.is_available() else "cpu"
                _embedding_model = SentenceTransformerEmbeddings(MODEL_EMBEDDING, device=device)
    return _embedding_model

class LazyEmbeddings(Embeddings):
    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return get_embedding_model().embed_documents(texts)

    def embed_query(self, text: str) -> List[float]:
        return get_embedding_model().embed_query(text)

# KẾT NỐI DB (chưa load model)
try:
    db = Chroma(persist_directory=DB_PATH, embedding_function=LazyEmbeddings())
    print(f"✅ Kết nối ChromaDB thành công! ({DB_PATH}) - model embedding sẽ load khi dùng lần đầu")
        # --- DEBUG: kiểm tra DB có dữ liệu thật không ---
    print("📂 DB_PATH tuyệt đối :", os.path.abspath(DB_PATH))
    print("📊 Số chunk trong DB :", db._collection.count())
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

ABBREVIATIONS_PATH = os.getenv(
    "ABBREVIATIONS_PATH",
    str(Path(__file__).resolve().parent.parent / "intent-service" / "config" / "abbreviations.json"),
)

def load_abbreviations():
    try:
        with open(ABBREVIATIONS_PATH, 'r', encoding='utf-8') as f:
            raw = json.load(f)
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
    return " ".join(ABBREVIATIONS.get(re.sub(r'[^\w\s]', '', w), w) for w in words)

def enhance_query(original_query):
    query_lower = original_query.lower()
    extra = [v for k, v in SEMANTIC_MAP.items() if k in query_lower]
    return f"{original_query} {' '.join(extra)}" if extra else original_query

# RETRIEVAL: KEY-GROUP → FULL DOC (không rerank)
def _fetch_full_doc(key: str, use_cache: bool = True) -> dict | None:
    if use_cache:
        try:
            from services.cache import get_cached_doc, set_cached_doc
            cached = get_cached_doc(key)
            if cached is not None:
                return cached
        except Exception:
            pass

    try:
        res = db.get(where={"Key": key})
        if not (res and res.get("documents")):
            return None
        pairs = sorted(
            zip(res["documents"], res["metadatas"]),
            key=lambda x: x[1].get("chunk_order", 0)
        )
        full_text = "\n\n".join(doc for doc, _ in pairs if doc.strip())
        meta = pairs[0][1] if pairs else {}
        result = {
            "key": key, "content": full_text,
            "source": meta.get("source", "unknown"),
            "section": meta.get("Section", ""),
            "chunk_count": len(pairs),
        }
        if use_cache:
            try:
                from services.cache import set_cached_doc
                set_cached_doc(key, result)
            except Exception:
                pass
        return result
    except Exception as e:
        print(f"⚠ Lỗi fetch KEY={key}: {e}")
        return None

def _retrieve_and_rerank(query: str, use_cache: bool = True) -> list[dict]:
    cache_key = f"[norerank]{query}"
    
    # Chỉ đọc cache nếu use_cache=True
    if use_cache:
        try:
            from services.cache import get_cached_query, set_cached_query
            cached = get_cached_query(cache_key)
            if cached is not None:
                print(f"✅ [Cache HIT] vdb:query")
                return cached
        except Exception:
            pass

    try:
        results = db.similarity_search_with_score(query, k=SIMILARITY_TOP_K)
        matched_keys = list(dict.fromkeys(
            doc.metadata.get("Key") for doc, _ in results if doc.metadata.get("Key")
        ))
        print(f"\n🔎 Top {SIMILARITY_TOP_K} chunks (trước group):")
        for i, (doc, score) in enumerate(results[:3], 1):
            print(f"  {i}. score={score:.3f} | Key={doc.metadata.get('Key','?')}")

        full_docs = []
        for key in matched_keys:
            doc = _fetch_full_doc(key, use_cache=use_cache)  # Truyền use_cache
            if doc:
                full_docs.append(doc)

        if not full_docs:
            return []

        print(f"⏭ Bỏ qua rerank → lấy top {RERANK_TOP_K} theo similarity")
        final = full_docs[:RERANK_TOP_K]

        if use_cache:
            try:
                from services.cache import set_cached_query
                set_cached_query(cache_key, final)
            except Exception:
                pass

        return final
    except Exception as e:
        print(f"❌ [RETRIEVAL ERROR] {e}")
        return []

# BUILD USER MESSAGE 
def _build_user_message(context: str, question: str) -> str:
    return (
        f"DỮ LIỆU:\n{context}\n\n"
        "YÊU CẦU:\n"
        "- Trả lời ĐÚNG TRỌNG TÂM câu hỏi.\n"
        "- QUY TẮC XỬ LÝ TRẠNG THÁI:\n"
        "  + Nếu `trang_thai` = 'Bảo lưu' hoặc 'Bỏ học': Thông báo, không nhắc học phí/lịch thi.\n"
        "- QUY TẮC GỢI Ý MÔN HỌC:\n"
        "  + Nếu người dùng hỏi 'gợi ý môn', 'nên học môn gì', 'kỳ tới học gì' "
        "→ CHỈ sử dụng dữ liệu trong trường `goi_y_mon`.\n"
        "  + Trình bày theo thứ tự ưu tiên: mức 1 (cần xử lý ngay), mức 2 (đúng kỳ), mức 3 (học vượt).\n"
        "  + Với môn tự chọn (nhom_tu_chon có giá trị): nếu lý do ghi 'còn thiếu X môn', "
        "hãy liệt kê TẤT CẢ các môn trong nhóm đó để SV chọn (VD: chọn 1 trong 2).\n"
        "  + KHÔNG tự ý liệt kê môn không có trong `goi_y_mon`.\n"
        "  + KHÔNG gọi môn 'chưa học' là 'nợ' (chỉ môn trượt mới là nợ thực sự).\n"
        "- Nếu hỏi 'kỳ này': lọc `grades` theo `hoc_luc.hoc_ky_hien_tai`.\n"
        "- Trả lời có cấu trúc, gạch đầu dòng, rõ ràng.\n\n"
        "- QUY TẮC NGÔN NGỮ (BẮT BUỘC):\n"
        "  + Xưng hô tự nhiên: gọi tên SV hoặc 'bạn'. TUYỆT ĐỐI KHÔNG nói 'người dùng', 'user'.\n"
        "  + KHÔNG dùng các từ ngữ kỹ thuật/hệ thống: 'xác thực', 'đã đăng nhập', "
        "'hệ thống', 'database', 'API', 'snapshot', 'SQL', 'RAG', 'query', "
        "'dữ liệu hệ thống', 'mã SV đã xác thực', 'thông tin cơ bản', 'thông tin chi tiết'.\n"
        "  + KHÔNG mô tả cách lấy dữ liệu, KHÔNG nhắc cơ chế hoạt động nội bộ.\n"
        "  + Chỉ trình bày KẾT QUẢ cuối cùng cho SV hiểu.\n\n"
        f"CÂU HỎI: {question}"
    )

# Sửa get_rag_context để nhận use_cache
def get_rag_context(query: str, use_cache: bool = True) -> str:
    print(f"🔍 [QUERY GỐC]     : {query}")
    clean_q = clean_input(query)
    search_q = enhance_query(clean_q)
    print(f"🔍 [QUERY ĐÃ XỬ LÝ]: {search_q}")
    top_docs = _retrieve_and_rerank(search_q, use_cache=use_cache)
    
    if not top_docs:
        return "Không tìm thấy tài liệu liên quan."
        
    ctx = ""
    for i, doc in enumerate(top_docs, 1):
        ctx += f"\n[Đoạn {i} | Chủ đề: {doc['key']}]\n{doc['content']}\n"
    return ctx

# STREAMING (HYBRID: SQL + RAG)
def ask_bot_hybrid_stream(
    user_question: str, 
    sql_data: dict | None = None, 
    snapshot_data: dict | None = None,
    rag_context: str | None = None, 
    chat_history: str | None = None
) -> Generator[str, None, None]:
    
    parts = []

    # 1. Lịch sử hội thoại
    if chat_history:
        parts.append(f"=== LỊCH SỬ HỘI THOẠI GẦN ĐÂY ===\n{chat_history}\n(Dựa vào lịch sử để hiểu ngữ cảnh. KHÔNG lặp lại câu trả lời cũ.)\n")

    # 2. Snapshot (Thông tin cơ bản - Luôn có nếu đã login)
    if snapshot_data:
        parts.append(f"=== THÔNG TIN CƠ BẢN CỦA SINH VIÊN ===\n{json.dumps(snapshot_data, ensure_ascii=False, indent=2)}")

    # 3. Dữ liệu SQL (Full data chi tiết - Chỉ có nếu hỏi sâu)
    if sql_data:
        parts.append(f"=== DỮ LIỆU CHI TIẾT SINH VIÊN ===\n{json.dumps(sql_data, ensure_ascii=False, indent=2)}")

    # 4. Dữ liệu RAG
    if not rag_context:
        rag_context = get_rag_context(user_question)
    parts.append(f"=== TÀI LIỆU QUY CHẾ & HƯỚNG DẪN ===\n{rag_context}")

    # 5. Tạo Context và User Message
    context = "\n".join(parts).strip()
    user_message = _build_user_message(context, user_question)

    start = time.time()
    stream = client.chat.completions.create(
        model="deepseek-chat",
        messages=[{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user_message}],
        temperature=0.3, max_tokens=4000, stream=True,
    ) 
    for chunk in stream:
        delta = chunk.choices[0].delta
        if delta and delta.content: yield delta.content
    print(f"⚡ Xử lý (hybrid stream): {round(time.time()-start, 2)}s")

import asyncio
import json
import re

# Hàm phụ trợ để parse JSON an toàn, chống lỗi "Extra data"
def safe_parse_json(text: str):
    try:
        # 1. Xóa các khối markdown code block nếu LLM tự thêm vào
        text = text.strip()
        text = re.sub(r'^```(?:json)?\s*', '', text, flags=re.IGNORECASE)
        text = re.sub(r'\s*```$', '', text)
        
        # 2. Thử parse trực tiếp
        return json.loads(text)
    except json.JSONDecodeError:
        # 3. Nếu vẫn lỗi, dùng Regex để tìm đúng object JSON (từ { đến }) hoặc mảng (từ [ đến ])
        try:
            match_obj = re.search(r'\{.*\}', text, re.DOTALL)
            if match_obj:
                return json.loads(match_obj.group(0))
            
            match_arr = re.search(r'\[.*\]', text, re.DOTALL)
            if match_arr:
                return json.loads(match_arr.group(0))
        except Exception:
            pass
    return None

# GỢI Ý CÂU HỎI (Đã sửa)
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
        
        # SỬ DỤNG HÀM SAFE_PARSE_JSON THAY VÌ JSON.LOADS TRỰC TIẾP
        data = safe_parse_json(content)
        
        if not data:
            return []
            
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

# TEST CLI
if __name__ == "__main__":
    while True:
        q = input("\n💬 Nhập câu hỏi: ")
        if q.lower() in ["exit", "thoat"]: break
        # Đổi sang hàm hybrid (truyền sql_data=None để test RAG thuần)
        print("\n🤖 MENTOR TRẢ LỜI:\n" + "".join(ask_bot_hybrid_stream(user_question=q)))