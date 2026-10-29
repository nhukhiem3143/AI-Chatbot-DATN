import os
import hashlib
# from langchain_chroma import Chroma
from langchain_community.vectorstores import Chroma
from langchain_core.documents import Document
from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter
from sentence_transformers import SentenceTransformer
from langchain_core.embeddings import Embeddings
from typing import List
from dotenv import load_dotenv


load_dotenv()

# --- CẤU HÌNH ---
DATA_INPUT      = os.getenv("DATA_INPUT", "./input")
DB_OUTPUT_PATH  = os.getenv("CHROMA_DB_PATH", "./chroma-db")
MODEL_EMBEDDING = os.getenv("MODEL_EMBEDDING", "BAAI/bge-m3")


# --- WRAPPER để tương thích với LangChain ---
class SentenceTransformerEmbeddings(Embeddings):
    def __init__(self, model_name: str, device: str = "cuda"):
        # Cố gắng tải model local trước, nếu không có mới dùng HuggingFace
        model_path = MODEL_EMBEDDING
        if not os.path.exists(model_path):
            print("⚠️ Không tìm thấy local model → dùng HuggingFace")
        self.model = SentenceTransformer(model_name, device=device, trust_remote_code=True)
        self.device = device
        print(f" LOG: Đã tải model '{model_name}' trên thiết bị: {device}")

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        try:
            embeddings = self.model.encode(
                texts,
                batch_size=16,
                show_progress_bar=True,
                normalize_embeddings=True,
                convert_to_numpy=True
            )
            return embeddings.tolist()
        except RuntimeError as e:
            if "out of memory" in str(e):
                print(" LOG: GPU hết bộ nhớ! Đang thử lại với CPU...")
                self.model.to("cpu")
                return self.embed_documents(texts)
            raise e

    def embed_query(self, text: str) -> List[float]:
        embedding = self.model.encode(
            text,
            normalize_embeddings=True,
            convert_to_numpy=True
        )
        return embedding.tolist()


def get_file_hash(file_path: str) -> str:
    hasher = hashlib.md5()
    with open(file_path, 'rb') as f:
        hasher.update(f.read())
    return hasher.hexdigest()

def process_and_update_file(filename: str, db, embedding_model):
    file_path = os.path.join(DATA_INPUT, filename)
    if not os.path.exists(file_path): return False

    current_hash = get_file_hash(file_path)

    # 1. DỌN DẸP DỮ LIỆU CŨ
    updated_keys = []  # thu thập KEY bị thay đổi để xoá cache sau
    try:
        res = db.get(where={"source": filename})
        if res and res.get("ids") and len(res["ids"]) > 0:
            old_hash = res["metadatas"][0].get("file_hash", "")
            if current_hash == old_hash:
                print(f" LOG: {filename} nội dung không đổi. Bỏ qua.")
                return True
            # Thu thập tất cả KEY cũ của file này trước khi xoá
            updated_keys = list({
                m.get("Key") for m in res["metadatas"] if m.get("Key")
            })
            print(f" LOG: Phát hiện thay đổi. Đang xóa {len(res['ids'])} đoạn cũ...")
            db.delete(ids=res["ids"])
    except Exception as e:
        print(f" LOG Cảnh báo dọn dẹp: {e}")

    # 2. XỬ LÝ FILE MARKDOWN
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            file_content = f.read()

        if not file_content.strip(): return False

        headers_to_split_on = [
            ("#", "Key"),
            ("##", "Section"),
            ("###", "Subsection"),
            ("####", "Question"),
        ]

        markdown_splitter = MarkdownHeaderTextSplitter(headers_to_split_on=headers_to_split_on)
        md_header_splits = markdown_splitter.split_text(file_content)

        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=450,
            chunk_overlap=50,
            separators=["\n\n", "\n", ".", "!", "?", ";"]
        )

        final_splits = text_splitter.split_documents(md_header_splits)
        clean_chunks = []

        for chunk in final_splits:
            content = chunk.page_content or ""
            if len(content.strip()) > 10:
                meta = chunk.metadata.copy()

                header_context = ""
                if "Question" in meta:
                    header_context += f"Câu hỏi: {meta['Question']}\n"
                elif "Subsection" in meta:
                    header_context += f"Mục: {meta['Subsection']}\n"

                full_searchable_content = f"{header_context}{content}"

                if "Key" in meta and meta["Key"].startswith("KEY: "):
                    meta["Key"] = meta["Key"].replace("KEY: ", "").strip()

                meta["source"]     = filename
                meta["file_hash"]  = current_hash
                meta["doc_id"]     = meta.get("Key", "")
                meta["chunk_order"] = len(clean_chunks)

                new_doc = Document(page_content=full_searchable_content, metadata=meta)
                clean_chunks.append(new_doc)

        # 3. NẠP VÀO DB
        if clean_chunks:
            db.add_documents(clean_chunks)
            print(f" LOG: ✅ Đã cập nhật {filename} ({len(clean_chunks)} đoạn).")

            # 4. XOÁ CACHE REDIS CHO CÁC KEY ĐÃ THAY ĐỔI
            # - invalidate_doc_cache  : xoá cache full-doc từng KEY cũ
            # - invalidate_query_cache: xoá toàn bộ cache query của file này
            #   vì nội dung đổi → kết quả rerank cũ không còn đúng nữa
            # Cache query sẽ tự được rebuild lần hỏi kế tiếp.
            # Fail-safe: Redis lỗi → chỉ in warning, không ảnh hưởng luồng chính.
            try:
                from services.cache import invalidate_doc_cache, invalidate_query_cache_by_source
                for key in updated_keys:
                    invalidate_doc_cache(key)
                invalidate_query_cache_by_source(filename)
            except Exception as e:
                print(f" LOG: ⚠️ Không xoá được cache Redis: {e}")

            return True
        else:
            return False

    except Exception as e:
        print(f" LOG: ❌ Lỗi xử lý {filename}: {str(e)}")
        return False

# --- PHẦN CHẠY THỦ CÔNG ---
if __name__ == "__main__":
    import torch

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f" LOG: Sử dụng thiết bị: {device}")
    if device == "cuda":
        print(f" LOG: GPU: {torch.cuda.get_device_name(0)}")

    if not os.path.exists(DATA_INPUT):
        os.makedirs(DATA_INPUT)

    embedding_model = SentenceTransformerEmbeddings(MODEL_EMBEDDING, device=device)
    vector_db = Chroma(persist_directory=DB_OUTPUT_PATH, embedding_function=embedding_model)

    files = [f for f in os.listdir(DATA_INPUT) if f.lower().endswith('.md')]
    for f in files:
        process_and_update_file(f, vector_db, embedding_model)