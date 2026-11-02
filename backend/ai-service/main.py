"""
API của ai-service.

Luồng:
  data-service  ->  POST /api/chat  ->  intent-service (/route)  ->  nhánh xử lý:
      rag / llm_rag  -> ai_engine.ask_bot_stream_direct (RAG + LLM, không rerank)
      llm_fallback   -> gọi thẳng LLM với prompt do intent-service dựng sẵn
      reply / refuse / ask_login / clarify -> trả câu trả lời cố định từ intent-service
      sql            -> (chưa làm) trả câu thông báo tạm; sau này gọi student_api

Model embedding (bge-m3) được load LƯỜI: chỉ load khi upload/reindex file đầu tiên
hoặc khi có câu hỏi chat đầu tiên cần tìm kiếm. Khởi động, xem danh sách, xóa tài liệu
đều không load model. Reranker bị tắt hẳn.

Quản lý tài liệu RAG (trang Admin) - chỉ nhận file Markdown (.md):
  GET    /api/admin/documents                 -> danh sách tài liệu thật (theo ChromaDB + thư mục input)
  POST   /api/admin/documents                 -> upload + index
  POST   /api/admin/documents/{id}/reindex    -> index lại
  DELETE /api/admin/documents/{id}            -> xóa file + xóa các đoạn trong ChromaDB

Các API upload / reindex / delete trả JSON thống nhất:
  {"success": bool, "status": "created|reindexed|unchanged|deleted|failed",
   "message": str, "filename"?: str, "chunks"?: int, "error"?: str, "item"?: DocItem}
Mọi lỗi (kể cả HTTPException, lỗi validate, lỗi không lường trước) cũng trả cùng dạng này
với success=false, status="failed".
"""
import json
import os
import re
import threading
from datetime import datetime
from typing import Generator, List, Optional
import yaml  
import requests
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

import ai_engine  # kết nối ChromaDB; model embedding load lười khi cần

# build_db (giữ nguyên, mount từ rag-service - xem docker-compose) chứa hàm nạp tài liệu vào ChromaDB
try:
    import build_db
except Exception as _e:
    build_db = None
    print(f"⚠ Không import được build_db -> chức năng upload tài liệu bị tắt: {_e}")

INTENT_SERVICE_URL = os.getenv("INTENT_SERVICE_URL", "http://localhost:8001")
INTENT_TIMEOUT     = float(os.getenv("INTENT_TIMEOUT", "10"))
HISTORY_TURNS      = int(os.getenv("HISTORY_TURNS", "6"))

# Chưa nối SQL: giữ false. Khi nào làm xong nhánh sql thì bật true để llm_rag dùng student_api.
ENABLE_STUDENT_API = os.getenv("ENABLE_STUDENT_API", "false").lower() == "true"
PERSONAL_PLACEHOLDER = os.getenv(
    "PERSONAL_PLACEHOLDER",
    "Tính năng tra cứu thông tin cá nhân (điểm, lịch học, học phí...) đang được cập nhật. "
    "Bạn vui lòng thử lại sau hoặc hỏi mình về quy chế, tuyển sinh nhé.",
)

# Upload tài liệu
MAX_UPLOAD_MB   = int(os.getenv("MAX_UPLOAD_MB", "25"))
DOC_CATEGORIES  = ("Học vụ", "Tuyển sinh", "Tài chính", "Khác")
ALLOWED_EXT     = (".md",)                 # chỉ nhận Markdown
META_FILENAME   = ".doc_meta.json"         # lưu phân loại từng file (build_db không lưu category)
_ingest_lock    = threading.Lock()         # chỉ 1 tiến trình nạp/xóa Chroma tại một thời điểm
_processing: set = set()                   # tên file đang được index
_errors: dict    = {}                      # tên file -> lý do lỗi gần nhất

app = FastAPI(title="ai-service")

# CORS: chỉ cần khi FE (Vite 5173) gọi thẳng ai-service lúc dev.
# Khi đã đi qua data-service thì có thể bỏ, hoặc để CORS_ORIGINS rỗng.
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
    role: str          # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    message: str
    ma_sv: Optional[str] = None
    logged_in: bool = False
    history: List[Turn] = []

class SuggestRequest(BaseModel):
    message: str
    answer: str
    history: List[Turn] = []
    logged_in: bool = False


# ---------------------------------------------------------------- kết quả / lỗi thống nhất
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
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "status": "failed", "message": msg, "detail": msg},
    )


@app.exception_handler(RequestValidationError)
async def _validation_exc_handler(request, exc: RequestValidationError):
    msg = "Dữ liệu gửi lên không hợp lệ (thiếu file hoặc sai định dạng)"
    return JSONResponse(
        status_code=422,
        content={"success": False, "status": "failed", "message": msg, "detail": msg},
    )


# ---------------------------------------------------------------- helpers
def call_intent(text: str, logged_in: bool, history: List[dict]) -> dict:
    """Gọi intent-service. Lỗi mạng -> coi như 'rag' để bot vẫn trả lời được."""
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


def history_to_text(history: List[dict]) -> str:
    """ai_engine nhận chat_history dạng chuỗi."""
    lines = []
    for t in history[-2 * HISTORY_TURNS:]:
        who = "Sinh viên" if t.get("role") == "user" else "Trợ lý"
        lines.append(f"{who}: {t.get('content', '')}")
    return "\n".join(lines)


def stream_llm_messages(messages: list) -> Generator[str, None, None]:
    """Nhánh llm_fallback: gửi thẳng messages do intent-service dựng sẵn."""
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


def dispatch(route_out: dict, req: ChatRequest, history: List[dict]) -> Generator[str, None, None]:
    action = route_out.get("action")

    # Trả lời cố định do intent-service quyết định
    if action in ("reply", "refuse", "ask_login", "clarify"):
        yield route_out.get("reply") or "Bạn có thể nói rõ hơn được không?"
        return

    # Tra cứu cá nhân bằng SQL: chưa làm
    if action == "sql":
        yield PERSONAL_PLACEHOLDER
        return

    # Không chắc ý -> LLM trả lời / hỏi lại bằng lịch sử hội thoại
    if action == "llm_fallback":
        messages = route_out.get("llm_messages")
        if messages:
            yield from stream_llm_messages(messages)
            return
        # thiếu messages thì rơi xuống RAG bên dưới

    # rag, llm_rag (và mọi trường hợp còn lại): RAG + LLM như cũ
    ma_sv = req.ma_sv if (ENABLE_STUDENT_API and action == "llm_rag") else None
    yield from ai_engine.ask_bot_stream_direct(
        req.message,
        ma_sv=ma_sv,
        chat_history=history_to_text(history),
    )


# ---------------------------------------------------------------- endpoints
@app.get("/health")
def health():
    return {"status": "ok", "intent_service": INTENT_SERVICE_URL}


@app.post("/api/chat")
def chat(req: ChatRequest):
    history = [t.model_dump() for t in req.history]
    logged_in = bool(req.logged_in or req.ma_sv)

    route_out = call_intent(req.message, logged_in, history)
    print(f"🧭 [INTENT] {route_out.get('intent')} | route={route_out.get('route')} | "
          f"action={route_out.get('action')} | conf={route_out.get('confidence')}")

    headers = {
        "X-Intent": str(route_out.get("intent") or ""),
        "X-Route":  str(route_out.get("route") or ""),
        "X-Action": str(route_out.get("action") or ""),
    }
    return StreamingResponse(
        dispatch(route_out, req, history),
        media_type="text/plain; charset=utf-8",
        headers=headers,
    )


@app.post("/api/suggest")
async def suggest(req: SuggestRequest):
    # Đọc config suggestions
    config = ai_engine._CONFIG.get("suggestions", {})

    # Gọi hàm sinh gợi ý từ ai_engine
    suggestions = await ai_engine.generate_suggestions(
        message=req.message,
        answer=req.answer,
        logged_in=req.logged_in,
        config=config
    )

    return {"suggestions": suggestions}


# ================================================================ QUẢN LÝ TÀI LIỆU RAG (ADMIN)
def _require_build_db():
    if build_db is None:
        raise HTTPException(status_code=503, detail="Chức năng tài liệu chưa sẵn sàng (không import được build_db).")


def _safe_name(name: str) -> str:
    """Chỉ lấy tên file, chặn path traversal, chỉ cho phép .md."""
    base = os.path.basename((name or "").replace("\\", "/")).strip()
    if not base or base.startswith("."):
        raise HTTPException(status_code=400, detail="Tên file không hợp lệ")
    if not base.lower().endswith(ALLOWED_EXT):
        raise HTTPException(status_code=400, detail="Chỉ hỗ trợ file Markdown (.md)")
    return base


def _fmt_size(n: int) -> str:
    kb = n / 1024
    return f"{kb / 1024:.1f} MB" if kb > 1024 else f"{max(1, round(kb))} KB"


# --- phân loại lưu ở file JSON cạnh thư mục input (không đụng build_db) ---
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
    """Số đoạn trong ChromaDB theo tên file nguồn (không cần load model)."""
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
    """Xóa toàn bộ đoạn của file khỏi ChromaDB + cache Redis (không cần load model)."""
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
    """Gọi build_db để nạp 1 file vào ChromaDB (có ghi lại trạng thái / lỗi)."""
    _processing.add(name)
    _errors.pop(name, None)
    try:
        # Tham số thứ 3 của process_and_update_file không được dùng bên trong build_db.
        # ai_engine.db dùng embedding lười nên bge-m3 chỉ load ở lần add_documents đầu tiên.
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

    # File chưa có tiêu đề "# " thì gắn KEY theo tên file để RAG gom đoạn theo tài liệu
    if not re.search(r"^# ", text, re.MULTILINE):
        text = f"# KEY: {os.path.splitext(name)[0]}\n\n{text}"

    try:
        os.makedirs(build_db.DATA_INPUT, exist_ok=True)
        path = os.path.join(build_db.DATA_INPUT, name)

        with _ingest_lock:
            old_chunks = _chunk_counts().get(name, 0)
            meta = _load_meta()

            # Không đổi: file đã có, đã index (chunks > 0) và nội dung giống hệt.
            # newline="" để không làm đổi \r\n khi so sánh.
            if old_chunks > 0 and os.path.exists(path):
                with open(path, "r", encoding="utf-8", newline="") as f:
                    same = f.read() == text
                if same:
                    if meta.get(name) != category:   # chỉ đổi phân loại, không cần index lại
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
            _purge_doc(name)      # xóa đoạn cũ để build_db không bỏ qua vì hash không đổi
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
# Đường dẫn tới các file config
# 1. File bot_config.yml nằm cùng thư mục với main.py (/app/bot_config.yml trong Docker)
BOT_CONFIG_PATH = os.path.join(os.path.dirname(__file__), "bot_config.yml")

# 2. File settings.json và responses.json nằm trong thư mục intent-config
# Ưu tiên lấy từ biến môi trường INTENT_CONFIG_DIR (khi chạy Docker), 
# nếu không có thì dùng đường dẫn tương đối (khi chạy local)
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
        # 1. Ghi bot_config.yml
        bot_yml = {
            "semantic_map": payload.get("semantic_map", {}),
            "suggestions": payload.get("suggestions", {}),
            "system_prompt": payload.get("system_prompt", "")
        }
        with open(BOT_CONFIG_PATH, 'w', encoding='utf-8') as f:
            yaml.safe_dump(bot_yml, f, allow_unicode=True, sort_keys=False)

        # 2. Ghi settings.json
        with open(SETTINGS_PATH, 'w', encoding='utf-8') as f:
            json.dump(payload.get("settings", {}), f, ensure_ascii=False, indent=2)

        # 3. Ghi responses.json
        with open(RESPONSES_PATH, 'w', encoding='utf-8') as f:
            json.dump(payload.get("responses", {}), f, ensure_ascii=False, indent=2)

        return {"success": True, "message": "Đã lưu cấu hình thành công"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi ghi file cấu hình: {str(e)}")