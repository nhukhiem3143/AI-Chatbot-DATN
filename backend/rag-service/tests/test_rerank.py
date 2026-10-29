from sentence_transformers import SentenceTransformer, util
import numpy as np
import pandas as pd
from tabulate import tabulate

# ===== DANH SÁCH MODEL =====
models = {
    "E5":         "intfloat/multilingual-e5-base",
    "BKAI":       "bkai-foundation-models/vietnamese-bi-encoder",
    "Dangvantuan":"dangvantuan/vietnamese-embedding",
    "VN-SBERT":   "keepitreal/vietnamese-sbert",
    "MiniLM":     "sentence-transformers/all-MiniLM-L6-v2",
    "bge-m3":     "BAAI/bge-m3",
}

# ===== LOAD MODEL =====
loaded_models = {}
for name, path in models.items():
    print(f"🔄 Loading {name}...")
    loaded_models[name] = SentenceTransformer(path)
print("\n✅ Load xong toàn bộ model!\n")


# ===================================================================
# TEST CASES  –  (query, correct_doc)
#
# Phân loại theo độ khó:
#   [EASY]   – có từ khóa trùng khớp rõ ràng
#   [MEDIUM] – diễn đạt khác nhau nhưng cùng nghĩa
#   [HARD]   – query ngắn / lạc hướng / thiếu từ khóa
#   [TRAP]   – query cố tình chứa từ gây nhiễu
# ===================================================================
test_cases = [

    # ── NHÓM 1: Tuyển sinh & ngành đào tạo ──────────────────────────
    # [EASY]
    ("có ngành cntt không",
     "ngành đào tạo gồm kỹ thuật máy tính và công nghệ thông tin"),

    # [MEDIUM] – dùng từ "xét tuyển" thay vì "tuyển sinh"
    ("điểm xét tuyển đại học năm nay bao nhiêu",
     "điểm chuẩn tuyển sinh đại học theo từng ngành"),

    # [HARD] – query cực ngắn, không có từ khóa rõ
    ("học gì ra làm gì",
     "chương trình đào tạo và cơ hội việc làm sau tốt nghiệp"),

    # [TRAP] – từ "học bổng" dễ nhầm sang học phí
    ("tôi muốn xin học bổng thì liên hệ ai",
     "quy trình nộp hồ sơ xét học bổng và liên hệ phòng công tác sinh viên"),

    # [MEDIUM]
    ("trường có hệ đào tạo từ xa không",
     "hình thức đào tạo từ xa và e-learning"),

    # ── NHÓM 2: Học phí & tài chính ─────────────────────────────────
    # [EASY]
    ("học phí một năm là bao nhiêu",
     "mức học phí theo từng học kỳ và năm học"),

    # [MEDIUM] – hỏi bằng cách ngầm định
    ("tôi cần đóng tiền trước ngày nào",
     "hạn nộp học phí và lịch đóng tiền học kỳ"),

    # [HARD] – "chi phí" thay vì "học phí"
    ("chi phí đi học hết bao nhiêu một tháng",
     "mức học phí theo từng học kỳ và năm học"),

    # [TRAP] – nhắc đến tiền nhưng là về ký túc xá
    ("ở ký túc xá tốn bao nhiêu tiền",
     "giá phòng ký túc xá và điều kiện đăng ký"),

    # [MEDIUM]
    ("có được trả góp học phí không",
     "chính sách miễn giảm và hỗ trợ học phí trả chậm"),

    # ── NHÓM 3: Quy chế & tốt nghiệp ───────────────────────────────
    # [EASY]
    ("điều kiện tốt nghiệp là gì",
     "tiêu chuẩn xét tốt nghiệp và điều kiện ra trường"),

    # [MEDIUM] – hỏi bằng cách phủ định
    ("nếu thiếu tín chỉ thì có tốt nghiệp được không",
     "tiêu chuẩn xét tốt nghiệp và điều kiện ra trường"),

    # [HARD] – query rất ngắn, mơ hồ
    ("ra trường được chưa",
     "tiêu chuẩn xét tốt nghiệp và điều kiện ra trường"),

    # [EASY]
    ("cảnh báo học tập là gì",
     "quy định cảnh báo học tập và buộc thôi học"),

    # [TRAP] – nhắc đến "điểm" nhưng hỏi về xếp loại học lực
    ("điểm trung bình bao nhiêu để được học bình thường",
     "quy định cảnh báo học tập và buộc thôi học"),

    # [MEDIUM]
    ("bị cảnh báo mấy lần thì bị đuổi học",
     "quy định cảnh báo học tập và buộc thôi học"),

    # [HARD]
    ("gpa thấp thì sao",
     "quy định cảnh báo học tập và buộc thôi học"),

    # ── NHÓM 4: Đăng ký môn học ─────────────────────────────────────
    # [EASY]
    ("khi nào mở đăng ký học phần",
     "lịch đăng ký học phần đầu học kỳ"),

    # [MEDIUM]
    ("tôi muốn đổi lớp môn học có được không",
     "quy trình điều chỉnh đăng ký học phần"),

    # [HARD]
    ("lỡ quên đăng ký thì phải làm sao",
     "quy trình điều chỉnh đăng ký học phần"),

    # [TRAP] – "học phần" nhưng hỏi về tiên quyết
    ("học môn này có cần học môn nào trước không",
     "quy định môn học tiên quyết và môn học trước"),

    # ── NHÓM 5: Nghỉ học & phép ─────────────────────────────────────
    # [EASY]
    ("xin nghỉ học có thủ tục gì không",
     "quy trình xin nghỉ học tạm thời và bảo lưu kết quả"),

    # [MEDIUM]
    ("tôi muốn tạm dừng việc học một học kỳ",
     "quy trình xin nghỉ học tạm thời và bảo lưu kết quả"),

    # [HARD] – từ "gap year" không có trong corpus
    ("gap year có được không",
     "quy trình xin nghỉ học tạm thời và bảo lưu kết quả"),

    # [TRAP] – "nghỉ" nhưng là nghỉ phép một buổi
    ("nghỉ học một buổi có cần xin phép không",
     "quy định điểm danh và xử lý vắng mặt"),

    # ── NHÓM 6: Thực tập & đồ án ────────────────────────────────────
    # [EASY]
    ("khi nào sinh viên được đi thực tập",
     "điều kiện và lịch thực tập tốt nghiệp"),

    # [MEDIUM]
    ("làm khóa luận hay thực tập tốt nghiệp thì khác nhau như thế nào",
     "sự khác biệt giữa đồ án tốt nghiệp và thực tập doanh nghiệp"),

    # [HARD]
    ("cuối khóa cần làm gì",
     "điều kiện và lịch thực tập tốt nghiệp"),

    # ── NHÓM 7: Hoàn toàn lạc đề (không có câu trả lời tốt) ─────────
    # [TRAP] – câu hỏi về thời tiết, không liên quan gì đến học vụ
    ("hôm nay trời có mưa không",
     "thông báo lịch học bù do thời tiết xấu"),

    # [TRAP] – hỏi về ăn uống
    ("căng tin mấy giờ mở cửa",
     "thông tin căng tin và dịch vụ ăn uống trong khuôn viên trường"),

    # [TRAP] – hỏi về wifi
    ("wifi trường mạnh không",
     "hệ thống mạng và hỗ trợ kỹ thuật công nghệ thông tin"),
]


# ===================================================================
# TÀI LIỆU NHIỄU  –  đa dạng, nhiều cấp độ "gần đúng"
# ===================================================================
noise_docs = [
    # Gần đúng (dễ gây nhầm)
    "thông tin tuyển sinh đại học chính quy",
    "quy chế đào tạo đại học tín chỉ",
    "hướng dẫn sinh viên mới nhập học",
    "thủ tục đăng ký nhập học đầu năm",
    "danh sách ngành đào tạo toàn trường",
    "lịch học và thời khóa biểu học kỳ",
    "phòng đào tạo thông báo lịch thi",

    # Trung bình (có một số từ khóa liên quan)
    "quy định về việc sử dụng thiết bị điện tử trong phòng thi",
    "hướng dẫn sử dụng cổng thông tin sinh viên",
    "liên hệ phòng công tác sinh viên",
    "hoạt động ngoại khóa và câu lạc bộ",
    "chính sách bảo mật thông tin sinh viên",

    # Xa (ít liên quan)
    "thư viện trường mở cửa từ 7h đến 21h",
    "ký túc xá dành cho sinh viên năm nhất",
    "lịch nghỉ lễ và ngày lễ trong năm học",
    "ban đại diện sinh viên khoa tổ chức sự kiện",
    "chương trình trao đổi sinh viên quốc tế",

    # Hoàn toàn không liên quan
    "dự báo thời tiết khu vực nội thành",
    "thực đơn căng tin tuần này",
    "thông báo cúp điện khu vực ký túc xá",
    "giải bóng đá sinh viên toàn quốc",
]


# ===================================================================
# CHẠY TEST
# ===================================================================
results = {}
detailed_data = []

SEPARATOR = "=" * 110

for model_name, model in loaded_models.items():
    correct = 0
    scores_all = []
    margins = []

    print(f"\n{SEPARATOR}")
    print(f"  MODEL: {model_name}")
    print(SEPARATOR)

    for query_raw, correct_doc in test_cases:
        docs = [correct_doc] + noise_docs

        # Prefix cho E5
        if "e5" in models[model_name].lower():
            query = "query: " + query_raw
            docs_input = ["passage: " + d for d in docs]
        else:
            query = query_raw
            docs_input = docs

        # Encode
        q_emb = model.encode(query)
        d_emb = model.encode(docs_input)

        # Cosine similarity
        scores = util.cos_sim(q_emb, d_emb)[0].cpu().numpy()

        # Ranking
        ranked = sorted(zip(docs, scores), key=lambda x: x[1], reverse=True)

        # Lưu detail
        for rank_idx, (doc, score) in enumerate(ranked, start=1):
            detailed_data.append({
                "model":    model_name,
                "query":    query_raw,
                "document": doc,
                "score":    float(score),
                "rank":     rank_idx,
                "is_correct_doc": (doc == correct_doc),
            })

        # Đánh giá top-1
        top1_doc   = ranked[0][0]
        top1_score = float(ranked[0][1])
        top2_score = float(ranked[1][1])
        margin     = top1_score - top2_score
        hit        = (top1_doc == correct_doc)

        if hit:
            correct += 1
        scores_all.append(top1_score)
        margins.append(margin)

        # Tìm rank của correct_doc
        correct_rank = next(i for i, (d, _) in enumerate(ranked, 1) if d == correct_doc)

        # In kết quả từng query
        status = "✅" if hit else f"❌ (correct tại rank #{correct_rank})"
        print(f"\n  Query : {query_raw}")
        print(f"  Top-1 : [{top1_score:.4f}] {top1_doc[:70]}")
        if not hit:
            correct_score = float(next(s for d, s in ranked if d == correct_doc))
            print(f"  Đúng  : [{correct_score:.4f}] {correct_doc[:70]}")
        print(f"  Margin: {margin:+.4f}   {status}")

    acc = correct / len(test_cases)
    avg_score  = float(np.mean(scores_all))
    avg_margin = float(np.mean(margins))

    results[model_name] = {
        "accuracy":   acc,
        "avg_score":  avg_score,
        "avg_margin": avg_margin,
        "correct":    correct,
        "total":      len(test_cases),
    }

    print(f"\n  → Accuracy: {correct}/{len(test_cases)} = {acc*100:.1f}%  |  Avg score: {avg_score:.4f}  |  Avg margin: {avg_margin:+.4f}")


# ===================================================================
# BẢNG TỔNG KẾT
# ===================================================================
print(f"\n\n{'=' * 75}")
print("  📊  BẢNG XẾP HẠNG MODEL")
print(f"{'=' * 75}")

sorted_results = sorted(
    results.items(),
    key=lambda x: (x[1]["accuracy"], x[1]["avg_margin"]),
    reverse=True,
)

table_rows = []
for i, (name, res) in enumerate(sorted_results, 1):
    table_rows.append([
        i,
        name,
        f"{res['correct']}/{res['total']}",
        f"{res['accuracy']*100:.1f}%",
        f"{res['avg_score']:.4f}",
        f"{res['avg_margin']:+.4f}",
    ])

print(tabulate(
    table_rows,
    headers=["Rank", "Model", "Correct", "Accuracy", "Avg Score", "Avg Margin"],
    tablefmt="rounded_outline",
))


# ===================================================================
# BẢNG CHI TIẾT (chỉ in top-3 của mỗi query x model)
# ===================================================================
print(f"\n\n{'=' * 75}")
print("  📄  BẢNG CHI TIẾT (top-3 mỗi query)")
print(f"{'=' * 75}")

df_detail = pd.DataFrame(detailed_data)

for model_name in loaded_models.keys():
    print(f"\n── {model_name} ──────────────────────────────────────────")
    df_m = df_detail[(df_detail["model"] == model_name) & (df_detail["rank"] <= 3)]
    for query_raw, _ in test_cases:
        df_q = df_m[df_m["query"] == query_raw].sort_values("rank")
        print(f"\n  Q: {query_raw}")
        for _, row in df_q.iterrows():
            marker = "★" if row["is_correct_doc"] else " "
            print(f"    {marker} #{int(row['rank'])}  [{row['score']:.4f}]  {row['document'][:65]}")


# ===================================================================
# XUẤT CSV
# ===================================================================
df_summary = pd.DataFrame([
    {
        "model":      name,
        "accuracy":   res["accuracy"],
        "avg_score":  res["avg_score"],
        "avg_margin": res["avg_margin"],
        "correct":    res["correct"],
        "total":      res["total"],
    }
    for name, res in results.items()
])

df_detail.to_csv("embedding_detail.csv",  index=False, encoding="utf-8-sig")
df_summary.to_csv("embedding_summary.csv", index=False, encoding="utf-8-sig")

print("\n\n💾 Đã lưu:")
print("  - embedding_detail.csv  (toàn bộ ranking từng query)")
print("  - embedding_summary.csv (tổng hợp theo model)")
print(f"\n✅ Xong! Tổng {len(test_cases)} queries × {len(loaded_models)} models × {len(noise_docs)+1} docs = {len(detailed_data)} dòng dữ liệu.")