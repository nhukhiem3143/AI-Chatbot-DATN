# -*- coding: utf-8 -*-
"""
Bộ nhận diện intent + định tuyến (route) cho backend chatbot.

    from intent_classifier import IntentClassifier
    clf = IntentClassifier()
    out = clf.route("cho mk xem tkb tuan nay", logged_in=True, history=[...])
    # out["action"] in: sql | rag | llm_rag | ask_login | reply | refuse | llm_fallback | clarify

Triết lý định tuyến:
  1. Header mục / câu rỗng / gõ bậy                       -> clarify (không tốn LLM)
  2. Model predict 21 intent -> cộng xác suất theo superclass (route)
     (personal / rag / llm_rag / smalltalk / refuse / clarify)
  3. So ngưỡng + margin RIÊNG cho từng superclass (config/settings.json)
  4. Superclass vượt ngưỡng                                -> dispatch route tương ứng
  5. Không chắc (conf thấp / margin thấp / câu mơ hồ)      -> llm_fallback
     Đây là CHỐT CHẶN CUỐI: bot luôn trả lời được, không bị "câm".
     Backend gửi LLM: câu hỏi + lịch sử + các intent ứng viên (out["llm_context"]).

KHÔNG có hard-coded rule kiểu "kiểm tra đại từ nhân xưng" — để model quyết.
Nếu model nhầm SQL <-> RAG thì fix bằng DATA (thêm câu vào dataset/train/*.csv),
không phải bằng regex.
"""
import csv
import json
import random
import re
import sys
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np

from preprocess import count_words, preprocess

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent
MODEL_PATH = ROOT / "models" / "intent_classifier.pkl"
LOG_PATH = ROOT / "logs" / "unclear_queries.csv"

ACTION_BY_ROUTE = {"personal": "sql", "llm_rag": "llm_rag", "rag": "rag",
                   "smalltalk": "reply", "refuse": "refuse", "clarify": "llm_fallback"}

# một âm tiết tiếng Việt (đã bỏ dấu): [phụ âm đầu] + nguyên âm + [phụ âm cuối]
_SYLLABLE = re.compile(r"^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdghklmnpqrstvx])?[aeiouy]+(ng|nh|ch|c|m|n|p|t)?$")
_REPEAT = re.compile(r"(.)\1{4,}")      # ký tự lặp >= 5 lần: "aaaaaa", "hhhhhh"

# header mục trong tài liệu quy chế (vd: "### **MỤC VIII: ĐỊA ĐIỂM THI", "MỤC I: ...")
_HEADER_RE = re.compile(r"^\s*(?:#{1,6}\s*)?\*{0,2}\s*MỤC\s+[IVX]+", re.IGNORECASE)


def _load_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def is_gibberish(clean: str) -> bool:
    """Câu gõ bậy: rỗng, ký tự lặp, hoặc không có từ nào giống một âm tiết tiếng Việt.
    Chỉ gọi khi model đã không chắc (để các từ tiếng Anh như 'hello', 'bye' không bị coi là bậy)."""
    if not clean or not re.search(r"[a-z]", clean):
        return True
    if _REPEAT.search(clean):
        return True
    toks = clean.split()
    return not any(_SYLLABLE.match(t) for t in toks)


class IntentClassifier:
    def __init__(self, log_unclear: bool = True):
        if not MODEL_PATH.exists():
            raise FileNotFoundError("Chưa có model. Chạy: python train.py")
        self.model = joblib.load(MODEL_PATH)
        self.classes = list(self.model.classes_)
        self.settings = _load_json(ROOT / "config" / "settings.json")
        self.intents = _load_json(ROOT / "config" / "intents.json")["intents"]
        self.responses = _load_json(ROOT / "config" / "responses.json")
        self.log_unclear = log_unclear

    # ---------------------------------------------------------------- dự đoán
    def predict(self, text: str, k: int = 3) -> dict:
        clean = preprocess(text)
        if not clean:
            return {"clean": "", "top": [], "intent": None, "confidence": 0.0,
                    "margin": 0.0, "super_proba": {}, "all_proba": {}}
        proba = self.model.predict_proba([clean])[0]
        order = np.argsort(-proba)[:k]
        top = [(self.classes[i], float(proba[i])) for i in order]
        p2 = top[1][1] if len(top) > 1 else 0.0

        # Cộng xác suất theo route (superclass)
        super_proba: dict = {}
        all_proba: dict = {}
        for intent, p in zip(self.classes, proba):
            route = self.intents[intent]["route"]
            super_proba[route] = super_proba.get(route, 0.0) + float(p)
            all_proba[intent] = float(p)

        return {"clean": clean, "top": top, "intent": top[0][0],
                "confidence": top[0][1], "margin": top[0][1] - p2,
                "super_proba": super_proba, "all_proba": all_proba}

    # ---------------------------------------------------------------- tiện ích
    def _reply(self, key: str) -> str:
        key = key or "clarify"
        return random.choice(self.responses[key])

    def _response_key(self, intent: str):
        if not intent:
            return None
        m = re.search(r"responses\.json:\s*(\w+)", self.intents[intent].get("source", ""))
        return m.group(1) if m else None

    def _is_header(self, text: str) -> bool:
        return bool(_HEADER_RE.match(text.strip()))

    def _best_intent_in_super(self, super_route: str, all_proba: dict) -> str | None:
        best_intent, best_p = None, -1.0
        for intent, p in all_proba.items():
            if self.intents[intent]["route"] == super_route and p > best_p:
                best_intent, best_p = intent, p
        return best_intent

    # đinh tuyến rule-based (ưu tiên chạy trước model để bắt các case Hybrid)
    def _rule_based_route(self, text: str, logged_in: bool) -> str | None:
        """Lớp 2: Rule-based routing (ưu tiên chạy trước model để bắt các case Hybrid)"""
        q = text.lower()
        personal_signals = [
            "của em", "của tôi", "của mình", "em có", "tôi có", "em còn", "mình còn",
            "gpa của", "điểm của", "tín chỉ của", "môn nợ của", "em thuộc diện", 
            "em có đủ", "em cần", "em muốn", "tôi muốn",
            "đang nợ", "nợ môn", "môn nợ", "nợ những môn", "môn nào nợ"  # <-- THÊM DÒNG NÀY
        ]
        regulation_signals = [
            "quy chế", "cảnh báo học vụ", "điều kiện tốt nghiệp", "xét tốt nghiệp",
            "học lại", "cải thiện", "điều ", "quy định", "bao nhiêu tín", "còn bao lâu"
        ]
        
        has_personal = any(s in q for s in personal_signals)
        has_regulation = any(s in q for s in regulation_signals)

        if has_personal and has_regulation:
            return "hybrid"
        if has_personal:
            return "personal"
        if has_regulation:
            return "rag"
        
        # Fallback: Nếu không chắc và đã login -> hybrid (để bot luôn có data)
        # if logged_in:
        #     return "hybrid"
        # return "rag"

        return None

    def route(self, text: str, logged_in: bool = False, history: list | None = None) -> dict:
        p = self.predict(text)
        out = {"text": text, "clean": p["clean"], "intent": p["intent"],
               "confidence": round(p["confidence"], 4), "margin": round(p["margin"], 4),
               "top": [(i, round(s, 4)) for i, s in p["top"]],
               "super_proba": {k: round(v, 4) for k, v in p.get("super_proba", {}).items()},
               "route": None, "action": None, "reply": None, "reason": None, "llm_context": None}

        if self._is_header(text):
            return self._gibberish(out, "header mục")
        if p["intent"] is None or count_words(text) < self.settings.get("min_words", 1):
            return self._gibberish(out, "câu rỗng")

        # --- LỚP 2: CHẠY RULE-BASED TRƯỚC ---
        rule_route = self._rule_based_route(text, logged_in)
        if rule_route:
            out["route"] = rule_route
            out["reason"] = "rule-based routing"
            
            # Ánh xạ route sang action
            if rule_route == "hybrid":
                out["action"] = "hybrid"
            elif rule_route == "personal":
                out["action"] = "sql"
            else: # rag
                out["action"] = "rag"
            
            # Nếu là personal/hybrid mà chưa login -> yêu cầu login
            if rule_route in ("personal", "hybrid") and not logged_in:
                out["action"] = "ask_login"
                out["reply"] = self._reply("need_login")
                return out
            
            # --- SỬA ĐOẠN NÀY: GHI ĐÈ API_GROUP THEO TỪ KHÓA ---
            if rule_route in ("personal", "hybrid"):
                q = text.lower()
                if any(s in q for s in ["môn đang học", "môn đăng ký", "thời khóa biểu", "môn học kỳ này", "đang học môn gì"]):
                    out["api_group"] = "progress-group"
                elif any(s in q for s in ["học phí", "công nợ", "đóng tiền", "nợ tiền"]):
                    out["api_group"] = "financial-group"
                elif any(s in q for s in ["lịch thi", "ngày thi", "phòng thi", "thi môn gì"]):
                    out["api_group"] = "schedule-group"
                elif any(s in q for s in ["điểm", "gpa", "học lực", "cảnh báo"]):
                    out["api_group"] = "academic-group"
                else:
                    # Nếu không rõ -> Lấy theo intent của model
                    intent_config = self.intents.get(p["intent"], {})
                    out["api_group"] = intent_config.get("api_group", "academic-group")
            
            return out
        # -------------------------------------

        sp = p["super_proba"]
        if not sp:
            return self._fallback(out, "không có super_proba", logged_in, history)

        ranked = sorted(sp.items(), key=lambda x: -x[1])
        top_super, top_super_p = ranked[0]
        second_super_p = ranked[1][1] if len(ranked) > 1 else 0.0

        thresholds = self.settings.get("superclass_thresholds", {})
        thr = thresholds.get(top_super, self.settings.get("confidence_threshold", 0.4))
        mar = self.settings.get("margin_threshold", 0.0)

        uncertain_reason = None
        if top_super_p < thr:
            uncertain_reason = f"superclass {top_super} conf {top_super_p:.2f} < {thr}"
        elif top_super_p - second_super_p < mar:
            uncertain_reason = f"margin superclass {top_super_p - second_super_p:.2f} < {mar}"

        if uncertain_reason:
            if is_gibberish(p["clean"]):
                return self._gibberish(out, "câu vô nghĩa / gõ bậy")
            return self._fallback(out, uncertain_reason, logged_in, history)

        if top_super == "clarify":
            return self._fallback(out, "câu mơ hồ (cần ngữ cảnh)", logged_in, history)

        out["route"], out["action"] = top_super, ACTION_BY_ROUTE[top_super]

        intent_config = self.intents.get(p["intent"], {})
        out["api_group"] = intent_config.get("api_group")

        if top_super in ("personal", "llm_rag") and not logged_in:
            out["action"] = "ask_login"
            out["reply"] = self._reply("need_login")
            return out

        if top_super in ("smalltalk", "refuse"):
            best = self._best_intent_in_super(top_super, p["all_proba"]) or p["intent"]
            out["reply"] = self._reply(self._response_key(best))
        return out

    # ---------------------------------------------------------------- nhánh phụ
    def _gibberish(self, out: dict, reason: str) -> dict:
        out["route"], out["action"], out["reason"] = "clarify", "clarify", reason
        out["reply"] = self._reply("clarify")
        return out

    def _fallback(self, out: dict, reason: str, logged_in: bool, history) -> dict:
        out["route"], out["action"], out["reason"] = "llm_fallback", "llm_fallback", reason
        n = self.settings.get("history_turns", 6)
        out["llm_context"] = {
            "question": out["text"],
            "history": (history or [])[-2 * n:],
            "candidates": [{"intent": i, "score": s, "route": self.intents[i]["route"],
                            "what": self.intents[i]["description"]} for i, s in out["top"]],
            "logged_in": logged_in,
        }
        if self.log_unclear:
            self._log(out)
        return out

    def build_llm_messages(self, out: dict) -> list:
        """Ghép prompt gửi LLM cho action == 'llm_fallback' (định dạng messages kiểu chat)."""
        ctx = out["llm_context"]
        cands = "\n".join(f"- {c['intent']} ({c['score']:.2f}): {c['what']}" for c in ctx["candidates"])
        system = (
            "Bạn là trợ lý tư vấn học tập của trường đại học. Bạn hỗ trợ: tra cứu thông tin CỦA CHÍNH "
            "sinh viên (điểm, GPA, lịch học/thi, học phí, tín chỉ, cảnh báo học vụ), tư vấn học tập, và "
            "giải đáp quy chế/tuyển sinh.\n"
            "Bộ phân loại không chắc ý người dùng. Các ý định ứng viên:\n" + cands + "\n"
            "Hãy dựa vào lịch sử hội thoại để hiểu câu hỏi (ví dụ 'còn môn kia thì sao').\n"
            "- Nếu hiểu được: trả lời, hoặc yêu cầu hệ thống gọi đúng chức năng tương ứng.\n"
            "- Nếu vẫn thiếu thông tin: hỏi lại một câu ngắn, cụ thể.\n"
            "- Nếu ngoài phạm vi (chuyện không liên quan học tập/trường): từ chối lịch sự.\n"
            "- Tuyệt đối không cung cấp dữ liệu cá nhân của người khác.\n"
            + ("Người dùng ĐÃ đăng nhập." if ctx["logged_in"]
               else "Người dùng CHƯA đăng nhập: nếu cần dữ liệu cá nhân, hãy yêu cầu đăng nhập."))
        return [{"role": "system", "content": system}, *ctx["history"],
                {"role": "user", "content": ctx["question"]}]

    def _log(self, out: dict):
        LOG_PATH.parent.mkdir(exist_ok=True)
        new = not LOG_PATH.exists()
        top = out["top"] + [(None, None)] * 2
        with open(LOG_PATH, "a", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f)
            if new:
                w.writerow(["time", "text", "top1", "p1", "top2", "p2", "reason", "label_to_fill"])
            w.writerow([datetime.now().isoformat(timespec="seconds"), out["text"],
                        top[0][0], top[0][1], top[1][0], top[1][1], out["reason"], ""])


if __name__ == "__main__":
    clf = IntentClassifier(log_unclear=False)
    texts = sys.argv[1:] or ["cho mình xem điểm kỳ này"]
    for t in texts:
        r = clf.route(t, logged_in=True)
        print(f"{t!r} -> {r['intent']} ({r['confidence']:.2f}) | route={r['route']} | action={r['action']}")
        if r["super_proba"]:
            print("   super:", r["super_proba"])
        if r["reason"]:
            print("   reason:", r["reason"])
        if r["reply"]:
            print("   reply:", r["reply"])