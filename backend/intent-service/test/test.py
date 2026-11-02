# -*- coding: utf-8 -*-
"""Kiểm thử một model intent, in bảng và xuất báo cáo TXT."""

import argparse
import csv
import textwrap
from collections import Counter
from pathlib import Path

import intent_classifier as classifier_module
from intent_classifier import IntentClassifier


COLUMNS = [
    ("text", "Câu hỏi đầu vào", 42),
    ("intent", "Intent dự đoán", 24),
    ("confidence", "Độ tin cậy", 12),
    ("margin", "Chênh lệch top-1/top-2", 22),
    ("route", "Tuyến xử lý", 16),
    ("action", "Hành động", 18),
    ("reason", "Lý do chọn hành động", 36),
]


def doc_cau_hoi(csv_path: Path) -> list[str]:
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)

        if not reader.fieldnames or "text" not in reader.fieldnames:
            raise ValueError("CSV cần có một cột tên 'text'.")

        return [
            row["text"].strip()
            for row in reader
            if row.get("text") and row["text"].strip()
        ]


def nap_model(model_path: Path) -> IntentClassifier:
    model_path = model_path.resolve()
    if not model_path.exists():
        raise FileNotFoundError(f"Không tìm thấy model: {model_path}")

    model_path_cu = classifier_module.MODEL_PATH
    try:
        classifier_module.MODEL_PATH = model_path
        return IntentClassifier(log_unclear=False)
    finally:
        classifier_module.MODEL_PATH = model_path_cu


def tao_dong_bang(values: list[str], widths: list[int]) -> list[str]:
    wrapped = []

    for value, width in zip(values, widths):
        lines = textwrap.wrap(
            str(value or "—"),
            width=width,
            break_long_words=True,
            break_on_hyphens=False,
        )
        wrapped.append(lines or ["—"])

    row_height = max(len(lines) for lines in wrapped)
    output = []

    for line_index in range(row_height):
        cells = []
        for lines, width in zip(wrapped, widths):
            value = lines[line_index] if line_index < len(lines) else ""
            cells.append(value.ljust(width))
        output.append("| " + " | ".join(cells) + " |")

    return output


def tao_bang(rows: list[dict]) -> str:
    widths = [column[2] for column in COLUMNS]
    headers = [column[1] for column in COLUMNS]
    border = "+" + "+".join("-" * (width + 2) for width in widths) + "+"

    lines = [border]
    lines.extend(tao_dong_bang(headers, widths))
    lines.append(border)

    for row in rows:
        values = [row.get(key, "") for key, _, _ in COLUMNS]
        lines.extend(tao_dong_bang(values, widths))
        lines.append(border)

    return "\n".join(lines)


def tao_tong_hop(rows: list[dict]) -> str:
    so_luong_action = Counter(row["action"] for row in rows)
    so_luong_route = Counter(row["route"] for row in rows)

    lines = [
        "TỔNG HỢP",
        f"Tổng số câu hỏi: {len(rows)}",
        "Số lượng theo action: "
        + ", ".join(
            f"{action}={count}"
            for action, count in sorted(so_luong_action.items())
        ),
        "Số lượng theo route: "
        + ", ".join(
            f"{route}={count}"
            for route, count in sorted(so_luong_route.items())
        ),
    ]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--csv",
        # default="test_questions.csv",
        default="cauhoi.csv",
        help="File CSV câu hỏi",
    )
    parser.add_argument(
        "--model",
        default="models/intent_classifier.pkl",
        help="Đường dẫn đến một model .pkl",
    )
    parser.add_argument(
        "--output",
        default="test_results.txt",
        help="Tên file TXT xuất kết quả",
    )
    parser.add_argument(
        "--logged-in",
        action="store_true",
        help="Mô phỏng người dùng đã đăng nhập",
    )
    args = parser.parse_args()

    questions = doc_cau_hoi(Path(args.csv))
    clf = nap_model(Path(args.model))

    rows = []
    for question in questions:
        result = clf.route(
            question,
            logged_in=args.logged_in,
            history=[],
        )

        rows.append({
            "text": result.get("text", question),
            "intent": result.get("intent") or "—",
            "confidence": f"{result.get('confidence', 0):.3f}",
            "margin": f"{result.get('margin', 0):.3f}",
            "route": result.get("route") or "—",
            "action": result.get("action") or "—",
            "reason": result.get("reason") or "—",
        })

    report = "\n".join([
        f"Model: {args.model}",
        f"Đã đăng nhập: {args.logged_in}",
        "",
        tao_bang(rows),
        "",
        tao_tong_hop(rows),
    ])

    output_path = Path(args.output)
    output_path.write_text(report, encoding="utf-8")

    print(report)
    print(f"\nĐã xuất báo cáo: {output_path.resolve()}")


if __name__ == "__main__":
    main()