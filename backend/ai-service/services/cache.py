import json
import os
from dotenv import load_dotenv

load_dotenv()

# Cấu hình kết nối
REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))
REDIS_DB = int(os.getenv("REDIS_DB", 0))
REDIS_PASSWORD = os.getenv("REDIS_PASSWORD", None)

# Cấu hình bật/tắt cache
ENABLE_CACHE_RAG = os.getenv("ENABLE_CACHE_RAG", "true").lower() == "true"
CACHE_TTL_RAG = int(os.getenv("CACHE_TTL_RAG", 3600))

ENABLE_CACHE_SQL = os.getenv("ENABLE_CACHE_SQL", "true").lower() == "true"
CACHE_TTL_SQL = int(os.getenv("CACHE_TTL_SQL", 300))

ENABLE_CACHE_HYBRID = os.getenv("ENABLE_CACHE_HYBRID", "true").lower() == "true"

# Khởi tạo Redis Client
try:
    import redis
    redis_client = redis.Redis(
        host=REDIS_HOST, port=REDIS_PORT, db=REDIS_DB,
        password=REDIS_PASSWORD, decode_responses=True
    )
    redis_client.ping()
    print(f"✅ Đã kết nối Redis Cache ({REDIS_HOST}:{REDIS_PORT})")
    print(f"⚙️ Cache RAG: {'BẬT' if ENABLE_CACHE_RAG else 'TẮT'} (TTL={CACHE_TTL_RAG}s)")
    print(f"⚙️ Cache SQL: {'BẬT' if ENABLE_CACHE_SQL else 'TẮT'} (TTL={CACHE_TTL_SQL}s)")
    print(f"⚙️ Cache Hybrid: {'BẬT' if ENABLE_CACHE_HYBRID else 'TẮT'}")
except Exception as e:
    print(f"⚠ Không kết nối được Redis ({e}) -> Dùng in-memory cache tạm thời")
    redis_client = None
    _memory_cache = {}

# ==========================================
# HÀM HELPER CHUNG
# ==========================================
def _get(key: str):
    if redis_client:
        try:
            val = redis_client.get(key)
            return json.loads(val) if val else None
        except Exception:
            return None
    return _memory_cache.get(key)

def _set(key: str, value, ttl: int = None):
    if redis_client:
        try:
            if ttl:
                redis_client.setex(key, ttl, json.dumps(value, ensure_ascii=False))
            else:
                redis_client.set(key, json.dumps(value, ensure_ascii=False))
        except Exception:
            pass
    else:
        _memory_cache[key] = value

def _delete(key: str):
    if redis_client:
        try:
            redis_client.delete(key)
        except Exception:
            pass
    else:
        _memory_cache.pop(key, None)

# ==========================================
# CACHE CHO RAG
# ==========================================
def get_cached_doc(key: str):
    if not ENABLE_CACHE_RAG:
        return None
    return _get(f"doc:{key}")

def set_cached_doc(key: str, value):
    if not ENABLE_CACHE_RAG:
        return
    _set(f"doc:{key}", value, ttl=CACHE_TTL_RAG)

def get_cached_query(key: str):
    if not ENABLE_CACHE_RAG:
        return None
    return _get(f"query:{key}")

def set_cached_query(key: str, value):
    if not ENABLE_CACHE_RAG:
        return
    _set(f"query:{key}", value, ttl=CACHE_TTL_RAG)

def invalidate_doc_cache(key: str):
    _delete(f"doc:{key}")

def invalidate_query_cache_by_source(source: str):
    if redis_client:
        try:
            for k in redis_client.scan_iter("query:*"):
                _delete(k)
        except Exception:
            pass
    else:
        for k in list(_memory_cache.keys()):
            if k.startswith("query:"):
                _delete(k)

# ==========================================
# CACHE CHO SQL
# ==========================================
def get_cached_sql(key: str):
    if not ENABLE_CACHE_SQL:
        return None
    return _get(f"sql:{key}")

def set_cached_sql(key: str, value, ttl: int = None):
    if not ENABLE_CACHE_SQL:
        return
    ttl = ttl if ttl is not None else CACHE_TTL_SQL
    _set(f"sql:{key}", value, ttl=ttl)

# ==========================================
# CACHE CHO LỊCH SỬ CHAT (REDIS LIST)
# ==========================================
def get_history_cache(conversation_id: str):
    """Lấy 12 tin nhắn gần nhất từ Redis"""
    if not redis_client: 
        return None
    try:
        # Lấy từ vị trí 0 đến 11 (tương đương 12 tin nhắn)
        data = redis_client.lrange(f"chat_history:{conversation_id}", 0, 11)
        if not data: 
            return None
        # Đảo ngược mảng để đúng thứ tự thời gian (cũ -> mới)
        return [json.loads(item) for item in data][::-1] 
    except Exception as e:
        print(f"Lỗi đọc Redis History: {e}")
        return None

def push_history_cache(conversation_id: str, role: str, content: str):
    """Lưu thêm 1 tin nhắn vào Redis (giữ tối đa 12 tin)"""
    if not redis_client: 
        return
    try:
        key = f"chat_history:{conversation_id}"
        msg = json.dumps({"role": role, "content": content}, ensure_ascii=False)
        # Đẩy tin nhắn mới vào đầu danh sách
        redis_client.lpush(key, msg)
        # Cắt tỉa danh sách, chỉ giữ lại 12 phần tử đầu tiên
        redis_client.ltrim(key, 0, 11)
        # Đặt thời gian hết hạn là 24 giờ (86400 giây)
        redis_client.expire(key, 86400) 
    except Exception as e:
        print(f"Lỗi ghi Redis History: {e}")