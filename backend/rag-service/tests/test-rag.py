import os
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

class SentenceTransformerEmbeddings(Embeddings):
    def __init__(self, model_name: str, device: str = "cuda"):
        print(f"⏳ Đang load model {model_name} trên {device} ...")
        self.model = SentenceTransformer(model_name, device=device, trust_remote_code=True)
        print("✅ Model loaded")

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self.model.encode(
            texts,
            normalize_embeddings=True,
            convert_to_numpy=True
        ).tolist()

    def embed_query(self, text: str) -> List[float]:
        return self.model.encode(
            text,
            normalize_embeddings=True,
            convert_to_numpy=True
        ).tolist()

def inspect_database():

    if not os.path.exists(DB_PATH):
        print("❌ Không tìm thấy thư mục Database")
        return

    # LOAD EMBEDDING
    embedding_model = SentenceTransformerEmbeddings(
        MODEL_EMBEDDING,
        device="cuda"
    )

    # load reranker
    print("⏳ Đang load Reranker...")
    reranker = CrossEncoder(RERANK_MODEL, device="cuda")
    print("✅ Đã load Reranker thành công!")

    # TEST ENCODE (TRÁNH TREO NGẦM)
    print("⏳ Test encode...")
    test_vec = embedding_model.embed_query("xin chào")
    print(f"✅ Encode OK | dim = {len(test_vec)}")

    # LOAD CHROMA
    print("🚀 Bắt đầu load Chroma DB...")

    db = Chroma(
        persist_directory=DB_PATH,
        embedding_function=embedding_model
    )
    print("✅ Chroma DB loaded")

    # CHECK SỐ LƯỢNG DATA
    try:
        count = db._collection.count()
        print(f"📦 Tổng số chunk: {count}")
    except:
        print("⚠️ Không lấy được số lượng chunk")

    from actions.ai_engine import enhance_query, clean_input

    try:
        _ = enhance_query("test")
        print("✅ Hệ thống AI sẵn sàng!")
    except Exception as e:
        print(f"❌ Lỗi preload AI: {e}")
        return

    # LOOP QUERY
    while True:
        try:
            query = input("\n💬 Nhập câu hỏi: ").strip()

            if query.lower() in ["exit", "quit", "q"]:
                print("👋 Thoát chương trình")
                break

            if not query:
                print("❌ Câu hỏi rỗng")
                continue

            clean_q = clean_input(query)
            enhanced_query = enhance_query(clean_q)

            print("\n==============================")
            print(f"🔍 QUERY GỐC      : {query}")
            print(f"🔍 QUERY CLEAN    : {clean_q}")
            print(f"🚀 QUERY SEARCH   : {enhanced_query}")
            print("==============================\n")
            print("⏳ Đang search...")

            results = db.similarity_search_with_score(
                enhanced_query,
                k=10
            )
            print("✅ Search xong")

            if not results:
                print("❌ Không tìm thấy kết quả")
                continue

            # 🔥 STEP 1: THU THẬP TẤT CẢ KEY TỪ TOP CHUNKS
            matched_keys = set()
            for doc, score in results:
                key = doc.metadata.get("Key")
                if key:
                    matched_keys.add(key)

            print(f"\n🔑 Tìm thấy {len(matched_keys)} KEY: {matched_keys}\n")

            if not matched_keys:
                print("⚠️ Không có KEY nào hợp lệ trong kết quả")
                print("\n📊 FALLBACK - TOP CHUNKS GỐC\n")
                for i, (doc, score) in enumerate(results, 1):
                    print("==============================================")
                    print(f"CHUNK {i}")
                    print(f"Score  : {score:.4f}")
                    print(f"Source : {doc.metadata.get('source', 'unknown')}")
                    print("----------------------------------------------")
                    print(doc.page_content)
                    print("==============================================\n")
                continue

            
            # 🔥 STEP 2: LẤY TOÀN BỘ NỘI DUNG THEO KEY
            full_docs = []

            for key in matched_keys:
                try:
                    res = db.get(where={"Key": key})

                    if res and res.get("documents") and len(res["documents"]) > 0:

                        # ✅ Sort theo chunk_order để đảm bảo đúng thứ tự khoản 1→2→3
                        pairs = sorted(
                            zip(res["documents"], res["metadatas"]),
                            key=lambda x: x[1].get("chunk_order", 0)
                        )
                        full_text = "\n\n".join(doc for doc, _ in pairs if doc.strip())

                        # Lấy metadata đại diện từ chunk đầu tiên (sau khi sort)
                        meta_sample = pairs[0][1] if pairs else {}

                        full_docs.append({
                            "key": key,
                            "content": full_text,
                            "source": meta_sample.get("source", "unknown"),
                            "section": meta_sample.get("Section", ""),
                            "chunk_count": len(pairs),
                        })
                    else:
                        print(f"⚠️ Không tìm thấy document cho KEY: {key}")

                except Exception as e:
                    print(f"❌ Lỗi khi lấy KEY '{key}': {e}")

            
            # 🔥 STEP 3: IN FULL DOCUMENT (KHÔNG PHẢI CHUNK LẺ)
            if not full_docs:
                print("❌ Không lấy được full document nào")
                continue

            print(f"\n📄 FULL DOCUMENTS ({len(full_docs)} tài liệu)\n")

            for i, doc in enumerate(full_docs, 1):
                print("==============================================")
                print(f"FULL DOCUMENT {i}/{len(full_docs)}")
                print(f"Key     : {doc['key']}")
                print(f"Source  : {doc['source']}")
                print(f"Section : {doc['section']}")
                print(f"Chunks  : {doc['chunk_count']} đoạn")
                print("----------------------------------------------")
                print(doc["content"])
                print("==============================================\n")

        except KeyboardInterrupt:
            print("\n👋 Thoát chương trình")
            break

if __name__ == "__main__":
    inspect_database()