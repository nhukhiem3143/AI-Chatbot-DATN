import os
from gtts import gTTS
from openai import OpenAI

# 1. Khởi tạo DeepSeek client (sử dụng base_url của DeepSeek)
client = OpenAI(
    api_key="sk-d1e753f23f2a469cb7d8f8f9832a305b",  # Thay bằng API Key thực tế của bạn
    base_url="https://api.deepseek.com",
)

# 2. Nội dung câu hỏi từ người dùng
user_message = (
    "Hãy giải thích ngắn gọn lập trình bất đồng bộ trong Python là gì?"
)

print(f"Đang gửi yêu cầu đến DeepSeek: '{user_message}'\n")

# 3. Gọi DeepSeek API lấy phản hồi (tắt stream=True để lấy trọn vẹn văn bản dễ xử lý TTS)
response = client.chat.completions.create(
    model="deepseek-chat",
    messages=[
        {
            "role": "system",
            "content": "Bạn là một trợ lý ảo thông minh, trả lời ngắn gọn, rõ ràng bằng tiếng Việt.",
        },
        {"role": "user", "content": user_message},
    ],
    temperature=0.3,
    max_tokens=1000,
)

ai_response_text = response.choices[0].message.content
print(f"--- Phản hồi từ DeepSeek ---\n{ai_response_text}\n")

# 4. Chuyển văn bản thành giọng nói bằng gTTS
print("Đang chuyển đổi văn bản thành giọng nói...")
tts = gTTS(text=ai_response_text, lang="vi", slow=False)

# 5. Lưu file âm thanh
output_file = "deepseek_response.mp3"
tts.save(output_file)
print(f"Đã lưu file âm thanh thành công tại: {output_file}")

# 6. Tự động mở/phát file âm thanh (Tùy chọn theo hệ điều hành)
# Trên Windows:
os.system(f"start {output_file}")
# Trên macOS dùng: os.system(f"afplay {output_file}")
# Trên Linux dùng: os.system(f"mpg123 {output_file}")