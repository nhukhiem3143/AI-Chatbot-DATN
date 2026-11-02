# -*- coding: utf-8 -*-
"""
Huấn luyện bộ phân loại intent.

    python train.py              # train trên dataset/train, chọn tổ hợp tốt nhất theo dataset/valid
    python train.py --refit-all  # (tùy chọn) sau khi chọn xong, train lại trên train+valid để triển khai

Thử 6 tổ hợp: {TF-IDF từ, TF-IDF từ + ký tự} x {ComplementNB, LogisticRegression, LinearSVC có hiệu chỉnh xác suất}.
Chọn theo macro-F1 trên VALID (không đụng tới TEST). Lưu cả vectorizer lẫn classifier
trong một Pipeline: models/intent_classifier.pkl
"""
import argparse
import json
import sys
import time
from pathlib import Path

import joblib
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from preprocess import preprocess

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent
MODEL_PATH = ROOT / "models" / "intent_classifier.pkl"


def load_split(split: str):
    folder = ROOT / "dataset" / split
    files = sorted(folder.glob("*.csv"))
    if not files:
        sys.exit(f"Không thấy file CSV nào trong {folder}")
    xs, ys = [], []
    for f in files:
        df = pd.read_csv(f, encoding="utf-8-sig")
        for t in df["text"].astype(str):
            clean = preprocess(t)
            if clean:
                xs.append(clean)
                ys.append(f.stem)           # nhãn = tên file
    return xs, ys


def word_tfidf():
    return TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)


def char_tfidf():
    return TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True)


FEATURES = {
    "tfidf-word": lambda: word_tfidf(),
    "tfidf-word+char": lambda: FeatureUnion([("word", word_tfidf()), ("char", char_tfidf())]),
}
CLASSIFIERS = {
    "NB": lambda: ComplementNB(alpha=0.3),
    "LR": lambda: LogisticRegression(max_iter=3000, C=10, class_weight="balanced"),
    "SVM": lambda: CalibratedClassifierCV(LinearSVC(C=1, class_weight="balanced"), cv=3),
}


def build(feat: str, clf: str) -> Pipeline:
    return Pipeline([("tfidf", FEATURES[feat]()), ("clf", CLASSIFIERS[clf]())])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--refit-all", action="store_true",
                    help="train lại tổ hợp tốt nhất trên train+valid trước khi lưu")
    args = ap.parse_args()

    x_tr, y_tr = load_split("train")
    x_va, y_va = load_split("valid")
    print(f"train={len(x_tr)} câu | valid={len(x_va)} câu | {len(set(y_tr))} intent\n")

    results = []
    print(f"{'features':18s} {'clf':5s} {'acc':>7s} {'macroF1':>8s} {'giây':>6s}")
    for feat in FEATURES:
        for clf in CLASSIFIERS:
            t0 = time.time()
            pipe = build(feat, clf).fit(x_tr, y_tr)
            pred = pipe.predict(x_va)
            acc = accuracy_score(y_va, pred)
            f1 = f1_score(y_va, pred, average="macro")
            dt = time.time() - t0
            results.append({"features": feat, "classifier": clf, "valid_accuracy": round(acc, 4),
                            "valid_macro_f1": round(f1, 4), "seconds": round(dt, 1)})
            print(f"{feat:18s} {clf:5s} {acc:7.3f} {f1:8.3f} {dt:6.1f}")

    best = max(results, key=lambda r: (r["valid_macro_f1"], r["valid_accuracy"]))
    print(f"\n==> Chọn: {best['features']} + {best['classifier']} "
          f"(macro-F1 valid = {best['valid_macro_f1']:.3f})")

    if args.refit_all:
        final = build(best["features"], best["classifier"]).fit(x_tr + x_va, y_tr + y_va)
        print("Đã train lại trên train+valid (ngưỡng tin cậy vẫn nên chọn từ model train-only).")
    else:
        final = build(best["features"], best["classifier"]).fit(x_tr, y_tr)

    MODEL_PATH.parent.mkdir(exist_ok=True)
    joblib.dump(final, MODEL_PATH)
    (ROOT / "reports").mkdir(exist_ok=True)
    pd.DataFrame(results).to_csv(ROOT / "reports" / "model_comparison.csv", index=False, encoding="utf-8-sig")
    (ROOT / "models" / "model_info.json").write_text(json.dumps(
        {"best": best, "refit_all": args.refit_all, "n_train": len(x_tr), "n_valid": len(x_va),
         "classes": list(final.classes_)}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Đã lưu model: {MODEL_PATH}")
    print("Bước tiếp: python evaluate.py --split valid --tune")


if __name__ == "__main__":
    main()
