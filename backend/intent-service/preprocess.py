# -*- coding: utf-8 -*-
"""
Tiền xử lý câu hỏi. MỘT hàm duy nhất `preprocess()` dùng cho cả train lẫn chạy thật,
để hai bên không bị lệch nhau.

Các bước: chuẩn hóa unicode -> chữ thường -> bỏ dấu câu/ký tự thừa
          -> mở rộng viết tắt (config/abbreviations.json) -> (tùy chọn) bỏ dấu tiếng Việt.

Lưu ý: tools/gen_dataset.py dùng đúng phép biến đổi này để khử câu trùng giữa
train/valid/test. Nếu bạn sửa hàm này thì sửa cả `dedup_key` bên đó cho khớp.
"""
import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ABBR_PATH = ROOT / "config" / "abbreviations.json"


def strip_accents(s: str) -> str:
    s = unicodedata.normalize("NFC", s).replace("đ", "d").replace("Đ", "D")
    return "".join(c for c in unicodedata.normalize("NFD", s)
                   if unicodedata.category(c) != "Mn")


@lru_cache(maxsize=1)
def load_abbreviations() -> dict:
    raw = json.loads(ABBR_PATH.read_text(encoding="utf-8"))
    # khóa bắt đầu bằng "_" là ghi chú -> bỏ qua
    return {k.lower(): v for k, v in raw.items() if not k.startswith("_")}


def preprocess(text: str, expand_abbr: bool = True, remove_accents: bool = True) -> str:
    s = unicodedata.normalize("NFC", str(text)).lower()
    s = re.sub(r"[^\w\s]", " ", s)          # bỏ dấu câu, emoji, ký tự thừa
    tokens = s.split()
    if expand_abbr:
        abbr = load_abbreviations()
        tokens = [abbr.get(t, t) for t in tokens]
    s = " ".join(tokens)
    if remove_accents:
        s = strip_accents(s)
    return s


def count_words(text: str) -> int:
    return len(str(text).split())


# if __name__ == "__main__":
#     for demo in ["Cho mk xem tkb tuần này vs!!", "Điểm môn Giải tích 1 của mình là bn?", "ko biết hp đóng chưa"]:
#         print(f"{demo!r:50} -> {preprocess(demo)!r}")
