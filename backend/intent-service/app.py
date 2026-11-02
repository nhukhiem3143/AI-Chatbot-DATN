"""
API của intent-service: bọc IntentClassifier (không sửa logic phân loại).

  POST /route   {text, logged_in, history}  ->  kết quả route() của IntentClassifier
                                                (+ llm_messages khi action == "llm_fallback")
  GET  /health
"""
import os
from typing import List

from fastapi import FastAPI
from pydantic import BaseModel

from intent_classifier import IntentClassifier

app = FastAPI(title="intent-service")

# Nạp model 1 lần khi khởi động. Chưa train thì dừng với thông báo "Chưa có model. Chạy: python train.py"
clf = IntentClassifier(log_unclear=os.getenv("LOG_UNCLEAR", "true").lower() == "true")


class Turn(BaseModel):
    role: str          # "user" | "assistant"
    content: str


class RouteRequest(BaseModel):
    text: str
    logged_in: bool = False
    history: List[Turn] = []


@app.get("/health")
def health():
    return {"status": "ok", "intents": len(clf.classes)}


@app.post("/route")
def route(req: RouteRequest):
    out = clf.route(
        req.text,
        logged_in=req.logged_in,
        history=[t.model_dump() for t in req.history],
    )
    if out.get("action") == "llm_fallback":
        out["llm_messages"] = clf.build_llm_messages(out)
    return out