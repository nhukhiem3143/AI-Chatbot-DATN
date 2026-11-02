import os
import time
from langchain_chroma import Chroma
from langchain_huggingface import HuggingFaceEmbeddings

# ================== CẤU HÌNH ==================

DB_PATH = r"E:\AI_ChatBot\Chatbot_tnut\chatbot\chroma_db_store"  # SỬA ĐÚNG ĐƯỜNG DẪN
MODEL_EMBEDDING = "dangvantuan/vietnamese-embedding"

# Các câu hỏi mẫu – đúng kiểu user hỏi thật
TEST_QUESTIONS = [
    "E-learning là gì vậy thầy cô? Học online có lợi gì nhiều không?",
    "Học từ xa có phải điểm danh hay học đúng giờ cố định không ạ?",
    "Em xin slide bài giảng với tài liệu môn XYZ được không thầy?",
    "Em sắp chuyển từ Bắc vào Nam, có chuyển trạm thi được không ạ? Làm thủ tục thế nào?",
    "Làm đồ án tốt nghiệp sao cho hiệu quả nhất thầy cô ơi?",
    "Thi cuối môn thì thi ở những chỗ nào vậy ạ?",
    "Em có việc đột xuất không thi được, xin hoãn thi có được không?",
    "Môn thực tập với đồ án tốt nghiệp tính bao nhiêu tín chỉ? Có thay thế được không?",
    "Trượt môn thì phải học lại như thế nào ạ? Có tốn thêm tiền không?",
    "Bài luyện tập với kiểm tra thường xuyên quy định ra sao thầy?",
    "Gian lận thi cử thì bị phạt gì? Có bị đuổi học luôn không ạ?",
    "Điều kiện xét tốt nghiệp là gì vậy thầy cô?",
    "Học vượt để ra trường sớm được không? Giới hạn tín chỉ mỗi kỳ bao nhiêu?",
    "Lỡ không làm kịp kiểm tra thường xuyên thì xử lý sao ạ?",
    "Môn thực hành thí nghiệm có phải lên trường không? Chấm điểm thế nào?",
    "Thực tập tốt nghiệp cần điều kiện gì? Làm bao lâu ạ?",
    "Đăng ký học phần mỗi kỳ làm thế nào thầy cô hướng dẫn em với?",
    "Có chuyển ngành được không ạ? Điều kiện là gì?",
    "Học cùng lúc hai ngành có được không? Yêu cầu ra sao?",
    "Chuẩn đầu ra tiếng Anh với quốc phòng an ninh hiện nay thế nào ạ?",
    "Nhà trường có miễn học phần nào không? Thủ tục xét miễn ra sao?",
    "Làm sao để được miễn môn giáo dục quốc phòng an ninh vậy thầy?",
    "Các mẫu đơn xin chuyển trạm, hoãn thi lấy ở đâu ạ?",
    "Vừa đi làm vừa học từ xa thì cân bằng thời gian kiểu gì ạ?",
    "Hệ thống E-learning dùng được trên điện thoại không thầy?",
    "Buổi trao đổi trực tiếp với thầy cô có bắt buộc tham gia không?",
    "Tài liệu học có đầy đủ trên web chưa hay phải tự tìm thêm?",
    "Chuyển địa điểm thi thì gửi đơn cho ai và bao lâu có kết quả?",
    "Làm đồ án thì liên hệ thầy hướng dẫn thế nào cho sát nhất?",
    "Thi ở trạm Hà Nội với TP.HCM có giống nhau không ạ?",
    "Kiểm tra thường xuyên bị 0 điểm thì cứu được không thầy?",
    "Vi phạm quy chế thi bị trừ điểm hay hủy bài luôn ạ?",
    "Điểm trung bình tích lũy phải bao nhiêu để xét tốt nghiệp?",
    "Học vượt tối đa được bao nhiêu tín chỉ mỗi kỳ theo quy định?",
    "Không làm kiểm tra thường xuyên kỳ này thì kỳ sau có làm bù được không?",
    "Môn thực hành phải đến trường hay cơ sở nào? Báo cáo chiếm bao nhiêu %?",
    "Em tự tìm chỗ thực tập tốt nghiệp thì có được chấp nhận không ạ?",
    "Đăng ký học phần rồi muốn rút thì làm sao? Có mất phí không?",
    "Học lại môn trượt thì tính điểm mới hay giữ điểm cũ?",
    "Môn đạt C+ có được học cải thiện để kéo điểm lên không?",
    "Chuyển ngành trong cùng khóa thì cần điều kiện gì thầy?",
    "Học song song hai ngành thì thời gian tối đa là bao lâu ạ?",
    "Học song song mà ngành chính điểm thấp thì có bị dừng ngành kia không?",
    "Có miễn được môn Nhập môn Internet & E-learning không ạ?",
    "Ngành Ngôn ngữ Anh có miễn mấy môn tiếng Trung không thầy?",
    "Chuẩn đầu ra ngoại ngữ để tốt nghiệp áp dụng theo thông tư nào?",
    "Không đủ điều kiện tốt nghiệp thì còn bao lâu để hoàn thành ạ?",
    "Vừa làm full-time vừa học thì quản lý thời gian hiệu quả kiểu gì?",
    "Bị kỷ luật cảnh cáo thì hạng tốt nghiệp có bị hạ không ạ?",
    "Việc thi hết môn/kết thúc học phần nếu trường hợp không thể tham gia thi có được xin hoãn thi không?"
]

# ================== CHƯƠNG TRÌNH TEST ==================

def main():
    print("⏳ Đang nạp Embedding và Chroma DB...")

    embedding_model = HuggingFaceEmbeddings(model_name=MODEL_EMBEDDING)
    db = Chroma(persist_directory=DB_PATH, embedding_function=embedding_model)

    print(f"\n🚀 BẮT ĐẦU TEST {len(TEST_QUESTIONS)} CÂU HỎI\n")
    print(f"{'CÂU HỎI':<55} | {'THỜI GIAN'}")
    print("-" * 80)

    # Thống kê: với mỗi k, có bao nhiêu câu mà Top k đủ dùng
    stats = {
        "top1": 0,
        "top3": 0,
        "top5": 0,
        "top10": 0
    }

    for q in TEST_QUESTIONS:
        start = time.time()

        # Lấy Top 10 giống hệt check_db.py
        docs = db.similarity_search(q, k=10)

        duration = time.time() - start

        print(f"{q[:53]:<55} | {duration:.3f}s")

        # Với mỗi câu hỏi:
        # - Nếu có ít nhất 1 kết quả → Top1 OK
        # - Có ít nhất 3 kết quả → Top3 OK ...
        n = len(docs)

        if n >= 1: stats["top1"] += 1
        if n >= 3: stats["top3"] += 1
        if n >= 5: stats["top5"] += 1
        if n >= 10: stats["top10"] += 1

        # In thử 3 kết quả đầu để bạn quan sát chất lượng
        print("   🔹 Top 3 kết quả:")
        for i, doc in enumerate(docs[:3], start=1):
            preview = doc.page_content.replace("\n", " ")[:150]
            print(f"      [{i}] {preview}...")
        print()

    total = len(TEST_QUESTIONS)

    # ================== BÁO CÁO TỐI ƯU k ==================

    print("\n" + "=" * 50)
    print("📊 BÁO CÁO ĐỀ XUẤT GIÁ TRỊ k")
    print("=" * 50)

    print(f"🔹 Tổng số câu hỏi test: {total}")
    print(f"🔹 Tỷ lệ dùng được với k = 1 : {stats['top1']}/{total} ({stats['top1']/total*100:.1f}%)")
    print(f"🔹 Tỷ lệ dùng được với k = 3 : {stats['top3']}/{total} ({stats['top3']/total*100:.1f}%)")
    print(f"🔹 Tỷ lệ dùng được với k = 5 : {stats['top5']}/{total} ({stats['top5']/total*100:.1f}%)")
    print(f"🔹 Tỷ lệ dùng được với k =10 : {stats['top10']}/{total} ({stats['top10']/total*100:.1f}%)")

    print("\n💡 GỢI Ý CHỌN k:")

    if stats["top1"] / total >= 0.8:
        print(">> k = 1 hoặc k = 3 là ĐỦ. Có thể tối ưu tốc độ rất mạnh.")
    elif stats["top3"] / total >= 0.8:
        print(">> k = 3 là lựa chọn TỐT: cân bằng giữa tốc độ và độ chính xác.")
    elif stats["top5"] / total >= 0.8:
        print(">> k = 5 là an toàn. Không nên dùng k = 10.")
    else:
        print(">> Dữ liệu còn phân tán. Nên giữ k = 10 hoặc cải thiện cách chia chunk.")

    print("=" * 50)


if __name__ == "__main__":
    main()
