#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Test chatbot bằng dòng lệnh trước khi nối frontend. Chỉ dùng thư viện chuẩn (không cần pip install).

  Chat tương tác (nhớ lịch sử hội thoại):
      python backend/ai-service/test_cli.py
  Hỏi 1 câu:
      python backend/ai-service/test_cli.py -m "điều kiện tốt nghiệp là gì"
  Giả lập đã đăng nhập (để thử nhánh cá nhân / tư vấn):
      python backend/ai-service/test_cli.py --login -m "xem điểm kỳ này"
  Chỉ xem intent-service phân loại thế nào (nhanh, không tốn LLM):
      python backend/ai-service/test_cli.py --intent-only -m "cho mk xem tkb tuan nay"
  Chạy hàng loạt từ file (mỗi dòng 1 câu hỏi, dòng bắt đầu bằng # bị bỏ qua):
      python backend/ai-service/test_cli.py --intent-only -f cau_hoi.txt

Trong chế độ tương tác: /clear xoá lịch sử, /login bật/tắt đăng nhập, /quit thoát.
Biến môi trường: AI_URL (mặc định http://localhost:8000), INTENT_SERVICE_URL (mặc định http://localhost:8001).
"""
import argparse
import codecs
import json
import os
import sys
import urllib.error
import urllib.request

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

AI_URL = os.getenv("AI_URL", "http://localhost:8000")
INTENT_URL = os.getenv("INTENT_SERVICE_URL", "http://localhost:8001")


def _post(url: str, payload: dict, timeout: float):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    return urllib.request.urlopen(req, timeout=timeout)


def call_intent(url: str, text: str, logged_in: bool, history: list, timeout: float) -> dict:
    with _post(f"{url}/route", {"text": text, "logged_in": logged_in, "history": history}, timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def print_intent(r: dict):
    top = ", ".join(f"{i}={s}" for i, s in (r.get("top") or []))
    print(f"  intent     : {r.get('intent')} (conf={r.get('confidence')}, margin={r.get('margin')})")
    print(f"  route/act  : {r.get('route')} -> {r.get('action')}")
    print(f"  top        : {top}")
    if r.get("reason"):
        print(f"  reason     : {r['reason']}")
    if r.get("reply"):
        print(f"  reply      : {r['reply']}")


def stream_chat(url: str, payload: dict, timeout: float) -> str:
    """Gọi ai-service, in câu trả lời ngay khi từng đoạn về. Trả về toàn bộ câu trả lời."""
    with _post(f"{url}/api/chat", payload, timeout) as resp:
        h = {k.lower(): v for k, v in resp.getheaders()}
        print(f"[intent={h.get('x-intent', '')} | route={h.get('x-route', '')} | action={h.get('x-action', '')}]")
        decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
        parts = []
        read = getattr(resp, "read1", resp.read)
        while True:
            chunk = read(512)
            if not chunk:
                break
            text = decoder.decode(chunk)
            if text:
                parts.append(text)
                print(text, end="", flush=True)
        tail = decoder.decode(b"", final=True)
        if tail:
            parts.append(tail)
            print(tail, end="", flush=True)
        print()
        return "".join(parts)


def run_one(args, text: str, history: list, logged_in: bool) -> str:
    if args.intent_only:
        print_intent(call_intent(args.intent_url, text, logged_in, history, args.timeout))
        return ""
    payload = {"message": text, "logged_in": logged_in, "history": history}
    if args.ma_sv:
        payload["ma_sv"] = args.ma_sv
    return stream_chat(args.ai_url, payload, args.timeout)


def main():
    ap = argparse.ArgumentParser(description="Test chatbot bằng CLI")
    ap.add_argument("-m", "--message", action="append", help="câu hỏi (có thể dùng nhiều lần)")
    ap.add_argument("-f", "--file", help="file chứa câu hỏi, mỗi dòng một câu")
    ap.add_argument("--intent-only", action="store_true", help="chỉ gọi intent-service, không gọi LLM")
    ap.add_argument("--login", action="store_true", help="giả lập đã đăng nhập")
    ap.add_argument("--ma-sv", help="mã sinh viên (tự coi là đã đăng nhập)")
    ap.add_argument("--ai-url", default=AI_URL)
    ap.add_argument("--intent-url", default=INTENT_URL)
    ap.add_argument("--timeout", type=float, default=180.0, help="giây chờ tối đa mỗi câu")
    args = ap.parse_args()

    logged_in = bool(args.login or args.ma_sv)
    questions = list(args.message or [])
    if args.file:
        with open(args.file, encoding="utf-8") as f:
            questions += [ln.strip() for ln in f if ln.strip() and not ln.lstrip().startswith("#")]

    target = args.intent_url if args.intent_only else args.ai_url
    try:
        # Chế độ một lần / hàng loạt: mỗi câu độc lập, không mang lịch sử
        if questions:
            for q in questions:
                print(f"\n❓ {q}")
                run_one(args, q, [], logged_in)
            return

        # Chế độ tương tác: nhớ lịch sử để thử câu hỏi nối tiếp ("còn môn kia thì sao")
        history = []
        print(f"Chat với {target} | đăng nhập={'có' if logged_in else 'không'} | /clear /login /quit")
        while True:
            try:
                q = input("\n💬 Bạn: ").strip()
            except (EOFError, KeyboardInterrupt):
                print()
                break
            if not q:
                continue
            if q.lower() in ("/quit", "/exit", "exit", "thoat"):
                break
            if q.lower() == "/clear":
                history = []
                print("(đã xoá lịch sử)")
                continue
            if q.lower() == "/login":
                logged_in = not logged_in
                print(f"(đăng nhập = {'có' if logged_in else 'không'})")
                continue
            print("🤖 Bot: ", end="", flush=True)
            answer = run_one(args, q, history, logged_in)
            if answer:
                history += [{"role": "user", "content": q}, {"role": "assistant", "content": answer}]
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")[:500]
        print(f"\n❌ Server trả lỗi {e.code}: {body}")
        sys.exit(1)
    except urllib.error.URLError as e:
        print(f"\n❌ Không kết nối được {target}: {e.reason}\n   Đã chạy `docker compose up -d` chưa? Xem log: docker compose logs -f")
        sys.exit(1)


if __name__ == "__main__":
    main()