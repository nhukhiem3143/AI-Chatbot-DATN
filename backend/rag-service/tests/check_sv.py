import requests
import json

# Cấu hình địa chỉ các Server
NODE_URL = "http://localhost:3000/api/chatbot/student/HN231510604001/full"
FLASK_URL = "http://localhost:8000/api/chat"

def test_full_flow(ma_sv):
    print(f"🚀 ĐANG KIỂM TRA HỆ THỐNG VỚI MÃ SV: {ma_sv}\n")

    # --- BƯỚC 1: KIỂM TRA KẾT NỐI NODE.JS ---
    print("--- Bước 1: Kiểm tra dữ liệu từ Node.js (Port 3000) ---")
    try:
        res_node = requests.get(NODE_URL, timeout=5)
        if res_node.status_code == 200:
            data = res_node.json()
            print("✅ Kết nối Node.js thành công!")
            # In ra thông tin quan trọng nhất mà AI sẽ nhận được
            sv_info = data['data']['details']
            print(f"👉 Tên sinh viên tìm thấy: {sv_info.get('ho_ten')}")
            print(f"👉 Ngành: {sv_info.get('ten_nganh')}")
        else:
            print(f"❌ Lỗi Node.js: {res_node.status_code}")
    except Exception as e:
        print(f"❌ Không thể kết nối Node.js: {e}")

    print("\n" + "="*50 + "\n")

    # --- BƯỚC 2: KIỂM TRA PHẢN HỒI CỦA AI ---
    print("--- Bước 2: Kiểm tra phản hồi của Chatbot AI (Port 8000) ---")
    payload = {
        "question": f"Tôi là sinh viên {ma_sv}, hãy cho biết tình trạng nợ môn của tôi và tư vấn hướng xử lý.",
        "ma_sv": ma_sv
    }
    
    try:
        # Gửi yêu cầu chat (Không stream để dễ đọc log test)
        response = requests.post(FLASK_URL, json=payload, timeout=30)
        
        if response.status_code == 200:
            print("✅ AI đã phản hồi thành công!\n")
            print("🤖 NỘI DUNG BOT TRẢ LỜI:")
            print("-" * 30)
            print(response.text)
            print("-" * 30)
        else:
            print(f"❌ Lỗi AI Server: {response.status_code}")
            print(response.text)
            
    except Exception as e:
        print(f"❌ Không thể kết nối Flask API: {e}")

if __name__ == "__main__":
    # Thay mã sinh viên bạn muốn test vào đây
    test_full_flow("HN231510604001")