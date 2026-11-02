import requests
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

# ================== CẤU HÌNH ==================

RASA_URL = "http://localhost:5005/webhooks/rest/webhook"

# Danh sách câu hỏi test (các câu cùng nghĩa / liên quan tới file đã học)
TEST_QUESTIONS = [
    "E-learning là gì?",
    "Học từ xa có cần học đúng giờ không?",
    "Sinh viên có được cung cấp tài liệu học tập không?",
    "Có được chuyển địa điểm thi khi thay đổi nơi ở không?",
    "Quy định về thi kết thúc học phần?",
    "Không đạt học phần thì phải làm sao?",
    "Điều kiện xét tốt nghiệp là gì?",
    "Có được học vượt để rút ngắn thời gian đào tạo không?",
    "Thủ tục xét miễn học phần như thế nào?",
    "Sinh viên tìm mẫu đơn ở đâu?"
]

sns.set_theme(style="whitegrid")

# ================== CLASS EVALUATOR ==================

class RasaRAGEvaluator:
    def __init__(self):
        self.results = []

    def ask_rasa(self, question):
        payload = {
            "sender": "rag_test_user",
            "message": question
        }

        try:
            response = requests.post(RASA_URL, json=payload, timeout=20)

            if response.status_code != 200:
                return None

            data = response.json()

            if not data:
                return ""

            # Ghép toàn bộ text bot trả về
            texts = [msg.get("text", "") for msg in data if "text" in msg]
            return " ".join(texts).strip()

        except Exception as e:
            print(f"⚠️ Lỗi gọi Rasa: {e}")
            return None

    def evaluate(self):
        print("\n--- BẮT ĐẦU TEST RASA RAG END-TO-END ---\n")

        for idx, question in enumerate(TEST_QUESTIONS, start=1):
            print(f"[{idx}] Hỏi: {question}")

            answer = self.ask_rasa(question)

            if answer is None:
                print("   ❌ Lỗi kết nối Rasa\n")
                self.results.append({
                    "question": question,
                    "answered": False,
                    "answer_text": None
                })
                continue

            if answer == "":
                print("   ❌ Rasa không trả lời (rỗng / fallback)\n")
                self.results.append({
                    "question": question,
                    "answered": False,
                    "answer_text": ""
                })
                continue

            print("   ✅ Rasa trả lời:")
            print("   ", answer[:200], "...\n")

            self.results.append({
                "question": question,
                "answered": True,
                "answer_text": answer
            })

        self.df = pd.DataFrame(self.results)

    # ================== BÁO CÁO ==================

    def print_report(self):
        total = len(self.df)
        answered_count = self.df["answered"].sum()

        print("\n" + "=" * 60)
        print("📊 BÁO CÁO ĐÁNH GIÁ RASA RAG (END-TO-END)")
        print("=" * 60)
        print(f"🔹 Tổng số câu hỏi test: {total}")
        print(f"🔹 Số câu Rasa trả lời được: {answered_count}/{total} ({answered_count/total*100:.1f}%)")
        print("-" * 60)

        not_answered = self.df[self.df["answered"] == False]
        if not not_answered.empty:
            print("📝 CÁC CÂU RASA KHÔNG TRẢ LỜI ĐƯỢC:")
            for q in not_answered["question"]:
                print(" -", q)
        else:
            print("✅ Rasa trả lời được tất cả câu hỏi.")

        print("=" * 60 + "\n")

    # ================== BIỂU ĐỒ ==================

    def generate_charts(self):
        plt.figure(figsize=(6, 6))
        counts = self.df["answered"].value_counts()

        plt.pie(
            [counts.get(True, 0), counts.get(False, 0)],
            labels=["Trả lời được", "Không trả lời được"],
            autopct="%1.1f%%",
            startangle=90
        )
        plt.title("Tỷ lệ Rasa trả lời được câu hỏi từ dữ liệu đã học")
        plt.tight_layout()
        plt.savefig("chart_rasa_answer_rate.png", dpi=300)
        plt.close()

        print("✅ Đã xuất: chart_rasa_answer_rate.png")


# ================== MAIN ==================

if __name__ == "__main__":
    evaluator = RasaRAGEvaluator()
    evaluator.evaluate()
    evaluator.print_report()
    evaluator.generate_charts()