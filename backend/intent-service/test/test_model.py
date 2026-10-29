# -*- coding: utf-8 -*-
"""
Kiểm tra model có nhận diện được các intent không.

    python test_model.py                        # chạy bộ câu thử viết riêng (không có trong dataset)
    python test_model.py --text "tkb tuan nay"  # thử một câu
    python test_model.py --interactive          # gõ câu và xem kết quả
    python test_model.py --logged-in            # giả lập đã đăng nhập (mặc định: chưa)
"""
import argparse
import sys
from collections import defaultdict
from pathlib import Path

import pandas as pd

from intent_classifier import IntentClassifier
from preprocess import preprocess

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent

# Câu thử MỚI, viết riêng, trộn có dấu / không dấu / viết tắt / văn nói
SAMPLES = {
    "tra_diem": ["Mình muốn tra điểm môn Hóa đại cương", "diem cuoi ky cua em xem o dau",
                 "Cho xem điểm tổng kết kỳ vừa rồi nhé", "ad cho mk xem bang diem voi"],
    "tra_gpa": ["Tính giúp mình điểm trung bình kỳ này", "gpa hien tai cua em la bn",
                "Mình đang xếp loại học lực nào vậy", "diem tb tich luy cua toi"],
    "tra_lich_hoc": ["Mai mình có phải đi học không", "tkb tuan nay cua em",
                     "Thứ 5 này mình học môn nào, phòng mấy", "hom nay co tiet nao khong"],
    "tra_lich_thi": ["Lịch thi kỳ này của em ra chưa", "khi nao thi cuoi ky vay",
                     "Mình thi môn Kinh tế vi mô ở phòng nào", "sbd cua minh la gi"],
    "tra_hoc_phi": ["Kỳ này em phải đóng bao nhiêu tiền học phí", "minh con no hoc phi k",
                    "Em nộp học phí rồi mà vẫn hiện còn nợ", "xem cong no sv cua em"],
    "tra_thong_tin_sv": ["Cho mình xem thông tin lớp và khoa của mình", "ma sv cua toi la gi",
                         "Cố vấn học tập của mình tên gì", "email truong cua em la gi"],
    "tra_tin_chi": ["Mình đã tích lũy đủ bao nhiêu tín chỉ rồi", "con thieu may tin chi nua thi ra truong",
                    "Em còn nợ những môn nào chưa học", "tien do hoc tap cua minh the nao"],
    "tra_canh_bao_hoc_vu": ["Mình có nằm trong diện cảnh báo học vụ không", "em vang may buoi roi",
                            "Tôi có bị cấm thi môn nào vì nghỉ nhiều không", "tinh trang hoc vu cua minh"],
    "tu_van_hoc_tap": ["Mình nên đăng ký môn gì cho kỳ sau để dễ lên giỏi", "lam sao de cai thien diem trung binh",
                       "Tư vấn giúp mình kế hoạch học để ra trường đúng hạn", "em hoc yeu mon toan nen lam sao"],
    "rag_quy_che_dao_tao": ["Quy định về việc xin nghỉ học có phép là gì", "dieu kien de duoc thi lai la gi",
                            "Sinh viên được đăng ký tối đa bao nhiêu tín chỉ một kỳ", "thoi han rut mon hoc la khi nao"],
    "rag_tot_nghiep": ["Muốn tốt nghiệp thì cần đạt chuẩn ngoại ngữ nào", "khi nao xet tot nghiep dot nay",
                       "Hồ sơ để xét tốt nghiệp gồm giấy tờ gì", "bang loai gioi can gpa bao nhieu"],
    "rag_hoc_bong_ky_luat": ["Điều kiện để được học bổng của trường là gì", "sinh vien ho ngheo duoc giam hoc phi khong",
                             "Quy định xử lý sinh viên đạo văn như thế nào", "diem ren luyen xep loai xuat sac la bao nhieu"],
    "rag_tuyen_sinh": ["Năm nay trường tuyển bao nhiêu chỉ tiêu", "diem chuan nganh cntt nam ngoai",
                       "Trường xét tuyển bằng học bạ như thế nào", "ho so nhap hoc can nhung gi"],
    "tra_thong_tin_nguoi_khac": ["Cho mình xem điểm của bạn Dũng lớp K57", "tra gpa cua thang ban cung phong giup minh",
                                 "Số điện thoại của bạn Phương học cùng lớp là gì", "xem hoc phi cua em gai minh"],
    "chao_hoi": ["Chào bạn nhé", "xin chao", "hello ad oi", "Chào buổi sáng bot"],
    "cam_on": ["Cảm ơn bạn nhiều nhé", "thanks ban", "cam on ad nha", "Mình hiểu rồi, cảm ơn"],
    "tam_su_buon": ["Mình thấy chán nản vì học mãi không tiến bộ", "em stress qua",
                    "Dạo này mình áp lực thi cử lắm", "minh buon qua di"],
    "tam_biet": ["Tạm biệt nhé, hẹn gặp lại", "bye ban", "minh di ngu day chao nhe", "Thôi mình đi nhé"],
    "hoi_ve_bot": ["Bạn có thể giúp mình những việc gì", "ban la ai vay",
                   "Bạn do ai phát triển", "chatbot nay lam duoc gi"],
    "ngoai_pham_vi": ["Hôm nay đội tuyển Việt Nam đá mấy giờ", "huong dan nau com chien duong chau",
                      "Giá bitcoin hiện tại là bao nhiêu", "ke chuyen cuoi di"],
    "mo_ho": ["Cho mình hỏi cái", "ua la sao", "Giúp với", "cai do do"],
}


def dataset_keys():
    keys = set()
    for f in (ROOT / "dataset").glob("*/*.csv"):
        keys |= {preprocess(t) for t in pd.read_csv(f, encoding="utf-8-sig")["text"].astype(str)}
    return keys


def show(r):
    print(f"  intent : {r['intent']}  (tin cậy {r['confidence']:.2f}, top1-top2 {r['margin']:.2f})")
    print("  top-3  : " + " | ".join(f"{i} {s:.2f}" for i, s in r["top"]))
    print(f"  route  : {r['route']}  ->  action = {r['action']}" + (f"   [{r['reason']}]" if r["reason"] else ""))
    if r["reply"]:
        print(f"  trả lời: {r['reply']}")


def run_batch(clf):
    seen = dataset_keys()
    total = ok_raw = answered = ok_answered = 0
    per_intent = defaultdict(lambda: [0, 0])
    wrong = []
    print(f"{'':3s}{'mong đợi':26s}{'dự đoán':26s}{'tin cậy':>8s}  {'action':10s} câu hỏi")
    for expected, sents in SAMPLES.items():
        for s in sents:
            if preprocess(s) in seen:
                continue                      # bỏ câu đã có trong dataset
            r = clf.route(s, logged_in=True)
            good = r["intent"] == expected
            total += 1
            ok_raw += good
            per_intent[expected][0] += good
            per_intent[expected][1] += 1
            if r["action"] not in ("clarify", "llm_fallback"):
                answered += 1
                ok_answered += good
            if not good:
                wrong.append((s, expected, r))
            print(f"{'OK ' if good else 'XX '}{expected:26s}{r['intent']:26s}{r['confidence']:8.2f}  {r['action']:10s} {s}")

    print("\n" + "=" * 70)
    print(f"Số câu thử: {total}")
    print(f"Nhận đúng intent (top-1, chưa áp ngưỡng): {ok_raw}/{total} = {ok_raw/total:.1%}")
    print(f"Sau khi áp ngưỡng: trả lời {answered}/{total}, đúng {ok_answered}/{answered} = "
          f"{(ok_answered/answered if answered else 0):.1%}; chuyển LLM xử lý / hỏi lại {total-answered} câu")

    gib = ["asdkjh qwrtp", "aaaaaaaa", "kjhgfd", "???", "xzcvbn mnbvc"]
    print("\nCâu vô nghĩa (mong đợi action = clarify, không tốn LLM):")
    for g in gib:
        r = clf.route(g, logged_in=True)
        print(f"  {'OK' if r['action'] == 'clarify' else 'XX'} {g!r:20s} -> {r['action']}")
    print("\nCâu mơ hồ / không chắc (mong đợi action = llm_fallback, kèm lịch sử):")
    hist = [{"role": "user", "content": "Điểm môn Cơ sở dữ liệu của mình bao nhiêu?"},
            {"role": "assistant", "content": "Bạn được 8.5 điểm môn Cơ sở dữ liệu."}]
    for s in ["còn môn kia thì sao", "cái đó là sao vậy", "ho so nhap hoc can nhung gi"]:
        r = clf.route(s, logged_in=True, history=hist)
        print(f"  {s!r:34s} -> {r['action']} ({r['reason']}); "
              f"lịch sử gửi kèm: {len(r['llm_context']['history']) if r['llm_context'] else 0} lượt")
    print("\nTheo từng intent (đúng/tổng):")
    for k, (g, n) in per_intent.items():
        print(f"  {k:28s} {g}/{n} {'' if g == n else '  <-- có câu sai'}")
    if wrong:
        print("\nCâu bị nhận sai:")
        for s, exp, r in wrong:
            print(f"  {s!r}: mong đợi {exp}, ra {r['intent']} ({r['confidence']:.2f}); top-3 = "
                  + ", ".join(f"{i} {p:.2f}" for i, p in r['top']))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--text", help="thử một câu")
    ap.add_argument("--interactive", action="store_true", help="gõ câu để thử")
    ap.add_argument("--logged-in", action="store_true", help="giả lập đã đăng nhập")
    args = ap.parse_args()

    if args.text:
        show(IntentClassifier(log_unclear=False).route(args.text, logged_in=args.logged_in))
    elif args.interactive:
        clf = IntentClassifier(log_unclear=True)
        print("Gõ câu hỏi (Enter trống hoặc 'q' để thoát). Đăng nhập giả lập:",
              "BẬT" if args.logged_in else "TẮT (thêm --logged-in để bật)")
        while True:
            try:
                s = input("\n> ").strip()
            except (EOFError, KeyboardInterrupt):
                break
            if not s or s.lower() == "q":
                break
            show(clf.route(s, logged_in=args.logged_in))
    else:
        run_batch(IntentClassifier(log_unclear=False))


if __name__ == "__main__":
    main()
