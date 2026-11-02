import os
import re
import time
# Cần cài thư viện: pip install python-docx pdfplumber unidecode
import pdfplumber
from docx import Document
from unidecode import unidecode

# ==============================================================================
# CẤU HÌNH
# ==============================================================================
INPUT_FOLDER = "./du_lieu_dau_vao"
OUTPUT_FOLDER = "./ket_qua_markdown"
MAX_CHUNK_LENGTH = 600


# ==============================================================================

class DocConverterV3:
    def __init__(self):
        # Chỉ bỏ những thứ thực sự là rác
        self.ignore_patterns = [
            r"^mục lục", r"^mục lục",
            r"^trang\s*\d+$", r"^\d+$", r"\.{5,}",
            r"^table of contents"
        ]

        # Quy tắc sinh KEY
        self.header_rules = {
            "faq": [r"^câu hỏi", r"\?$", r"^\d+\.\s+.*(\?)$"],
            "qc": [r"^điều\s+\d+", r"^chương\s+[ivx0-9]+", r"^phụ lục", r"^phần\s+[ivx0-9]+"],
            "info": [r"^giới thiệu", r"^thông tin"]
        }

    def _clean_text(self, text):
        if not text: return ""
        return re.sub(r'\s+', ' ', text).strip()

    def _generate_smart_key(self, text):
        text_clean = self._clean_text(text).lower()
        prefix = "info"

        # Ưu tiên check QC/FAQ
        for p, patterns in self.header_rules.items():
            for pattern in patterns:
                if re.search(pattern, text_clean):
                    prefix = p
                    break

        # Nếu là Document Header (Viết hoa to, tên trường...) -> doc
        if prefix == "info" and (len(text) > 50 or "trường" in text_clean or "quy chế" in text_clean):
            prefix = "doc"

        slug = unidecode(text_clean)
        slug = re.sub(r'[^a-z0-9]+', '_', slug).strip('_')
        return f"{prefix}_{slug[:60]}"

    def _is_ignored(self, text):
        if not text: return True
        text_lower = text.lower().strip()
        text_no_accent = unidecode(text_lower)
        for pattern in self.ignore_patterns:
            if re.match(pattern, text_lower) or re.match(pattern, text_no_accent):
                return True
        return False

    def _split_long_text(self, key, title, content):
        """Cắt nhỏ nội dung nhưng giữ nguyên tiêu đề"""
        content = content.strip()
        if not content: return ""

        # Quyết định level của tiêu đề dựa vào từ khóa
        title_lower = title.lower()
        if title_lower.startswith("chương") or title_lower.startswith("phần") or title_lower.startswith("phụ lục"):
            md_level = "##"  # Level 2 cho Chương/Phần
        else:
            md_level = "####"  # Level 4 cho Điều/Mục con

        if len(content) <= MAX_CHUNK_LENGTH:
            return f"\n# KEY: {key}\n{md_level} {title}\n{content}\n"

        chunks = []
        # Regex Negative Lookbehind: Không cắt số thứ tự 1. 2.
        sentences = re.split(r'(?<!\d)(?<=[.!?])\s+', content)

        current_chunk = ""
        sub_idx = 1
        for s in sentences:
            if len(current_chunk) + len(s) < MAX_CHUNK_LENGTH:
                current_chunk += s + " "
            else:
                new_key = f"{key}_p{sub_idx}"
                new_title = f"{title} (Phần {sub_idx})"
                chunks.append(f"\n# KEY: {new_key}\n{md_level} {new_title}\n{current_chunk.strip()}")
                current_chunk = s + " "
                sub_idx += 1

        if current_chunk:
            new_key = f"{key}_p{sub_idx}"
            new_title = f"{title} (Phần {sub_idx})"
            chunks.append(f"\n# KEY: {new_key}\n{md_level} {new_title}\n{current_chunk.strip()}")

        return "\n".join(chunks)

    def convert_docx(self, file_path):
        doc = Document(file_path)
        md_output = []
        filename_base = os.path.basename(file_path).split('.')[0]

        # --- BƯỚC 1: TẠO ROOT KEY CHO FILE ---
        # Tự động tạo KEY tổng: DOCUMENT_TEN_FILE_VIET_HOA
        root_key = f"DOCUMENT_{unidecode(filename_base).upper().replace(' ', '_')}"
        md_output.append(f"# KEY: {root_key}\n")

        # --- BƯỚC 2: QUÉT NỘI DUNG ---
        header_buffer = []  # Chứa các dòng đầu (Tên trường, Quyết định...)
        is_past_header = False  # Cờ đánh dấu đã qua phần đầu chưa

        paragraphs = [p for p in doc.paragraphs if not self._is_ignored(p.text)]
        i = 0
        while i < len(paragraphs):
            para = paragraphs[i]
            text = self._clean_text(para.text)

            # Logic nhận diện Heading
            is_bold = False
            if para.runs: is_bold = all(run.bold for run in para.runs)

            # Điều kiện là Tiêu đề chính (Chương, Điều, Phần)
            text_lower = text.lower()
            is_main_heading = text_lower.startswith(("chương ", "điều ", "phần ", "phụ lục "))

            # --- XỬ LÝ PHẦN ĐẦU (HEADER) ---
            if not is_past_header:
                # Nếu chưa gặp "Chương/Điều" -> Vẫn là phần Header (Tên trường, QĐ...)
                if not is_main_heading:
                    # In đậm tên trường hoặc tên quy chế
                    if len(text) < 150 and (text.isupper() or is_bold):
                        header_buffer.append(f"# {text}")
                    else:
                        header_buffer.append(text)
                    i += 1
                    continue
                else:
                    # Đã gặp "Chương I" hoặc "Điều 1" -> Kết thúc phần Header
                    if header_buffer:
                        md_output.append("\n".join(header_buffer) + "\n")
                    is_past_header = True

            # --- XỬ LÝ PHẦN THÂN (BODY) ---
            # Logic gộp tiêu đề: "CHƯƠNG I" + "QUY ĐỊNH CHUNG" -> "CHƯƠNG I: QUY ĐỊNH CHUNG"
            current_title = text
            current_content = []

            # Kiểm tra xem dòng tiếp theo có phải là tên chương không (Viết hoa, ngắn)
            if text_lower.startswith(("chương ", "phần ", "phụ lục ")):
                if i + 1 < len(paragraphs):
                    next_text = self._clean_text(paragraphs[i + 1].text)
                    # Nếu dòng sau viết hoa và ngắn -> Gộp luôn
                    if next_text.isupper() and len(next_text) < 100 and not next_text.startswith("ĐIỀU"):
                        current_title = f"{text}: {next_text}"
                        i += 1  # Bỏ qua dòng tiếp theo vì đã gộp rồi

            # Thu thập nội dung của mục này (cho đến khi gặp mục mới)
            j = i + 1
            while j < len(paragraphs):
                sub_text = self._clean_text(paragraphs[j].text)
                sub_lower = sub_text.lower()

                # Nếu gặp Heading mới -> Dừng thu thập
                is_sub_heading = sub_lower.startswith(("chương ", "điều ", "phần ", "phụ lục ")) or \
                                 ('heading' in paragraphs[j].style.name.lower()) or \
                                 (paragraphs[j].runs and all(r.bold for r in paragraphs[j].runs) and len(
                                     sub_text) < 100 and len(sub_text) > 3)

                if is_sub_heading:
                    break

                # Xử lý format nội dung (Bold, List)
                processed_sub = sub_text
                # (Có thể thêm logic giữ bold ở đây nếu cần)

                if paragraphs[j]._element.pPr is not None and paragraphs[j]._element.pPr.numPr is not None:
                    current_content.append(f"- {processed_sub}")
                else:
                    current_content.append(processed_sub)
                j += 1

            # Lưu Block này
            key = self._generate_smart_key(current_title)
            chunk_content = "\n".join(current_content)

            # Nếu chỉ có tiêu đề mà không có nội dung (ví dụ Chương I rỗng) -> Vẫn in tiêu đề
            if not chunk_content:
                md_level = "##" if text_lower.startswith(("chương", "phần", "phụ lục")) else "####"
                md_output.append(f"\n# KEY: {key}\n{md_level} {current_title}\n")
            else:
                md_output.append(self._split_long_text(key, current_title, chunk_content))

            # Nhảy cóc đến đoạn tiếp theo
            i = j

        return "\n".join(md_output)

    def process_file(self, input_path, output_folder):
        ext = input_path.split('.')[-1].lower()
        if ext == 'docx':
            content = self.convert_docx(input_path)
        # (PDF logic tương tự nhưng đơn giản hơn, ở đây tập trung DOCX theo yêu cầu)
        else:
            return False, "Hiện tại bản V3.3 ưu tiên tối ưu DOCX."

        output_path = os.path.join(output_folder, os.path.basename(input_path).rsplit('.', 1)[0] + ".md")
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(content)
        return True, output_path


if __name__ == "__main__":
    if not os.path.exists(INPUT_FOLDER): os.makedirs(INPUT_FOLDER)
    if not os.path.exists(OUTPUT_FOLDER): os.makedirs(OUTPUT_FOLDER)
    files = [f for f in os.listdir(INPUT_FOLDER) if f.lower().endswith('.docx')]

    print(f"🚀 Bắt đầu xử lý {len(files)} file DOCX (Mode: Giữ Header & Gộp Chương)...")
    converter = DocConverterV3()
    for filename in files:
        print(f"⚙️ {filename}...", end=" ")
        try:
            success, out_path = converter.process_file(os.path.join(INPUT_FOLDER, filename), OUTPUT_FOLDER)
            print(f"✅ Xong" if success else f"❌ Lỗi")
        except Exception as e:
            print(f"❌ {e}")