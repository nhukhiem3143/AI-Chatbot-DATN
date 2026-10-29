import os
import re
from docx import Document
from unidecode import unidecode

# ==============================================================================
# CẤU HÌNH
# ==============================================================================
INPUT_FOLDER = "./du_lieu_dau_vao"
OUTPUT_FOLDER = "./output"
MAX_CHUNK_LENGTH = 800


class DocConverterV3:
    def __init__(self):
        # Các mẫu text rác cần bỏ
        self.ignore_patterns = [
            r"^mục lục", r"^mục lục",
            r"^trang\s*\d+$", r"^\d+$", r"\.{5,}",
            r"^table of contents"
        ]

        # Quy tắc sinh KEY (Prefix)
        self.header_rules = {
            "faq": [r"^câu hỏi", r"\?$", r"^\d+\.\s+.*(\?)$"],
            "qc": [r"^điều\s+\d+", r"^chương\s+[ivx0-9]+", r"^phụ lục", r"^phần\s+[ivx0-9]+"],
            "info": [r"^giới thiệu", r"^thông tin", r"^sứ mạng", r"^tầm nhìn"]
        }

    def _clean_text(self, text):
        if not text: return ""
        return re.sub(r'\s+', ' ', text).strip()

    def _generate_smart_key(self, text):
        text_clean = self._clean_text(text).lower()
        prefix = "info"

        for p, patterns in self.header_rules.items():
            for pattern in patterns:
                if re.search(pattern, text_clean):
                    prefix = p
                    break

        if prefix == "info" and (len(text) > 50 or "trường" in text_clean or "quy chế" in text_clean):
            prefix = "doc"

        # --- [SỬA ĐỔI] Tối ưu Key ngắn gọn ---
        # 1. Loại bỏ số thứ tự đầu dòng (VD: "1. E-learning..." -> "E-learning...")
        # Regex bắt: Số (1.), La mã (I.), Chữ cái (A.) + dấu chấm + khoảng trắng
        text_core = re.sub(r'^(\d+|[ivx]+|[a-z])\.\s+', '', text_clean)

        slug = unidecode(text_core)
        slug = re.sub(r'[^a-z0-9]+', '_', slug).strip('_')

        # 2. Giới hạn độ dài ngắn hơn (40 ký tự thay vì 60)
        return f"{prefix}_{slug[:40]}"

    def _is_ignored(self, text):
        if not text: return True
        text_lower = text.lower().strip()
        text_no_accent = unidecode(text_lower)
        for pattern in self.ignore_patterns:
            if re.match(pattern, text_lower) or re.match(pattern, text_no_accent):
                return True
        return False

    def _get_level(self, text):
        """Hàm xác định Level của dấu thăng (#) dựa vào nội dung"""
        t = text.lower().strip()

        # Level 2 (##): Chương, Phần, Phụ lục, hoặc mục lớn A. B. C.
        if t.startswith(("chương ", "phần ", "phụ lục ")):
            return "##"
        if re.match(r"^[a-z]\.\s+", t):  # Bắt A. B. C.
            return "##"

        # Level 3 (###): Số La Mã (I., II., III.)
        if re.match(r"^[ivx]+\.\s+", t):
            return "###"

        # Level 4 (####): Câu hỏi (1., 2.), Điều khoản
        if t.startswith(("điều ", "câu hỏi")) or re.match(r"^\d+\.\s+", t):
            return "####"

        # Mặc định nếu không nhận diện được thì để level 3 (an toàn)
        return "###"

    def _split_long_text(self, key, title, content):
        content = content.strip()
        if not content: return ""

        # Tự động chọn level header (##, ###, ####)
        md_level = self._get_level(title)

        if len(content) <= MAX_CHUNK_LENGTH:
            return f"\n# KEY: {key}\n{md_level} {title}\n{content}\n"

        chunks = []
        sentences = re.split(r'(?<!\d)(?<=[.!?])\s+', content)

        current_chunk = ""
        sub_idx = 1

        for s in sentences:
            if len(current_chunk) + len(s) < MAX_CHUNK_LENGTH:
                current_chunk += s + " "
            else:
                new_key = f"{key}_p{sub_idx}"
                new_title = f"{title} ({sub_idx})"
                chunks.append(f"\n# KEY: {new_key}\n{md_level} {new_title}\n{current_chunk.strip()}")
                current_chunk = s + " "
                sub_idx += 1

        if current_chunk:
            new_key = f"{key}_p{sub_idx}"
            new_title = f"{title} ({sub_idx})"
            chunks.append(f"\n# KEY: {new_key}\n{md_level} {new_title}\n{current_chunk.strip()}")

        return "\n".join(chunks)

    def convert_docx(self, file_path):
        doc = Document(file_path)
        md_output = []
        filename_base = os.path.basename(file_path).split('.')[0]

        root_key = f"DOCUMENT_{unidecode(filename_base).upper().replace(' ', '_')}"
        md_output.append(f"# KEY: {root_key}\n")

        current_title = "THÔNG TIN VĂN BẢN"
        current_content = []

        def flush_block():
            nonlocal current_title, current_content
            if not current_content and len(current_title) > 50: return

            if current_content:
                if current_title == "THÔNG TIN VĂN BẢN":
                    chunk_text = "\n".join(current_content)
                    md_output.append(f"## {current_title}\n{chunk_text}\n")
                else:
                    key = self._generate_smart_key(current_title)
                    chunk_text = "\n".join(current_content)
                    md_output.append(self._split_long_text(key, current_title, chunk_text))

            current_content = []

        paragraphs = [p for p in doc.paragraphs if not self._is_ignored(p.text)]

        i = 0
        while i < len(paragraphs):
            para = paragraphs[i]
            text = self._clean_text(para.text)

            # 1. NHẬN DIỆN TIÊU ĐỀ
            is_bold = (para.runs and all(r.bold for r in para.runs))
            text_lower = text.lower()

            # Logic nhận diện tiêu đề chặt chẽ
            is_structure = text_lower.startswith(("chương ", "điều ", "phần ", "phụ lục ", "bài ", "mục ", "b."))

            # Nhận diện thêm số thứ tự câu hỏi (1. 2. 3.) hoặc A. B. C. hoặc I. II.
            is_list_header = re.match(r"^(\d+|[ivx]+|[a-z])\.\s+", text_lower)

            is_style = 'heading' in para.style.name.lower()
            # In đậm, ngắn, không kết thúc bằng dấu hai chấm
            is_short_bold = is_bold and 3 < len(text) < 150 and not text.endswith(":")

            is_heading = (len(text) < 200) and (is_structure or is_style or is_short_bold or is_list_header)

            if is_heading:
                # GỘP TIÊU ĐỀ (VD: Chương I + Tên chương)
                full_title = text
                if text_lower.startswith(("chương ", "phần ", "phụ lục ")):
                    if i + 1 < len(paragraphs):
                        next_text = self._clean_text(paragraphs[i + 1].text)
                        if len(next_text) < 100 and next_text.isupper() and not next_text.startswith("ĐIỀU"):
                            full_title = f"{text}: {next_text}"
                            i += 1

                flush_block()
                current_title = full_title

            else:
                # NỘI DUNG
                if para._element.pPr is not None and para._element.pPr.numPr is not None:
                    current_content.append(f"- {text}")
                else:
                    current_content.append(text)

            i += 1

        flush_block()
        return "\n".join(md_output)

    def process_file(self, input_path, output_folder):
        ext = input_path.split('.')[-1].lower()
        if ext == 'docx':
            content = self.convert_docx(input_path)
        else:
            return False, "Chỉ hỗ trợ DOCX"

        if not os.path.exists(output_folder):
            os.makedirs(output_folder)

        output_path = os.path.join(output_folder, os.path.basename(input_path).rsplit('.', 1)[0] + ".md")
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(content)
        return True, output_path


if __name__ == "__main__":
    if not os.path.exists(INPUT_FOLDER): os.makedirs(INPUT_FOLDER)
    if not os.path.exists(OUTPUT_FOLDER): os.makedirs(OUTPUT_FOLDER)

    files = [f for f in os.listdir(INPUT_FOLDER) if f.lower().endswith('.docx')]

    print(f"🚀 Bắt đầu xử lý {len(files)} file DOCX (Key ngắn gọn)...")
    converter = DocConverterV3()
    for filename in files:
        print(f"⚙️ {filename}...", end=" ")
        try:
            success, out_path = converter.process_file(os.path.join(INPUT_FOLDER, filename), OUTPUT_FOLDER)
            print(f"✅ Xong" if success else f"❌ Lỗi")
        except Exception as e:
            print(f"❌ {e}")