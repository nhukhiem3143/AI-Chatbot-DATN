"""
API của ai-service.

Luồng:
  data-service  ->  POST /api/chat  ->  intent-service (/route)  ->  nhánh xử lý:
      rag / llm_rag  -> ai_engine.ask_bot_stream_direct (RAG + rerank + LLM)
      llm_fallback   -> gọi thẳng LLM với prompt do intent-service dựng sẵn
      reply / refuse / ask_login / clarify -> trả câu trả lời cố định từ intent-service
      sql            -> (chưa làm) trả câu thông báo tạm; sau này gọi student_api
"""
import os
from typing import Generator, List, Optional

import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

import ai_engine  # nạp model embedding / reranker / ChromaDB khi import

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