# Chatbot tư vấn học tập – Bộ nhận diện intent

Nhận diện **ý định (intent)** của câu hỏi sinh viên bằng **TF-IDF + bộ phân loại** (Naive Bayes / Logistic Regression / SVM),
rồi **định tuyến (route)** câu hỏi tới đúng nhánh xử lý: tra cứu SQL, RAG quy chế, tư vấn LLM, xã giao, từ chối...

> Trạng thái: phần **nhận diện intent + định tuyến đã xong và chạy được**.
> Phần **tra cứu SQL** và **RAG (file .md)** chưa làm, nối vào sau (xem mục 6).

---

## 1. Cài đặt và chạy nhanh

```bash
pip install -r requirements.txt

python train.py                             # 1. train, chọn tổ hợp tốt nhất theo valid  -> models/intent_classifier.pkl
python evaluate.py --split valid --tune     # 2. chọn ngưỡng tin cậy trên valid           -> config/settings.json
python test_model.py                        # 3. thử model với câu mới (kiểm tra bằng mắt)
python evaluate.py --split test             # 4. số liệu cuối cho báo cáo (chỉ chạy MỘT lần)
```

Thử một câu / gõ tương tác:

```bash
python test_model.py --text "cho mk xem tkb tuan nay" --logged-in
python test_model.py --interactive --logged-in
```

Sau khi sửa dữ liệu (`tools/seed_sentences.py`) hoặc viết tắt (`config/abbreviations.json`):

```bash
python tools/gen_dataset.py && python train.py && python evaluate.py --split valid --tune
```

Kết quả hiện tại: accuracy ≈ 90% (valid 89,5%, test 90,6%); model chọn: TF-IDF từ + ký tự, Logistic Regression.
Câu mẫu do sinh tự động nên **cần bổ sung câu hỏi thật của sinh viên** trước khi dùng thật.

---

## 2. Bảng file: cần giữ / có thể bỏ

| Nhóm                            | File / thư mục                 | Công dụng                                                                                              | Khi nào dùng               | Có thể bỏ?                                 |
| ------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------ | -------------------------- | ------------------------------------------ |
| **A. Chạy thật (bắt buộc)**     | `intent_classifier.py`         | Class `IntentClassifier`: `predict()`, `route()`, `build_llm_messages()`. **Backend chỉ gọi file này** | Mỗi câu hỏi của người dùng | **Không**                                  |
|                                 | `preprocess.py`                | Tiền xử lý (thường, bỏ ký tự thừa, mở rộng viết tắt, bỏ dấu), dùng chung cho train và chạy thật        | Train + chạy thật          | **Không**                                  |
|                                 | `models/intent_classifier.pkl` | Model đã train (vectorizer + classifier trong một Pipeline)                                            | Chạy thật                  | **Không** (chạy lại `train.py` để tạo lại) |
|                                 | `config/settings.json`         | Ngưỡng tin cậy, ngưỡng top-1/top-2, số lượt lịch sử gửi LLM                                            | Chạy thật                  | **Không**                                  |
|                                 | `config/intents.json`          | Mỗi intent → `route`, `requires_login`, mô tả, nguồn dữ liệu (SQL/RAG)                                 | Chạy thật                  | **Không**                                  |
|                                 | `config/responses.json`        | Câu trả lời cố định (chào, cảm ơn, từ chối, yêu cầu đăng nhập, hỏi lại)                                | Chạy thật                  | **Không**                                  |
|                                 | `config/abbreviations.json`    | Từ điển viết tắt → dạng đầy đủ                                                                         | Train + chạy thật          | **Không**                                  |
|                                 | `requirements.txt`             | Thư viện                                                                                               | Cài môi trường             | Không                                      |
| **B. Huấn luyện lại (nên giữ)** | `train.py`                     | Thử các tổ hợp TF-IDF + NB/LR/SVM, chọn tốt nhất, lưu `.pkl`                                           | Khi có dữ liệu mới         | Giữ (không cần trên server chạy thật)      |
|                                 | `evaluate.py`                  | Accuracy/F1, confusion matrix, chọn ngưỡng, ghi `settings.json`                                        | Sau mỗi lần train          | Giữ (không cần trên server chạy thật)      |
|                                 | `dataset/train/*.csv`          | Câu mẫu huấn luyện, **tên file = nhãn intent**                                                         | `train.py`                 | Giữ                                        |
|                                 | `dataset/valid/*.csv`          | Câu mới để so sánh thuật toán, chọn ngưỡng                                                             | `train.py`, `evaluate.py`  | Giữ                                        |
|                                 | `dataset/test/*.csv`           | Câu mới, chỉ để lấy số liệu báo cáo cuối                                                               | `evaluate.py --split test` | Giữ                                        |
|                                 | `reports/*`                    | Confusion matrix, bảng so sánh thuật toán, phân tích ngưỡng                                            | Đưa vào báo cáo đồ án      | Giữ nếu cần báo cáo                        |
|                                 | `models/model_info.json`       | Ghi chú: tổ hợp thắng, số câu train                                                                    | Tham khảo                  | **Bỏ được**                                |
|                                 | `logs/unclear_queries.csv`     | Câu model không chắc (chuyển LLM) – chờ bạn gán nhãn                                                   | Chạy thật ghi ra           | Giữ để cải thiện dữ liệu                   |
|                                 | `__pycache__/`                 | Cache Python                                                                                           | –                          | **Bỏ được**                                |

**Gói tối thiểu để chạy thật trên server:** nhóm A (7 file/thư mục + `requirements.txt`).
**Gói để tiếp tục phát triển/train lại:** nhóm A + B.

> Lưu ý: file `.pkl` gắn với phiên bản scikit-learn lúc train. Server chạy thật phải dùng cùng phiên bản (hoặc train lại tại đó).

---

## 3. Luồng xử lý một câu hỏi

```
Người dùng gõ câu hỏi (+ lịch sử hội thoại + trạng thái đăng nhập)
        │
        ▼
preprocess.py ── thường, bỏ ký tự thừa, mở rộng viết tắt (abbreviations.json), bỏ dấu
        │
        ▼
models/intent_classifier.pkl ── top-1 / top-2 / top-3 kèm xác suất
        │
        ▼
route() (intent_classifier.py, đọc settings.json + intents.json)
        │
        ├─ câu rỗng / gõ bậy ........................... clarify       → "mình chưa hiểu, bạn nói rõ hơn?"
        │
        ├─ KHÔNG chắc (tin cậy < ngưỡng, top1≈top2, hoặc câu mơ hồ)
        │        └──────────────────────────────────── llm_fallback  → LLM + lịch sử + intent ứng viên
        │                                                              (và ghi logs/unclear_queries.csv)
        └─ chắc → theo `route` của intent trong intents.json:
                 personal   (tra_diem, tra_gpa, tra_lich_*, tra_hoc_phi, ...)
                                  chưa đăng nhập → ask_login ;  đã đăng nhập → sql      [TODO: nối SQL]
                 llm_rag    (tu_van_hoc_tap)       → llm_rag  (SQL + RAG + LLM)         [TODO: nối SQL + RAG]
                 rag        (rag_quy_che_*, rag_tuyen_sinh...) → rag (tìm trong .md)    [TODO: nối RAG]
                 smalltalk  (chao_hoi, cam_on, ...) → reply   (câu cố định responses.json)
                 refuse     (ngoai_pham_vi, tra_thong_tin_nguoi_khac) → refuse (từ chối)
```

`route()` trả về dict: `action`, `intent`, `confidence`, `top`, `reply` (nếu có câu cố định), `llm_context` (nếu chuyển LLM).

---

## 4. File cần cấu hình (và khi nào sửa)

| File                        | Sửa gì                                                                                                                                          | Khi nào                           | Sau khi sửa phải làm gì                                            |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------ |
| `config/settings.json`      | `confidence_threshold`, `margin_threshold`: nâng lên → chính xác hơn nhưng nhiều câu chuyển LLM hơn; `history_turns`: số lượt hội thoại gửi LLM | Tinh chỉnh độ nhạy                | Không cần train lại. `evaluate.py --tune` tự ghi giá trị đề xuất   |
| `config/responses.json`     | Câu chào, từ chối, yêu cầu đăng nhập, nhãn intent dùng khi hỏi lại                                                                              | Đổi giọng điệu chatbot            | Không cần train lại                                                |
| `config/abbreviations.json` | Thêm viết tắt (`"tkb": "thời khóa biểu"`), khóa bắt đầu bằng `_` là ghi chú                                                                     | Gặp viết tắt mới                  | Chạy lại `gen_dataset.py` → `train.py`                             |
| `tools/seed_sentences.py`   | Thêm câu vào `hand`, mẫu câu vào `tpl`, giá trị vào `SLOTS`, thêm intent mới vào `INTENTS`                                                      | Muốn thêm/sửa dữ liệu hoặc intent | `gen_dataset.py` → `train.py` → `evaluate.py --split valid --tune` |
| `config/intents.json`       | **Không sửa tay**: do `gen_dataset.py` sinh từ `seed_sentences.py` (route, requires_login, source)                                              | –                                 | Sửa ở `seed_sentences.py` rồi sinh lại                             |
| `logs/unclear_queries.csv`  | Điền cột `label_to_fill` cho câu thật                                                                                                           | Định kỳ                           | Đưa câu đã gán nhãn vào `hand` của intent tương ứng                |

Thêm một **intent mới**: thêm khối mới vào `INTENTS` trong `seed_sentences.py` (đặt `route`, `login`, `hand`...), thêm nhãn vào `intent_labels` trong `responses.json` (nếu là smalltalk/refuse thì thêm khóa câu trả lời và ghi tên khóa vào `source`), rồi sinh lại và train lại.

---

## 5. Danh sách intent (21)

| Route                                    | Intent                                                                                                                         | Nguồn dữ liệu (theo `intents.json`)                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| personal (SQL, cần đăng nhập)            | `tra_diem`, `tra_gpa`, `tra_lich_hoc`, `tra_lich_thi`, `tra_hoc_phi`, `tra_thong_tin_sv`, `tra_tin_chi`, `tra_canh_bao_hoc_vu` | Bảng SQL gợi ý trong trường `source`                                             |
| llm_rag (SQL + RAG + LLM, cần đăng nhập) | `tu_van_hoc_tap`                                                                                                               | SQL của sinh viên + file quy chế `.md`                                           |
| rag (file .md)                           | `rag_quy_che_dao_tao`, `rag_tot_nghiep`, `rag_hoc_bong_ky_luat`, `rag_tuyen_sinh`                                              | `quy_che_dao_tao.md`, `quy_che_tot_nghiep.md`, `hoc_bong.md`, `tuyen_sinh.md`... |
| smalltalk                                | `chao_hoi`, `cam_on`, `tam_biet`, `hoi_ve_bot`, `tam_su_buon`                                                                  | `responses.json`                                                                 |
| refuse                                   | `ngoai_pham_vi`, `tra_thong_tin_nguoi_khac`                                                                                    | `responses.json`                                                                 |
| (mơ hồ → LLM)                            | `mo_ho`                                                                                                                        | LLM + lịch sử                                                                    |

---

## 6. Tích hợp SQL và RAG (làm sau)

Điểm nối duy nhất là chỗ backend nhận kết quả của `route()`:

```python
from intent_classifier import IntentClassifier
clf = IntentClassifier()

def handle(text, session, history):
    out = clf.route(text, logged_in=session.logged_in, history=history)
    a = out["action"]

    if a in ("reply", "refuse", "ask_login", "clarify"):
        return out["reply"]                                    # đã có sẵn câu trả lời

    if a == "sql":                                             # TODO: tra cứu SQL
        rows = run_sql(out["intent"], student_id=session.student_id)
        return format_answer(out["intent"], rows)

    if a == "rag":                                             # TODO: RAG trên file .md
        chunks = retrieve(text, source=out["intent"])
        return llm_answer(text, chunks, history)

    if a == "llm_rag":                                         # TODO: SQL + RAG + LLM
        rows = run_sql_profile(student_id=session.student_id)
        chunks = retrieve(text, source="quy_che")
        return llm_answer(text, chunks, history, extra=rows)

    if a == "llm_fallback":                                    # không chắc → LLM xử lý
        messages = clf.build_llm_messages(out)
        return call_llm(messages)
```

Việc cần làm khi tích hợp:

| Việc                   | Gợi ý                                                                                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| **SQL**                | Mỗi intent `personal` ứng với một truy vấn có sẵn (câu SQL viết cố định, **tham số hóa**). Trường `source` trong `intents.json` gợi ý bảng cần dùng. Tham số `slot` (tên môn, học kỳ) trích từ câu hỏi bằng luật/regex hoặc để LLM trích                     |
| **Bảo mật SQL**        | **Luôn lấy mã sinh viên từ phiên đăng nhập, không bao giờ từ nội dung câu hỏi.** Không cho LLM tự sinh SQL tự do. Dùng tài khoản DB chỉ đọc                                                                                                                  |
| **RAG**                | Chia file `.md` theo tiêu đề/điều khoản, tạo embedding hoặc TF-IDF để tìm đoạn liên quan; mỗi intent `rag_*` có thể giới hạn trong file `.md` tương ứng. Trả lời kèm tên điều/khoản làm nguồn                                                                |
| **LLM**                | Hàm `call_llm()` / `llm_answer()` tự viết (cần API key). `build_llm_messages()` đã ghép sẵn prompt cho nhánh `llm_fallback`                                                                                                                                  |
| **Lịch sử**            | Backend lưu lịch sử mỗi phiên, truyền vào `history=[{"role": "user"                                                                                                                                                                                          | "assistant", "content": "..."}]` |
| **`tam_su_buon`**      | Nên thêm luật từ khóa an toàn riêng cho câu nghiêm trọng (TF-IDF không đủ tin cậy cho tình huống này)                                                                                                                                                        |
| **Câu chắc nhưng sai** | Câu bị nhận **sai với độ tin cậy cao** thì không vào LLM (ví dụ "học phí của em gái mình" có thể ra `tra_hoc_phi`). Cách chữa: thêm dữ liệu hai cặp hay lẫn (hỏi người khác ↔ tra cứu cá nhân, quy chế ↔ tra cứu tín chỉ) và luôn dùng mã sinh viên từ phiên |

---

## 7. Cấu trúc thư mục

```
intent_project/
├── intent_classifier.py     # [A] backend gọi: route()
├── preprocess.py            # [A] tiền xử lý dùng chung
├── train.py                 # [B] huấn luyện
├── evaluate.py              # [B] đánh giá + chọn ngưỡng
├── test_model.py            # [C] chỉ để kiểm thử
├── requirements.txt
├── config/                  # [A] cấu hình chạy thật
│   ├── settings.json  intents.json  responses.json  abbreviations.json
├── models/intent_classifier.pkl   # [A] model đã train
├── dataset/{train,valid,test}/*.csv   # [B] dữ liệu, tên file = nhãn
├── tools/seed_sentences.py  gen_dataset.py   # [B] sinh dữ liệu
├── reports/                 # [D] số liệu, hình cho báo cáo
```

Ghi chú nhỏ: các file CSV ghi bằng `utf-8-sig` để Excel mở không lỗi font; code đọc bằng `encoding="utf-8-sig"`.
