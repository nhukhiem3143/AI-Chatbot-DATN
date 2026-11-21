"""
API của ai-service.
"""
import json
import os
import re
import threading
from datetime import datetime, timedelta, timezone
from collections import Counter
from typing import Generator, List, Optional
import yaml
import time 
import requests
import uuid
from fastapi import BackgroundTasks
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException
from services.cache import get_cached_sql, set_cached_sql, ENABLE_CACHE_HYBRID
import ai_engine  # kết nối ChromaDB; model embedding load lười khi cần
from sentence_transformers import CrossEncoder

# Import cache cho SQL (nếu có)
try:
    from services.cache import get_cached_sql, set_cached_sql, ENABLE_CACHE_HYBRID
except ImportError:
    # Fallback nếu chưa cài đặt cache
    def get_cached_sql(key): return None
    def set_cached_sql(key, value, ttl=300): pass
    ENABLE_CACHE_HYBRID = True
# build_db (giữ nguyên, mount từ rag-service)
try:
    import build_db
except Exception as _e:
    build_db = None
    print(f"⚠ Không import được build_db -> chức năng upload tài liệu bị tắt: {_e}")

INTENT_SERVICE_URL = os.getenv("INTENT_SERVICE_URL", "http://localhost:8001")
INTENT_TIMEOUT     = float(os.getenv("INTENT_TIMEOUT", "10"))
HISTORY_TURNS      = int(os.getenv("HISTORY_TURNS", "6"))

# Đường dẫn Node.js API
DATA_SERVICE_URL = os.getenv("DATA_SERVICE_URL", "http://data-service:3000/api/chatbot")


# --- Khai báo biến toàn cục cho Reranker ---
RERANKER_MODEL_NAME = "BAAI/bge-reranker-v2-m3"
_reranker_model = None
_reranker_lock = threading.Lock()

class RagTestRequest(BaseModel):
    query: str
    use_rerank: bool = False

# Upload tài liệu
MAX_UPLOAD_MB   = int(os.getenv("MAX_UPLOAD_MB", "25"))
DOC_CATEGORIES  = ("Học vụ", "Tuyển sinh", "Tài chính", "Khác")
ALLOWED_EXT     = (".md",)
META_FILENAME   = ".doc_meta.json"
_ingest_lock    = threading.Lock()
_processing: set = set()
_errors: dict    = {}

app = FastAPI(title="ai-service")

_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
if _origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Intent", "X-Route", "X-Action"],
    )

class Turn(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    ma_sv: Optional[str] = None
    logged_in: bool = False
    history: List[Turn] = []
    conversation_id: Optional[str] = None # Thêm dòng này
    user_id: Optional[str] = "guest"  

class SuggestRequest(BaseModel):
    message: str
    answer: str
    history: List[Turn] = []
    logged_in: bool = False

def _result(success: bool, status: str, message: str, name: Optional[str] = None,
            http: int = 200, **extra) -> JSONResponse:
    body = {"success": success, "status": status, "message": message}
    if name:
        body["filename"] = name
    body.update({k: v for k, v in extra.items() if v is not None})
    return JSONResponse(status_code=http, content=body)

@app.exception_handler(StarletteHTTPException)
async def _http_exc_handler(request, exc: StarletteHTTPException):
    msg = exc.detail if isinstance(exc.detail, str) else "Yêu cầu không hợp lệ"
    return JSONResponse(status_code=exc.status_code, content={"success": False, "status": "failed", "message": msg, "detail": msg})

@app.exception_handler(RequestValidationError)
async def _validation_exc_handler(request, exc: RequestValidationError):
    msg = "Dữ liệu gửi lên không hợp lệ (thiếu file hoặc sai định dạng)"
    return JSONResponse(status_code=422, content={"success": False, "status": "failed", "message": msg, "detail": msg})

# ---------------------------------------------------------------- helpers
def call_intent(text: str, logged_in: bool, history: List[dict]) -> dict:
    try:
        res = requests.post(
            f"{INTENT_SERVICE_URL}/route",
            json={"text": text, "logged_in": logged_in, "history": history},
            timeout=INTENT_TIMEOUT,
        )
        res.raise_for_status()
        return res.json()
    except Exception as e:
        print(f"⚠ Không gọi được intent-service ({INTENT_SERVICE_URL}): {e} -> dùng RAG mặc định")
        return {"intent": None, "route": "rag", "action": "rag", "reply": None}

# lịch sử dụng Redis Cache cho SQL (nếu có)
def history_to_text(history: List[dict]) -> str:
    lines = []
    for t in history[-2 * HISTORY_TURNS:]:
        who = "Sinh viên" if t.get("role") == "user" else "Trợ lý"
        lines.append(f"{who}: {t.get('content', '')}")
    return "\n".join(lines)

def get_full_history(conversation_id: str, fallback_history: list):
    if not conversation_id:
        return fallback_history

    from services.cache import get_history_cache, push_history_cache

    # 1. Thử lấy từ Redis
    cached_hist = get_history_cache(conversation_id)
    if cached_hist:
        print(f"⚡ [HISTORY] Redis HIT ({len(cached_hist)} tin) | conv={conversation_id}")
        return cached_hist
    print(f"💤 [HISTORY] Redis MISS | conv={conversation_id}")

    # 2. Redis miss -> lấy từ DB qua Node.js
    try:
        res = requests.get(f"{DATA_SERVICE_URL}/messages/{conversation_id}", timeout=3)
        print(f"🐢 [HISTORY] DB status={res.status_code} | conv={conversation_id}")
        if res.status_code == 200:
            rows = res.json().get("data", [])
            # Chuẩn hoá key: DB trả "message", history_to_text cần "content"
            db_hist = [{"role": m["role"], "content": m["message"]} for m in rows]
            if db_hist:
                print(f"🐢 [HISTORY] Lấy từ DB: {len(db_hist)} tin, đồng bộ lại Redis")
                for msg in db_hist:  # DB đã sắp ASC (cũ -> mới)
                    push_history_cache(conversation_id, msg["role"], msg["content"])
                return db_hist
    except Exception as e:
        print(f"❌ [HISTORY] Lỗi lấy từ DB: {e}")

    print(f"↩️ [HISTORY] Dùng fallback từ frontend ({len(fallback_history)} tin)")
    return fallback_history
    
def stream_llm_messages(messages: list) -> Generator[str, None, None]:
    stream = ai_engine.client.chat.completions.create(
        model="deepseek-chat",
        messages=messages,
        temperature=0.3,
        max_tokens=1500,
        stream=True,
    )
    for chunk in stream:
        delta = chunk.choices[0].delta
        if delta and delta.content:
            yield delta.content

# ==========================================
# LỚP 1: HÀM LẤY SNAPSHOT NHỎ (CACHE REDIS)
# ==========================================
def fetch_snapshot(ma_sv: str) -> Optional[dict]:
    """Lấy dữ liệu tổng hợp (Rich Snapshot) của SV, rút gọn ~800 token, cache 15 phút"""
    if not ma_sv:
        return None
        
    cache_key = f"snapshot:{ma_sv}"
    cached = get_cached_sql(cache_key)
    if cached is not None:
        print(f"✅ [Cache HIT] Rich Snapshot của {ma_sv}")
        return cached
    
    try:
        # Gọi API rich-snapshot mới của Node.js
        res = requests.get(f"{DATA_SERVICE_URL}/student/{ma_sv}/rich-snapshot", timeout=5)
        res.raise_for_status()
        snapshot = res.json().get("data", None)
        
        # Cache 15 phút (900s)
        if snapshot:
            set_cached_sql(cache_key, snapshot, ttl=900)
            
        return snapshot
    except Exception as e:
        print(f"⚠ Lỗi lấy rich snapshot cho {ma_sv}: {e}")
        return None

# ==========================================
# HÀM GỌI SQL TỪ NODE.JS (CÓ CACHE REDIS)
# ==========================================
# ==========================================
# HÀM GỌI SQL TỪ NODE.JS (CÓ CACHE REDIS)
# ==========================================
def fetch_student_group_data(ma_sv: str, api_group: str, use_cache: bool = True, msg_id: str = None): # <--- THÊM msg_id
    """Gọi API nhóm từ Node.js (CÓ CACHE REDIS)"""
    if not ma_sv or not api_group:
        return None
    
    cache_key = f"sql:{ma_sv}:{api_group}"
    
    # 1. Thử lấy từ Redis (nếu bật cache)
    if use_cache:
        cached = get_cached_sql(cache_key)
        if cached is not None:
            print(f"✅ [Cache HIT] SQL {api_group} của {ma_sv}")
            return cached
    
    # 2. Gọi API Node.js
    try:
        # Tạo headers để gắn message_id sang cho Node.js ghi log
        headers = {}
        if msg_id:
            headers["x-message-id"] = str(msg_id) # <--- THÊM DÒNG NÀY

        url = f"{DATA_SERVICE_URL}/student/{ma_sv}/{api_group}"
        res = requests.get(url, headers=headers, timeout=5) # <--- THÊM headers=headers
        res.raise_for_status()
        data = res.json().get("data", None)
        
        # 3. Lưu vào Redis
        if data and use_cache:
            set_cached_sql(cache_key, data)
            
        return data
    except Exception as e:
        print(f"⚠ Lỗi lấy dữ liệu nhóm {api_group} của SV {ma_sv}: {e}")
        return None

def dispatch(route_out: dict, req: ChatRequest, history: List[dict], msg_id: str = None,
             trace: Optional[dict] = None) -> Generator[str, None, None]:
    # trace: nơi ghi lại ROUTE THỰC TẾ đã chạy (khác với intent dự đoán) để thống kê Dashboard
    if trace is None:
        trace = {}
    action = route_out.get("action")
    api_group = route_out.get("api_group")
    ma_sv = req.ma_sv

    # 1. Các câu trả lời cố định
    if action in ("reply", "refuse", "ask_login", "clarify"):
        trace["mode"] = "direct"
        yield route_out.get("reply") or "Bạn có thể nói rõ hơn được không?"
        return

    # 2. Fallback LLM
    if action == "llm_fallback":
        messages = route_out.get("llm_messages")
        if messages:
            trace["mode"] = "llm"
            yield from stream_llm_messages(messages)
            return

    # Xác định có nên dùng cache hay không
    use_cache = ENABLE_CACHE_HYBRID if (api_group and ma_sv) else True

    # 3. LUÔN LẤY SNAPSHOT NẾU ĐÃ LOGIN
    snapshot_data = fetch_snapshot(ma_sv) if ma_sv else None

    # 4. LUÔN GỌI RAG
    rag_context = ai_engine.get_rag_context(req.message, use_cache=use_cache)
    
    # 5. GỌI SQL (Chỉ lấy full data nếu action là sql hoặc hybrid)
    sql_data = None
    trace["rag_hit"] = bool(rag_context and str(rag_context).strip())
    trace["sql_attempted"] = False
    if action in ("sql", "hybrid") and api_group and ma_sv:
        # <--- THÊM TRUYỀN msg_id=msg_id VÀO ĐÂY
        trace["sql_attempted"] = True
        sql_data = fetch_student_group_data(ma_sv, api_group, use_cache=use_cache, msg_id=msg_id)
    trace["sql_ok"] = bool(sql_data)
    # Có dữ liệu SQL thật -> Hybrid (RAG + SQL); ngược lại chỉ dùng RAG (+ snapshot)
    trace["mode"] = "hybrid" if sql_data else "rag"

    # In log debug chế độ
    if sql_data and snapshot_data:
        print(f"🚀 [CHẾ ĐỘ] HYBRID (RAG + SQL + SNAPSHOT) | API: {api_group} | SV: {ma_sv}")
    elif snapshot_data:
        print(f"📚 [CHẾ ĐỘ] RAG + SNAPSHOT (Không gọi full API) | SV: {ma_sv}")
    else:
        print(f"📚 [CHẾ ĐỘ] RAG ONLY (Khách vãng lai hoặc Cố vấn)")

    # 6. Gọi LLM (Truyền thêm snapshot_data)
    yield from ai_engine.ask_bot_hybrid_stream(
        user_question=req.message,
        sql_data=sql_data,
        snapshot_data=snapshot_data,
        rag_context=rag_context,
        chat_history=history_to_text(history)
    )
# ---------------------------------------------------------------- endpoints
@app.get("/health")
def health():
    return {"status": "ok", "intent_service": INTENT_SERVICE_URL}

def generate_title_bg(conv_id: str, question: str):
    try:
        prompt = f"Tóm tắt câu hỏi sau thành một tiêu đề cực ngắn (tối đa 5 từ, không dấu ngoặc kép, viết hoa chữ đầu): '{question}'"
        response = ai_engine.client.chat.completions.create(
            model="deepseek-chat",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3, max_tokens=20,
        )
        title = response.choices[0].message.content.strip('"').strip("'").strip()
        
        # Fallback nếu LLM trả về rỗng
        if not title:
            title = question[:30] + "..." if len(question) > 30 else question
            
        print(f"✅ Đã sinh title cho {conv_id}: {title}")
        requests.post(f"{DATA_SERVICE_URL}/chat/title", json={"conversation_id": conv_id, "title": title}, timeout=5)
    except Exception as e:
        print(f"❌ Lỗi sinh title: {e}")

# ================================================================ LOG ROUTE (cho Dashboard)
ROUTE_LOG_FILE = os.path.join(os.path.dirname(__file__), "route_logs.jsonl")
_route_log_lock = threading.Lock()
TZ_OFFSET_H = int(os.getenv("TZ_OFFSET_H", "7"))  # múi giờ hiển thị trên Dashboard
MODE_LABEL = {
    "rag": "RAG",
    "hybrid": "Hybrid (RAG + SQL)",
    "direct": "Trả lời cố định",
    "llm": "LLM trực tiếp",
}

def write_route_log(entry: dict) -> None:
    """Ghi 1 dòng JSON cho mỗi lượt hỏi. Lỗi ghi log không được làm hỏng luồng chat."""
    try:
        entry["ts"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        with _route_log_lock:
            with open(ROUTE_LOG_FILE, "a", encoding="utf-8") as f:
                f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except Exception as e:
        print(f"⚠ Không ghi được route log: {e}")

@app.post("/api/chat")
def chat(req: ChatRequest, background_tasks: BackgroundTasks):
    t_start = time.time()
    trace: dict = {}
    conv_id = req.conversation_id or f"conv_{uuid.uuid4().hex[:8]}"
    history = get_full_history(conv_id, [t.model_dump() for t in req.history])
    logged_in = bool(req.logged_in or req.ma_sv)

    # LƯU TIN USER NGAY (đồng bộ) -> tạo conversation + đúng thứ tự
    try:
        from services.cache import push_history_cache
        requests.post(f"{DATA_SERVICE_URL}/chat", json={
            "conversation_id": conv_id, "user_id": req.user_id, "ma_sv": req.ma_sv,
            "message": req.message, "role": "user"
        }, timeout=5)
        push_history_cache(conv_id, "user", req.message)
    except Exception as e:
        print(f"Lỗi lưu user msg: {e}")

    # title chạy sau, lúc này conversation đã tồn tại
    if len(req.history) == 0:
        background_tasks.add_task(generate_title_bg, conv_id, req.message)

    route_out = call_intent(req.message, logged_in, history)

    def stream_and_save():
        full_response = ""
        first_ms = None
        ok = True
        try:
            for chunk in dispatch(route_out, req, history, trace=trace):
                if first_ms is None:
                    first_ms = round((time.time() - t_start) * 1000)
                full_response += chunk
                yield chunk
        except Exception:
            ok = False
            raise
        finally:
            write_route_log({
                "conv": conv_id,
                "q": (req.message or "")[:80],
                "intent": route_out.get("intent"),
                "route": route_out.get("route"),
                "action": route_out.get("action"),
                "api_group": route_out.get("api_group"),
                "mode": trace.get("mode") or "rag",
                "rag_hit": trace.get("rag_hit"),
                "sql_attempted": trace.get("sql_attempted", False),
                "sql_ok": trace.get("sql_ok"),
                "first_ms": first_ms,
                "total_ms": round((time.time() - t_start) * 1000),
                "ok": ok and bool(full_response),
            })

        if full_response:
            try:
                from services.cache import push_history_cache
                requests.post(f"{DATA_SERVICE_URL}/chat", json={
                    "conversation_id": conv_id, "user_id": req.user_id, "ma_sv": req.ma_sv,
                    "message": full_response, "role": "assistant"
                }, timeout=5)
                push_history_cache(conv_id, "assistant", full_response)
            except Exception as e:
                print(f"Lỗi lưu bot msg: {e}")

    headers = {
        "X-Intent": str(route_out.get("intent") or ""),
        "X-Route":  str(route_out.get("route") or ""),
        "X-Action": str(route_out.get("action") or ""),
        "X-Conversation-Id": conv_id, 
    }
    
    return StreamingResponse(
        stream_and_save(),
        media_type="text/plain; charset=utf-8",
        headers=headers,
    )

@app.post("/api/suggest")
async def suggest(req: SuggestRequest):
    config = ai_engine._CONFIG.get("suggestions", {})
    suggestions = await ai_engine.generate_suggestions(
        message=req.message,
        answer=req.answer,
        logged_in=req.logged_in,
        config=config
    )
    return {"suggestions": suggestions}

# QUẢN LÝ TÀI LIỆU RAG (ADMIN)
def _require_build_db():
    if build_db is None:
        raise HTTPException(status_code=503, detail="Chức năng tài liệu chưa sẵn sàng.")

def _safe_name(name: str) -> str:
    base = os.path.basename((name or "").replace("\\", "/")).strip()
    if not base or base.startswith("."):
        raise HTTPException(status_code=400, detail="Tên file không hợp lệ")
    if not base.lower().endswith(ALLOWED_EXT):
        raise HTTPException(status_code=400, detail="Chỉ hỗ trợ file Markdown (.md)")
    return base

def _fmt_size(n: int) -> str:
    kb = n / 1024
    return f"{kb / 1024:.1f} MB" if kb > 1024 else f"{max(1, round(kb))} KB"

def _meta_path() -> str:
    return os.path.join(build_db.DATA_INPUT, META_FILENAME)

def _load_meta() -> dict:
    try:
        with open(_meta_path(), "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def _save_meta(meta: dict) -> None:
    os.makedirs(build_db.DATA_INPUT, exist_ok=True)
    with open(_meta_path(), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

def _chunk_counts() -> dict:
    res = ai_engine.db.get(include=["metadatas"])
    counts: dict = {}
    for m in (res.get("metadatas") or []):
        src = (m or {}).get("source")
        if src:
            counts[src] = counts.get(src, 0) + 1
    return counts

def _build_item(name: str, chunks: int, meta: dict) -> dict:
    path = os.path.join(build_db.DATA_INPUT, name)
    category = meta.get(name, "Khác")
    if category not in DOC_CATEGORIES:
        category = "Khác"

    if os.path.exists(path):
        st = os.stat(path)
        size = _fmt_size(st.st_size)
        uploaded = datetime.fromtimestamp(st.st_mtime).strftime("%d/%m/%Y")
    else:
        size, uploaded = "—", "—"

    error = None
    if name in _processing:
        status = "processing"
    elif chunks > 0:
        status = "indexed"
    else:
        status = "error"
        error = _errors.get(name) or "Chưa được index"

    item = {
        "id": name,
        "name": name,
        "category": category,
        "uploadedAt": uploaded,
        "status": status,
        "size": size,
        "chunks": chunks,
    }
    if error:
        item["error"] = error
    return item

def _purge_doc(name: str) -> None:
    res = ai_engine.db.get(where={"source": name})
    ids = (res or {}).get("ids") or []
    keys = {m.get("Key") for m in (res.get("metadatas") or []) if m and m.get("Key")}
    if ids:
        ai_engine.db.delete(ids=ids)
    try:
        from services.cache import invalidate_doc_cache, invalidate_query_cache_by_source
        for k in keys:
            invalidate_doc_cache(k)
        invalidate_query_cache_by_source(name)
    except Exception as e:
        print(f"⚠ Không xoá được cache Redis: {e}")

def _ingest(name: str) -> None:
    _processing.add(name)
    _errors.pop(name, None)
    try:
        ok = build_db.process_and_update_file(name, ai_engine.db, None)
        if not ok:
            _errors[name] = "Index thất bại (file rỗng hoặc lỗi xử lý, xem log ai-service)"
    except Exception as e:
        _errors[name] = str(e)
    finally:
        _processing.discard(name)

@app.get("/api/admin/documents")
def list_documents():
    _require_build_db()
    counts = _chunk_counts()
    meta = _load_meta()

    names = set(counts.keys())
    if os.path.isdir(build_db.DATA_INPUT):
        names.update(
            f for f in os.listdir(build_db.DATA_INPUT)
            if f.lower().endswith(ALLOWED_EXT) and not f.startswith(".")
        )

    items = [_build_item(n, counts.get(n, 0), meta) for n in names]
    items.sort(key=lambda d: d["name"].lower())
    return items

@app.post("/api/admin/documents")
def upload_document(file: UploadFile = File(...), category: str = Form("Khác")):
    _require_build_db()
    name = _safe_name(file.filename)
    if category not in DOC_CATEGORIES:
        category = "Khác"

    data = file.file.read()
    if not data:
        raise HTTPException(status_code=400, detail="File rỗng")
    if len(data) > MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"File vượt quá {MAX_UPLOAD_MB} MB")

    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File phải được lưu ở dạng UTF-8")
    if not text.strip():
        raise HTTPException(status_code=400, detail="File không có nội dung")

    if not re.search(r"^# ", text, re.MULTILINE):
        text = f"# KEY: {os.path.splitext(name)[0]}\n\n{text}"

    try:
        os.makedirs(build_db.DATA_INPUT, exist_ok=True)
        path = os.path.join(build_db.DATA_INPUT, name)

        with _ingest_lock:
            old_chunks = _chunk_counts().get(name, 0)
            meta = _load_meta()

            if old_chunks > 0 and os.path.exists(path):
                with open(path, "r", encoding="utf-8", newline="") as f:
                    same = f.read() == text
                if same:
                    if meta.get(name) != category:
                        meta[name] = category
                        _save_meta(meta)
                    return _result(True, "unchanged", "Nội dung tài liệu không thay đổi", name,
                                   chunks=old_chunks, item=_build_item(name, old_chunks, meta))

            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(text)
            meta[name] = category
            _save_meta(meta)
            _ingest(name)
            chunks = _chunk_counts().get(name, 0)

            if name in _errors or chunks == 0:
                return _result(False, "failed", "Không thể xử lý tài liệu", name, http=500,
                               error=_errors.get(name) or "Không tạo được đoạn nào trong ChromaDB")

            return _result(True, "created", "Upload và xử lý tài liệu thành công", name,
                           chunks=chunks, item=_build_item(name, chunks, meta))
    except HTTPException:
        raise
    except Exception as e:
        print(f"⚠ Upload '{name}' lỗi: {e}")
        return _result(False, "failed", "Không thể xử lý tài liệu", name, http=500, error=str(e))

@app.post("/api/admin/documents/{doc_id}/reindex")
def reindex_document(doc_id: str):
    _require_build_db()
    name = _safe_name(doc_id)
    if not os.path.exists(os.path.join(build_db.DATA_INPUT, name)):
        raise HTTPException(status_code=404, detail="Không tìm thấy file gốc để index lại")

    try:
        with _ingest_lock:
            _purge_doc(name)
            _ingest(name)
            chunks = _chunk_counts().get(name, 0)
            meta = _load_meta()

            if name in _errors or chunks == 0:
                return _result(False, "failed", "Không thể index lại tài liệu", name, http=500,
                               error=_errors.get(name) or "Không tạo được đoạn nào trong ChromaDB")

            return _result(True, "reindexed", "Index lại tài liệu thành công", name,
                           chunks=chunks, item=_build_item(name, chunks, meta))
    except HTTPException:
        raise
    except Exception as e:
        print(f"⚠ Reindex '{name}' lỗi: {e}")
        return _result(False, "failed", "Không thể index lại tài liệu", name, http=500, error=str(e))

@app.delete("/api/admin/documents/{doc_id}")
def delete_document(doc_id: str):
    _require_build_db()
    name = _safe_name(doc_id)
    try:
        with _ingest_lock:
            _purge_doc(name)
            path = os.path.join(build_db.DATA_INPUT, name)
            if os.path.exists(path):
                os.remove(path)
            meta = _load_meta()
            if name in meta:
                meta.pop(name)
                _save_meta(meta)
            _errors.pop(name, None)
        return _result(True, "deleted", "Đã xóa tài liệu", name)
    except HTTPException:
        raise
    except Exception as e:
        print(f"⚠ Xóa '{name}' lỗi: {e}")
        return _result(False, "failed", "Không thể xóa tài liệu", name, http=500, error=str(e))

# ================================================================ CẤU HÌNH BOT (ADMIN)
BOT_CONFIG_PATH = os.path.join(os.path.dirname(__file__), "bot_config.yml")
INTENT_CONFIG_DIR = os.getenv(
    "INTENT_CONFIG_DIR", 
    os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "intent-service", "config"))
)
SETTINGS_PATH = os.path.join(INTENT_CONFIG_DIR, "settings.json")
RESPONSES_PATH = os.path.join(INTENT_CONFIG_DIR, "responses.json")

@app.get("/api/admin/bot/config")
def get_bot_config():
    try:
        with open(BOT_CONFIG_PATH, 'r', encoding='utf-8') as f:
            bot_yml = yaml.safe_load(f) or {}
        with open(SETTINGS_PATH, 'r', encoding='utf-8') as f:
            settings_json = json.load(f) or {}
        with open(RESPONSES_PATH, 'r', encoding='utf-8') as f:
            responses_json = json.load(f) or {}

        return {
            "system_prompt": bot_yml.get("system_prompt", ""),
            "semantic_map": bot_yml.get("semantic_map", {}),
            "suggestions": bot_yml.get("suggestions", {}),
            "settings": settings_json,
            "responses": responses_json
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi đọc file cấu hình: {str(e)}")

@app.post("/api/admin/bot/config")
def update_bot_config(payload: dict):
    try:
        bot_yml = {
            "semantic_map": payload.get("semantic_map", {}),
            "suggestions": payload.get("suggestions", {}),
            "system_prompt": payload.get("system_prompt", "")
        }
        with open(BOT_CONFIG_PATH, 'w', encoding='utf-8') as f:
            yaml.safe_dump(bot_yml, f, allow_unicode=True, sort_keys=False)

        with open(SETTINGS_PATH, 'w', encoding='utf-8') as f:
            json.dump(payload.get("settings", {}), f, ensure_ascii=False, indent=2)

        with open(RESPONSES_PATH, 'w', encoding='utf-8') as f:
            json.dump(payload.get("responses", {}), f, ensure_ascii=False, indent=2)

        return {"success": True, "message": "Đã lưu cấu hình thành công"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi ghi file cấu hình: {str(e)}")

# --- API load model Rerank ---
@app.post("/api/admin/load-reranker")
def load_reranker_model():
    global _reranker_model
    with _reranker_lock:
        if _reranker_model is not None:
            return {"success": True, "message": "Model đã được load sẵn trong bộ nhớ"}
        try:
            print(f"⏳ API yêu cầu load Reranker ({RERANKER_MODEL_NAME})...")
            # Ưu tiên load từ local cache
            try:
                _reranker_model = CrossEncoder(RERANKER_MODEL_NAME, max_length=512, local_files_only=True)
            except Exception:
                _reranker_model = CrossEncoder(RERANKER_MODEL_NAME, max_length=512)
            print("✅ Load Reranker thành công qua API!")
            return {"success": True, "message": "Load model Reranker thành công"}
        except Exception as e:
            print(f"❌ Lỗi load Reranker: {e}")
            raise HTTPException(status_code=500, detail=f"Không thể load model: {str(e)}")

# --- API Test RAG (Cập nhật) ---
@app.post("/api/admin/test/rag")
def test_rag(req: RagTestRequest):
    t_start = time.time()
    
    # 1. Xử lý query
    t0 = time.time()
    clean_q = ai_engine.clean_input(req.query)
    search_q = ai_engine.enhance_query(clean_q)
    t_query = (time.time() - t0) * 1000

    # 2. Chroma Search
    t0 = time.time()
    try:
        results = ai_engine.db.similarity_search_with_score(search_q, k=ai_engine.SIMILARITY_TOP_K)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi ChromaDB: {str(e)}")
    t_chroma = (time.time() - t0) * 1000

    pre_rerank = []
    for doc, score in results:
        pre_rerank.append({
            "source": doc.metadata.get("Key", "Không rõ"),
            "content": doc.page_content,
            "score": float(score)
        })

    # 3. Rerank
    t_rerank = 0
    post_rerank = []
    if req.use_rerank and _reranker_model is not None:
        t0 = time.time()
        pairs = [(req.query, doc.page_content) for doc, _ in results]
        rerank_scores = _reranker_model.predict(pairs)
        ranked_results = sorted(zip(results, rerank_scores), key=lambda x: x[1], reverse=True)
        t_rerank = (time.time() - t0) * 1000
        
        for (doc, old_score), new_score in ranked_results:
            post_rerank.append({
                "source": doc.metadata.get("Key", "Không rõ"),
                "content": doc.page_content,
                "chroma_score": float(old_score),
                "rerank_score": float(new_score)
            })
    else:
        # Nếu không bật rerank, post_rerank giữ nguyên thứ tự chroma
        for doc, score in results:
            post_rerank.append({
                "source": doc.metadata.get("Key", "Không rõ"),
                "content": doc.page_content,
                "chroma_score": float(score),
                "rerank_score": float(score)
            })

    # 4. Gom nhóm lấy full document (Top K)
    t0 = time.time()
    matched_keys = list(dict.fromkeys(
        d["source"] for d in post_rerank if d["source"] != "Không rõ"
    ))
    
    final_docs = []
    for key in matched_keys:
        doc = ai_engine._fetch_full_doc(key, use_cache=False)
        if doc:
            final_docs.append(doc)
    final_docs = final_docs[:ai_engine.RERANK_TOP_K]
    t_fetch = (time.time() - t0) * 1000

    # 5. Build Context
    t0 = time.time()
    ctx = ""
    for i, doc in enumerate(final_docs, 1):
        ctx += f"\n[Đoạn {i} | Chủ đề: {doc['key']}]\n{doc['content']}\n"
    t_build = (time.time() - t0) * 1000

    t_total = (time.time() - t_start) * 1000

    return {
        "query": req.query,
        "enhanced_query": search_q,
        "pre_rerank_results": pre_rerank,
        "post_rerank_results": post_rerank[:ai_engine.RERANK_TOP_K], # Chỉ trả về top 5 sau rerank
        "final_context": ctx,
        "timings": {
            "query_processing_ms": round(t_query, 2),
            "chroma_search_ms": round(t_chroma, 2),
            "rerank_ms": round(t_rerank, 2),
            "fetch_docs_ms": round(t_fetch, 2),
            "build_context_ms": round(t_build, 2),
            "total_ms": round(t_total, 2)
        }
    }


# Kiểm thử sql
class RouteTestRequest(BaseModel):
    question: str
    ma_sv: str = ""

@app.post("/api/admin/test/sql")
def test_route_api(req: RouteTestRequest):
    import time
    start_time = time.time()
    
    # Lấy mã SV (nếu có thì coi như đã login)
    history = []
    logged_in = bool(req.ma_sv)
    
    # 1. GỌI HÀM LÕI CỦA INTENT-SERVICE (Giống hệt Chatbot thật)
    route_out = call_intent(req.question, logged_in, history)
    
    action = route_out.get("action")
    api_group = route_out.get("api_group")
    
    use_cache = ENABLE_CACHE_HYBRID if (api_group and req.ma_sv) else True
    
    # 2. GỌI HÀM LÕI LẤY DATA TỪ NODE.JS (Giống hệt hàm dispatch)
    snapshot_data = fetch_snapshot(req.ma_sv) if req.ma_sv else None
    
    sql_data = None
    api_url = "Không gọi API (Bot trả lời bằng RAG hoặc từ chối)"
    
    if action in ("sql", "hybrid") and api_group and req.ma_sv:
        # Gọi API nhóm (Điểm, Lịch thi...)
        api_url = f"{DATA_SERVICE_URL}/student/{req.ma_sv}/{api_group}"
        sql_data = fetch_student_group_data(req.ma_sv, api_group, use_cache=use_cache)
    elif snapshot_data:
        # Gọi API Rich Snapshot (Tổng hợp)
        api_url = f"{DATA_SERVICE_URL}/student/{req.ma_sv}/rich-snapshot"

    # 3. GỌI HÀM LÕI RAG CỦA AI_ENGINE (Lấy context thật)
    # Bỏ comment dòng dưới nếu bạn muốn trang Test SQL cũng lấy luôn cả Context RAG
    # rag_context = ai_engine.get_rag_context(req.question, use_cache=use_cache)
        
    exec_time = (time.time() - start_time) * 1000
    
    return {
        "question": req.question,
        "route_info": route_out, # Trả về toàn bộ kết quả phân tích của Intent Service
        "api_url": api_url,
        "data": sql_data or snapshot_data,
        "execution_time_ms": round(exec_time, 2)
    }

    
# Đánh giá bot
# ================================================================ ĐÁNH GIÁ CHATBOT
EVAL_FILE = os.path.join(os.path.dirname(__file__), "evaluations.json")

class EvalGenerateRequest(BaseModel):
    question: str

class EvalSaveRequest(BaseModel):
    question: str
    answer: str
    context: str
    score: int
    feedback: str = ""

@app.post("/api/admin/evaluate/generate")
def evaluate_generate(req: EvalGenerateRequest):
    """Sinh câu trả lời của Bot kèm Context để Admin đánh giá"""
    # 1. Lấy RAG Context
    rag_context = ai_engine.get_rag_context(req.question, use_cache=False)
    
    # 2. Gọi LLM sinh câu trả lời (gom các chunk stream lại thành 1 chuỗi)
    # Lưu ý: Giả sử hàm ask_bot_hybrid_stream của bạn nhận các tham số này
    answer_chunks = []
    for chunk in ai_engine.ask_bot_hybrid_stream(
        user_question=req.question,
        sql_data=None,
        snapshot_data=None,
        rag_context=rag_context,
        chat_history=""
    ):
        answer_chunks.append(chunk)
    
    answer = "".join(answer_chunks)
    
    return {
        "answer": answer,
        "context": rag_context
    }

@app.get("/api/admin/evaluate/list")
def evaluate_list():
    """Lấy lịch sử đánh giá"""
    if not os.path.exists(EVAL_FILE):
        return []
    try:
        with open(EVAL_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []

@app.post("/api/admin/evaluate/save")
def evaluate_save(req: EvalSaveRequest):
    """Lưu kết quả đánh giá"""
    history = evaluate_list()
    new_eval = {
        "id": str(int(time.time() * 1000)),
        "timestamp": datetime.now().strftime("%d/%m/%Y %H:%M:%S"),
        "question": req.question,
        "answer": req.answer,
        "context": req.context,
        "score": req.score,
        "feedback": req.feedback
    }
    history.insert(0, new_eval) # Đưa lên đầu
    
    # Giới hạn lưu 500 bản ghi gần nhất để file không quá nặng
    history = history[:500] 
    
    with open(EVAL_FILE, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)
        
    return {"success": True, "message": "Đã lưu đánh giá"}

# ================================================================ THỐNG KÊ DASHBOARD (ADMIN)
@app.get("/api/admin/stats")
def admin_stats(days: int = 30):
    """Thống kê THẬT từ route_logs.jsonl + evaluations.json (không có số giả lập)."""
    days = max(1, min(days, 90))
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    off = timedelta(hours=TZ_OFFSET_H)

    rows = []
    if os.path.exists(ROUTE_LOG_FILE):
        with open(ROUTE_LOG_FILE, "r", encoding="utf-8") as f:
            for line in f:
                try:
                    r = json.loads(line)
                    t = datetime.strptime(r["ts"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
                except Exception:
                    continue
                if t >= cutoff:
                    r["_local"] = t + off
                    rows.append(r)

    total = len(rows)

    # Phân loại theo route thực tế
    mode_cnt = Counter(r.get("mode") or "rag" for r in rows)
    routes = [{"name": MODE_LABEL.get(m, m), "value": n} for m, n in mode_cnt.most_common()]

    # Chủ đề theo intent (tỷ lệ %)
    intent_cnt = Counter(r["intent"] for r in rows if r.get("intent"))
    n_intent = sum(intent_cnt.values())
    topics = [
        {"name": k, "value": round(v * 100 / n_intent)}
        for k, v in intent_cnt.most_common(6)
    ] if n_intent else []

    # Thời gian phản hồi (đến chữ đầu tiên) theo ngày
    by_day: dict = {}
    for r in rows:
        ms = r.get("first_ms")
        if ms is None:
            continue
        key = r["_local"].strftime("%d/%m")
        by_day.setdefault(key, []).append(ms)
    daily = [
        {"date": k, "avgMs": round(sum(v) / len(v)), "count": len(v)}
        for k, v in by_day.items()
    ]

    # Chất lượng xử lý (đo được từ log, KHÔNG phải độ chính xác câu trả lời)
    def rate(num: int, den: int):
        return round(num * 100 / den, 1) if den else None

    rag_rows = [r for r in rows if r.get("mode") in ("rag", "hybrid")]
    sql_rows = [r for r in rows if r.get("sql_attempted")]

    evals = evaluate_list()
    scores = [e["score"] for e in evals if isinstance(e.get("score"), (int, float))]

    quality = {
        "ragHitRate": rate(sum(1 for r in rag_rows if r.get("rag_hit")), len(rag_rows)),
        "sqlOkRate": rate(sum(1 for r in sql_rows if r.get("sql_ok")), len(sql_rows)),
        "successRate": rate(sum(1 for r in rows if r.get("ok")), total),
        "evalAvg": round(sum(scores) / len(scores), 2) if scores else None,
        "evalCount": len(scores),
    }

    recent = [
        {
            "time": r["_local"].strftime("%H:%M"),
            "date": r["_local"].strftime("%d/%m"),
            "q": r.get("q") or "",
            "route": MODE_LABEL.get(r.get("mode") or "rag", "RAG"),
            "ms": r.get("first_ms") or r.get("total_ms") or 0,
            "ok": bool(r.get("ok")),
        }
        for r in reversed(rows[-8:])
    ]

    return {
        "total": total,
        "routes": routes,
        "topics": topics,
        "daily": daily,
        "quality": quality,
        "recent": recent,
    }