# -*- coding: utf-8 -*-
"""
Đánh giá model + chọn ngưỡng tin cậy.

    python evaluate.py --split valid --tune   # phân tích ngưỡng trên VALID và ghi config/settings.json
    python evaluate.py --split test           # số liệu cuối cho báo cáo (chỉ chạy một lần!)

Báo cáo thêm accuracy cấp SUPERCLASS (route) để phản ánh đúng mục tiêu
RAG vs SQL vs SMALLTALK, không chỉ intent.
"""
import argparse
import json
import sys
from pathlib import Path

import joblib
import matplotlib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score

from train import MODEL_PATH, load_split

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent
SETTINGS_PATH = ROOT / "config" / "settings.json"
INTENTS_PATH = ROOT / "config" / "intents.json"
REPORTS = ROOT / "reports"


def load_super_map() -> dict:
    intents = json.loads(INTENTS_PATH.read_text(encoding="utf-8"))["intents"]
    return {i: info["route"] for i, info in intents.items()}


SUPER_MAP = load_super_map()


def to_super(labels):
    return np.array([SUPER_MAP.get(l, l) for l in labels])


def top2(proba):
    order = np.argsort(-proba, axis=1)
    p1 = proba[np.arange(len(proba)), order[:, 0]]
    p2 = proba[np.arange(len(proba)), order[:, 1]]
    return order[:, 0], p1, p2


def threshold_grid(y_true, pred, p1, p2, y_super=None, pred_super=None):
    rows = []
    correct = (pred == y_true)
    correct_super = (pred_super == y_super) if y_super is not None else correct
    for c in np.arange(0.30, 0.91, 0.05):
        for m in (0.0, 0.05, 0.10, 0.15, 0.20, 0.25):
            acc_mask = (p1 >= c) & ((p1 - p2) >= m)
            n = int(acc_mask.sum())
            rows.append({
                "conf": round(float(c), 2), "margin": m,
                "coverage": round(n / len(y_true), 4),
                "accuracy_answered": round(float(correct[acc_mask].mean()), 4) if n else 0.0,
                "super_accuracy_answered": round(float(correct_super[acc_mask].mean()), 4) if n else 0.0,
            })
    return pd.DataFrame(rows)


def pick_thresholds(grid, target, objective: str = "intent"):
    col = "super_accuracy_answered" if objective == "superclass" else "accuracy_answered"
    ok = grid[grid[col] >= target]
    if len(ok):
        return ok.sort_values(["coverage", col], ascending=False).iloc[0]
    grid = grid.assign(score=grid["coverage"] * grid[col])
    return grid.sort_values("score", ascending=False).iloc[0]


def plot_confusion(y_true, pred, classes, path, title):
    cm = confusion_matrix(y_true, pred, labels=classes)
    fig, ax = plt.subplots(figsize=(13, 11))
    ax.imshow(cm, cmap="Blues")
    ax.set_xticks(range(len(classes)), classes, rotation=90, fontsize=8)
    ax.set_yticks(range(len(classes)), classes, fontsize=8)
    for i in range(len(classes)):
        for j in range(len(classes)):
            if cm[i, j]:
                ax.text(j, i, cm[i, j], ha="center", va="center", fontsize=7,
                        color="white" if cm[i, j] > cm.max() / 2 else "black")
    ax.set_xlabel("Dự đoán")
    ax.set_ylabel("Thực tế")
    ax.set_title(title)
    fig.tight_layout()
    fig.savefig(path, dpi=130)
    plt.close(fig)


def plot_threshold(grid, margin, path):
    g = grid[grid["margin"] == margin]
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.plot(g["conf"], g["coverage"], marker="o", label="Tỉ lệ được trả lời (coverage)")
    ax.plot(g["conf"], g["accuracy_answered"], marker="s", label="Acc intent trên câu được trả lời")
    ax.plot(g["conf"], g["super_accuracy_answered"], marker="^", label="Acc superclass trên câu được trả lời")
    ax.set_xlabel("Ngưỡng tin cậy")
    ax.set_title(f"Phân tích ngưỡng (margin = {margin})")
    ax.grid(alpha=0.3)
    ax.legend()
    fig.tight_layout()
    fig.savefig(path, dpi=130)
    plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", choices=["valid", "test"], default="test")
    ap.add_argument("--tune", action="store_true", help="chọn ngưỡng và ghi settings.json (chỉ với valid)")
    ap.add_argument("--target", type=float, default=0.95,
                    help="độ chính xác tối thiểu trên các câu được trả lời khi chọn ngưỡng")
    ap.add_argument("--objective", choices=["intent", "superclass"], default="intent",
                    help="tune theo accuracy intent hay superclass")
    args = ap.parse_args()
    if args.tune and args.split != "valid":
        sys.exit("Chỉ chọn ngưỡng trên valid (--split valid --tune). Test chỉ dùng để báo cáo.")
    if not MODEL_PATH.exists():
        sys.exit("Chưa có model. Chạy: python train.py")

    model = joblib.load(MODEL_PATH)
    classes = list(model.classes_)
    x, y = load_split(args.split)
    y = np.array(y)
    proba = model.predict_proba(x)
    idx, p1, p2 = top2(proba)
    pred = np.array(classes)[idx]

    # === NEW: đo cả intent và superclass ===
    y_super = to_super(y)
    pred_super = to_super(pred)

    acc = accuracy_score(y, pred)
    acc_super = accuracy_score(y_super, pred_super)
    f1m = f1_score(y, pred, average="macro")
    f1w = f1_score(y, pred, average="weighted")
    f1m_super = f1_score(y_super, pred_super, average="macro")
    print(f"[{args.split}] {len(y)} câu")
    print(f"  intent    : accuracy={acc:.3f} | macro-F1={f1m:.3f} | weighted-F1={f1w:.3f}")
    print(f"  superclass: accuracy={acc_super:.3f} | macro-F1={f1m_super:.3f}\n")

    REPORTS.mkdir(exist_ok=True)

    # report intent (như cũ)
    rep = pd.DataFrame(classification_report(y, pred, output_dict=True, zero_division=0)).T
    rep.to_csv(REPORTS / f"classification_report_{args.split}.csv", encoding="utf-8-sig")

    # report superclass (mới)
    rep_super = pd.DataFrame(
        classification_report(y_super, pred_super, output_dict=True, zero_division=0)).T
    rep_super.to_csv(REPORTS / f"classification_report_superclass_{args.split}.csv",
                     encoding="utf-8-sig")

    print(classification_report(y, pred, zero_division=0, digits=3))
    print("--- Superclass ---")
    print(classification_report(y_super, pred_super, zero_division=0, digits=3))

    plot_confusion(y, pred, classes, REPORTS / f"confusion_matrix_{args.split}.png",
                   f"Confusion matrix intent ({args.split}) - acc {acc:.3f}")

    super_classes = sorted(set(y_super))
    plot_confusion(y_super, pred_super, super_classes,
                   REPORTS / f"confusion_matrix_superclass_{args.split}.png",
                   f"Confusion matrix superclass ({args.split}) - acc {acc_super:.3f}")

    errs = pd.Series([f"{a} -> {b}" for a, b in zip(y, pred) if a != b]).value_counts().head(8)
    if len(errs):
        print("Nhầm lẫn intent nhiều nhất (thực tế -> dự đoán):")
        for k, v in errs.items():
            print(f"  {k}: {v}")

    errs_super = pd.Series([f"{a} -> {b}" for a, b in zip(y_super, pred_super)
                            if a != b]).value_counts()
    if len(errs_super):
        print("Nhầm lẫn superclass (thực tế -> dự đoán):")
        for k, v in errs_super.items():
            print(f"  {k}: {v}")

    grid = threshold_grid(y, pred, p1, p2, y_super, pred_super)
    grid.to_csv(REPORTS / f"threshold_analysis_{args.split}.csv", index=False, encoding="utf-8-sig")

    settings = json.loads(SETTINGS_PATH.read_text(encoding="utf-8")) if SETTINGS_PATH.exists() else {}
    if args.tune:
        best = pick_thresholds(grid, args.target, objective=args.objective)
        acc_col = "super_accuracy_answered" if args.objective == "superclass" else "accuracy_answered"
        settings.update({
            "confidence_threshold": float(best["conf"]),
            "margin_threshold": float(best["margin"]),
            "tuned_on": "valid",
            "target_accuracy_answered": args.target,
            "tune_objective": args.objective,
            "valid_coverage": float(best["coverage"]),
            "valid_accuracy_answered": float(best[acc_col]),
        })
        settings.setdefault("min_words", 1)
        SETTINGS_PATH.write_text(json.dumps(settings, ensure_ascii=False, indent=2), encoding="utf-8")
        plot_threshold(grid, float(best["margin"]), REPORTS / f"threshold_analysis_{args.split}.png")
        print(f"\nNgưỡng đã chọn trên valid ({args.objective}): conf >= {best['conf']}, "
              f"margin >= {best['margin']} "
              f"(trả lời {best['coverage']:.1%} số câu, "
              f"acc {best[acc_col]:.1%} trên câu được trả lời)")
        print(f"Đã ghi {SETTINGS_PATH}")
    else:
        c = settings.get("confidence_threshold", 0.6)
        m = settings.get("margin_threshold", 0.15)
        accept = (p1 >= c) & ((p1 - p2) >= m)
        n = int(accept.sum())
        a = float((pred[accept] == y[accept]).mean()) if n else 0.0
        a_super = float((pred_super[accept] == y_super[accept]).mean()) if n else 0.0
        print(f"\nVới ngưỡng trong settings.json (conf>={c}, margin>={m}): "
              f"trả lời {n}/{len(y)} câu ({n/len(y):.1%}), "
              f"acc intent {a:.1%}, acc superclass {a_super:.1%} trong số đó; "
              f"{len(y)-n} câu sẽ chuyển cho LLM xử lý.")
    print(f"\nBáo cáo/hình đã lưu trong {REPORTS}")


if __name__ == "__main__":
    main()