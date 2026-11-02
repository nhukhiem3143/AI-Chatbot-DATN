# 1. Chạy lẻ từng phần (từ thư mục gốc)
## Train thêm intent (sau khi thêm câu vào dataset/):
```bash
docker compose run --rm intent-train            # train lại, ghi đè models/intent_classifier.pkl
docker compose restart intent-service
```

##  Nạp thêm data RAG (sau khi sửa/thêm file trong input/):
```bash
docker compose run --rm rag-service             # chỉ embed file mới hoặc file đã đổi
docker compose restart ai-service
docker compose up -d --build
```



# 2. Test bằng CLI trước khi gọi qua FE

Bước 1: test riêng model intent, không cần server (nhanh nhất, dùng chính CLI có sẵn trong intent_classifier.py):

```bash
docker compose run --rm --no-deps intent-service python intent_classifier.py "cho mk xem tkb tuan nay" "điều kiện tốt nghiệp"
```
Bước 2: test các endpoint khi hệ thống đã chạy (trên máy bạn, chỉ cần Python, không cần cài thêm gì):

```bash
# chỉ xem intent phân loại thế nào (không tốn LLM)
python backend/ai-service/test_cli.py --intent-only -m "cho mk xem tkb tuan nay"
# hỏi 1 câu, có đầy đủ RAG + LLM
python backend/ai-service/test_cli.py -m "quy chế học lại là gì"
# giả lập đã đăng nhập (thử nhánh cá nhân / tư vấn)
python backend/ai-service/test_cli.py --login -m "xem điểm kỳ này"
# chat tương tác, nhớ lịch sử để thử câu nối tiếp "còn môn kia thì sao"
python backend/ai-service/test_cli.py
```

Trong chế độ tương tác: /clear xoá lịch sử, /login bật/tắt đăng nhập, /quit thoát.
Chạy hàng loạt: tạo file cau_hoi.txt (mỗi dòng một câu, dòng bắt đầu bằng # bị bỏ qua) rồi:

```bash
python backend/ai-service/test_cli.py --intent-only -f cau_hoi.txt
```
Cách này tiện để soát nhanh xem câu nào bị phân loại sai, rồi bổ sung vào dataset và train lại.
Chạy ngay trong container (không cần Python trên máy; cần build lại image để có file này):

```bash
docker compose exec ai-service python test_cli.py -m "học phí đóng khi nào"
```
Mỗi câu trả lời có dòng [intent=... | route=... | action=...] ở đầu để bạn biết nó đi nhánh nào. Nhánh sql hiện trả câu thông báo tạm vì chưa nối student_api.
Test thẳng bằng curl nếu muốn xem đúng thứ FE sẽ nhận:

```bash
curl -N -X POST http://localhost:8000/api/chat -H "Content-Type: application/json" \
  -d '{"message":"điều kiện tốt nghiệp là gì","logge
```
```