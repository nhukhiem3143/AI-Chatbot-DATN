import os
import torch
import gc

os.environ["OMP_NUM_THREADS"] = "4"
os.environ["MKL_NUM_THREADS"] = "4"

from langchain_chroma import Chroma
from sentence_transformers import SentenceTransformer
from langchain_core.embeddings import Embeddings
from typing import List
from sentence_transformers import CrossEncoder

RERANK_MODEL = "BAAI/bge-reranker-base"
DB_PATH = "./chroma_db"
MODEL_EMBEDDING = "BAAI/bge-m3"

MAX_RERANK_DOCS = 10
TOP_K_FINAL = 4
MAX_RERANK_CHARS = 1000   # Chỉ cắt tạm cho rerank, không ảnh hưởng full content

class SentenceTransformerEmbeddings(Embeddings):
    def __init__(self, model_name: str, device: str = "cuda"):
        print(f"⏳ Đang load Embedding model {model_name} trên {device} ...")
        self.model = SentenceTransformer(model_name, device=device, trust_remote_code=True)
        print("✅ Embedding model loaded")

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self.model.encode(texts, normalize_embeddings=True, convert_to_numpy=True, batch_size=32).tolist()

    def embed_query(self, text: str) -> List[float]:
        return self.model.encode(text, normalize_embeddings=True, convert_to_numpy=True).tolist()


def clear_memory():
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
        torch.cuda.synchronize()
    gc.collect()
    print("🧹 Đã clear memory")


def truncate_for_rerank(text: str, max_chars: int = 1000) -> str:
    """Chỉ cắt tạm để rerank, không thay đổi full content"""
    if len(text) <= max_chars:
        return text
    return text[:max_chars].rsplit(' ', 1)[0] + " ... [cắt ngắn cho rerank]"


def print_full_document(doc, title: str, rank: int = None, score: float = None):
    """In đầy đủ nội dung document"""
    print("==============================================")
    if rank is not None and score is not None:
        print(f"{title} | RANK #{rank} | SCORE: {score:.4f}")
    else:
        print(f"{title}")
    print(f"Key     : {doc['key']}")
    print(f"Source  : {doc['source']}")
    print(f"Section : {doc['section']}")
    print(f"Chunks  : {doc['chunk_count']} đoạn")
    print(f"Độ dài  : {len(doc['content'])} ký tự")
    print("----------------------------------------------")
    print(doc["content"])          # In FULL nội dung
    print("==============================================\n")


def inspect_database():
    if not os.path.exists(DB_PATH):
        print("❌ Không tìm thấy thư mục Database")
        return

    embedding_model = SentenceTransformerEmbeddings(MODEL_EMBEDDING, device="cuda")

    print("⏳ Đang load Reranker trên CPU...")
    reranker = CrossEncoder(RERANK_MODEL, device="cpu", max_length=512)
    print("✅ Reranker loaded trên CPU!")

    test_vec = embedding_model.embed_query("xin chào")
    print(f"✅ Embedding OK | dim = {len(test_vec)}")
    clear_memory()

    db = Chroma(persist_directory=DB_PATH, embedding_function=embedding_model)
    print(f"✅ Chroma DB loaded | Tổng chunk: {db._collection.count()}")

    from actions.ai_engine import enhance_query, clean_input

    try:
        _ = enhance_query("test")
        print("✅ Hệ thống AI sẵn sàng!")
    except Exception as e:
        print(f"❌ Lỗi preload AI: {e}")

    while True:
        try:
            query = input("\n💬 Nhập câu hỏi: ").strip()
            if query.lower() in ["exit", "quit", "q"]:
                print("👋 Thoát chương trình")
                break
            if not query:
                continue

            clean_q = clean_input(query)
            enhanced_query = enhance_query(clean_q)

            print("\n" + "="*85)
            print(f"🔍 QUERY: {enhanced_query}")
            print("="*85)

            results = db.similarity_search_with_score(enhanced_query, k=20)
            matched_keys = {doc.metadata.get("Key") for doc, _ in results if doc.metadata.get("Key")}

            # Lấy full documents (GIỮ NGUYÊN FULL CHUNK)
            full_docs = []
            for key in matched_keys:
                try:
                    res = db.get(where={"Key": key})
                    if res and res.get("documents"):
                        pairs = sorted(zip(res["documents"], res["metadatas"]), 
                                     key=lambda x: x[1].get("chunk_order", 0))
                        full_text = "\n\n".join(doc for doc, _ in pairs if doc.strip())

                        meta = pairs[0][1] if pairs else {}
                        full_docs.append({
                            "key": key,
                            "content": full_text,        # ← Full content ở đây
                            "source": meta.get("source", "unknown"),
                            "section": meta.get("Section", ""),
                            "chunk_count": len(pairs),
                        })
                except Exception as e:
                    print(f"⚠️ Lỗi KEY {key}: {e}")

            if not full_docs:
                print("❌ Không có document nào")
                continue

            # ====================== BEFORE RERANK ======================
            print(f"\n📄 BEFORE RERANK - {len(full_docs)} FULL DOCUMENTS (full chunk)\n")
            for i, doc in enumerate(full_docs, 1):
                print_full_document(doc, f"DOCUMENT {i}/{len(full_docs)} (TRƯỚC RERANK)")

            # Chuẩn bị rerank (chỉ cắt tạm)
            rerank_docs = full_docs[:MAX_RERANK_DOCS]
            if len(full_docs) > MAX_RERANK_DOCS:
                print(f"⚡ Giới hạn rerank chỉ {MAX_RERANK_DOCS} documents")

            rerank_pairs = [(enhanced_query, truncate_for_rerank(doc["content"], MAX_RERANK_CHARS)) 
                           for doc in rerank_docs]

            print(f"\n🔄 Đang rerank {len(rerank_docs)} documents...")
            rerank_scores = reranker.predict(rerank_pairs, show_progress_bar=False)

            # Sort
            docs_with_scores = list(zip(rerank_docs, rerank_scores))
            sorted_docs = sorted(docs_with_scores, key=lambda x: x[1], reverse=True)

            print("✅ Rerank hoàn tất!\n")

            # ====================== AFTER RERANK ======================
            print(f"📄 AFTER RERANK - {len(sorted_docs)} DOCUMENTS (đã sắp xếp theo điểm rerank)\n")
            for rank, (doc, score) in enumerate(sorted_docs, 1):
                print_full_document(doc, "AFTER RERANK", rank, score)

            # Top 3 tốt nhất
            print(f"🚀 TOP {TOP_K_FINAL} DOCUMENTS TỐT NHẤT (sẵn sàng gửi LLM):")
            for i, (doc, score) in enumerate(sorted_docs[:TOP_K_FINAL], 1):
                print(f"   {i}. Key: {doc['key']} | Score: {score:.4f} | Source: {doc['source']}")

            print("\n" + "="*85 + "\n")
            clear_memory()

        except Exception as e:
            print(f"❌ Lỗi: {e}")
            clear_memory()

if __name__ == "__main__":
    inspect_database()