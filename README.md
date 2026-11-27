# 📁 File Tree: Chatbot_tnut

**Generated:** 2026-04-24
**Root Path:** `e:\AI_ChatBot\Chatbot_tnut`
**Kiến trúc:** Microservices (Node.js gateway + 4 Python services)
**Stack:** React + TypeScript + Vite · Node.js + Express · Python + FastAPI · MySQL · Redis · ChromaDB · DeepSeek

---

```bash
docker compose build ai-service
docker compose up -d --build ai-service frontend

docker compose logs --tail=200 ai-service
```

## Sơ đồ
```mermaid
graph TD
    %% Định nghĩa màu sắc
    classDef client fill:#e1bee7,stroke:#8e24aa,stroke-width:2px;
    classDef gateway fill:#bbdefb,stroke:#1976d2,stroke-width:2px;
    classDef aiservice fill:#fff9c4,stroke:#fbc02d,stroke-width:2px;
    classDef microservice fill:#c8e6c9,stroke:#388e3c,stroke-width:2px;
    classDef database fill:#e0e0e0,stroke:#616161,stroke-width:2px;
    classDef llm fill:#ffcdd2,stroke:#d32f2f,stroke-width:2px;

    %% 1. Presentation Layer
    SV["👨‍🎓 Sinh viên<br/>Đặt câu hỏi"]:::client
    FE["🖥️ Frontend (ReactJS + TypeScript)<br/>- Chat UI / Admin<br/>- Gửi request HTTP/SSE"]:::client
    SV --> FE

    %% 2. Gateway Layer
    NG["🌐 Nginx (Reverse Proxy)"]:::gateway
    BE["⚙️ Backend (Node.js + Express)<br/>- Auth (JWT)<br/>- SSE Streaming<br/>- Rate Limit"]:::gateway
    FE -->|HTTP/SSE| NG
    NG --> BE

    %% 3. Orchestration Layer
    AI["🧠 AI Service (Python + FastAPI)<br/>(Orchestrator)<br/>- Nhận câu hỏi, phân tích route<br/>- Tổng hợp ngữ cảnh, gọi LLM"]:::aiservice
    BE -->|Forward JWT| AI

    %% 4. Microservices Layer
    INTENT["🔍 Intent Service (Python)<br/>Custom Classifier (TF-IDF + LR/SVM)<br/>- Phân loại Intent"]:::microservice
    RAG["📚 RAG Service (Python)<br/>- Embedding (bge)<br/>- Retrieval từ ChromaDB"]:::microservice
    DATA["🗄️ Data Service (Python)<br/>- API truy vấn dữ liệu sinh viên<br/>- Xử lý logic SQL"]:::microservice

    AI -->|1. Classify Intent| INTENT
    AI -->|2. Lấy dữ liệu cá nhân| DATA
    AI -->|3. Tìm kiếm quy chế| RAG

    %% 5. Storage Layer
    REDIS[("⚡ Redis<br/>(Session + Cache)")]:::database
    MYSQL[("🛢️ MySQL (Relational DB)<br/>- Điểm, GPA, Học phí, Lịch thi")]:::database
    CHROMA[("🔵 ChromaDB (Vector DB)<br/>- Lưu Embedding tài liệu quy chế")]:::database

    BE -.->|Lưu Session| REDIS
    DATA -->|Query/Read-only| MYSQL
    DATA -.->|Cache dữ liệu| REDIS
    RAG -->|Search Vector| CHROMA

    %% 6. External LLM
    LLM["🤖 DeepSeek LLM API<br/>Sinh câu trả lời tự nhiên"]:::llm
    AI -->|Gửi Context + Prompt| LLM
```
## 📖 Bảng chú thích

### 🔤 Ký hiệu

| Icon | Loại          | Icon |      Loại      |
| :--: | ------------- | ---- | :------------: |
|  📂  | Thư mục       | 📄   |  Source code   |
|  ⚙️  | Config        | 🎨   |      CSS       |
|  📊  | Dataset CSV   | 📦   | Binary (model) |
|  🗄️  | Database file | 🐳   |     Docker     |
|  📜  | Shell script  | 🌐   |      HTML      |
|  📖  | Markdown      | 🚫   |  Ignore file   |

---

### 🏛️ Nhóm thư mục chính

| Nhóm         | Mục đích                                            | Ai chạm vào?       |
| ------------ | --------------------------------------------------- | ------------------ |
| `frontend/`  | Giao diện người dùng (React)                        | Browser            |
| `backend/`   | API gateway Node.js (auth + streaming + rate-limit) | nginx              |
| `services/`  | 4 microservice Python (AI/Intent/RAG/Data)          | backend            |
| `database/`  | SQL scripts (schema + seed + migrations)            | data-service       |
| `documents/` | Tài liệu gốc cho RAG (markdown)                     | rag-service        |
| `infra/`     | Nginx + Redis config                                | Docker             |
| `packages/`  | TypeScript types chia sẻ FE ↔ BE                    | frontend + backend |
| `docs/`      | Tài liệu kiến trúc, API spec, ADR                   | Dev đọc            |
| `scripts/`   | Shell script setup, migrate, seed                   | Dev chạy           |
| `logs/`      | Log runtime (gitignore)                             | Runtime            |

---

### 📦 Chi tiết từng service

| Service            | Port   | Ngôn ngữ          | Vai trò         | Trách nhiệm                                         |
| ------------------ | ------ | ----------------- | --------------- | --------------------------------------------------- |
| **frontend**       | 3000   | React + TS + Vite | UI              | Chat, Login, Admin                                  |
| **backend**        | 4000   | Node.js + Express | BFF             | Auth, SSE streaming, rate-limit, session Redis      |
| **ai-service**     | 8000   | Python + FastAPI  | Orchestrator    | Nhận câu hỏi → gọi intent → route SQL/RAG → gọi LLM |
| **intent-service** | 8001   | Python + FastAPI  | Classifier      | Phân loại intent (thay thế Rasa NLU)                |
| **rag-service**    | 8002   | Python + FastAPI  | Retrieval       | Embedding + ChromaDB search                         |
| **data-service**   | 8003   | Python + FastAPI  | Data API        | Query MySQL (điểm, GPA, lịch thi, học phí...)       |
| **mysql**          | 3306   | MySQL 8.0         | Database        | Lưu dữ liệu học vụ                                  |
| **redis**          | 6379   | Redis 7           | Cache + Session | Session backend, cache data-service                 |
| **phpmyadmin**     | 8080   | —                 | UI MySQL        | Chỉ dùng dev                                        |
| **nginx**          | 80/443 | Nginx             | Reverse proxy   | Route + SSE streaming config                        |

---

### 🔐 Bảng quyền truy cập tài nguyên

| Service            |         MySQL          |     Redis      |        ChromaDB        | DeepSeek LLM |
| ------------------ | :--------------------: | :------------: | :--------------------: | :----------: |
| **frontend**       |           ❌           |       ❌       |           ❌           |      ❌      |
| **backend**        |           ❌           |   ✅ Session   |           ❌           |      ❌      |
| **ai-service**     |           ❌           | ⚠️ Đọc session |           ❌           |    ✅ Gọi    |
| **intent-service** |           ❌           |       ❌       |           ❌           |      ❌      |
| **rag-service**    |           ❌           |       ❌       | ✅ **Chỉ service này** |      ❌      |
| **data-service**   | ✅ **Chỉ service này** |    ✅ Cache    |           ❌           |      ❌      |

→ **Nguyên tắc:** mỗi tài nguyên chỉ có **1 service sở hữu**. Không có chuyện 2 service cùng chạm 1 DB.

---

### 🌐 Network phân tầng (Docker)

| Network        | Service                                                               | Tiếp xúc internet |
| -------------- | --------------------------------------------------------------------- | ----------------- |
| `public-net`   | nginx, frontend, backend                                              | ✅                |
| `internal-net` | backend, ai-service, intent-service, rag-service, data-service, redis | ❌                |
| `db-net`       | data-service, mysql, phpmyadmin                                       | ❌                |

→ **Bảo mật:** MySQL **không** expose ra ngoài. `ai-service`, `intent-service`, `rag-service` **không** chạm được MySQL — chỉ `data-service` có quyền.

---

### 📊 Data flow tổng quát

```
Browser
   │
   ▼
nginx ──/──► frontend (React SPA)
   │
   └──/api/chat──► backend (Node.js)
                       │
                       │ forward JWT
                       ▼
                  ai-service (Orchestrator)
                       │
        ┌──────────────┼──────────────┬──────────────┐
        ▼              ▼              ▼              ▼
   intent-service  rag-service   data-service    DeepSeek
   (classifier)    (ChromaDB)    (MySQL)         (LLM)
                                      │
                                      ▼
                                    MySQL
                                      ▲
                                  Redis cache
```

---

### 🎯 Vai trò từng thư mục con trong `services/`

| Thư mục                                      | Mục đích                     | File tiêu biểu                   |
| -------------------------------------------- | ---------------------------- | -------------------------------- |
| `services/ai-service/app/api/`               | FastAPI routers              | `chat.py`, `stream.py`           |
| `services/ai-service/app/clients/`           | HTTP client gọi service khác | `intent.client.py`               |
| `services/ai-service/app/pipelines/`         | Logic orchestration          | `single_hop.py`, `multi_hop.py`  |
| `services/intent-service/app/classifier/`    | Model classify               | `classifier.py`, `preprocess.py` |
| `services/intent-service/config/`            | Intent + response config     | `intents.json`, `responses.json` |
| `services/intent-service/dataset/`           | CSV training                 | `train/*.csv`                    |
| `services/intent-service/training/`          | Script train/evaluate        | `train.py`, `evaluate.py`        |
| `services/rag-service/app/`                  | Retrieval logic              | `retriever.py`, `embedder.py`    |
| `services/rag-service/data/chroma/`          | ChromaDB persistence         | `chroma.sqlite3`                 |
| `services/data-service/app/db/repositories/` | Query logic                  | `diem_repo.py`                   |
| `services/data-service/app/services/`        | Business logic + cache       | `full_service.py`                |
| `services/data-service/alembic/`             | DB migrations                | `env.py`, `versions/`            |

---

### 🐳 Docker Compose — 3 file

| File                      | Mục đích                                                    | Khi nào dùng                           |
| ------------------------- | ----------------------------------------------------------- | -------------------------------------- |
| `docker-compose.yml`      | Base config (10 services + network + volume)                | Luôn load                              |
| `docker-compose.dev.yml`  | Override dev: hot reload, mount code, phpmyadmin            | `docker compose -f ... -f dev.yml up`  |
| `docker-compose.prod.yml` | Override prod: resource limit, log rotation, tắt phpmyadmin | `docker compose -f ... -f prod.yml up` |

---

### 📝 File quan trọng ở root

| File                  | Mục đích                                                                            |
| --------------------- | ----------------------------------------------------------------------------------- |
| `docker-compose*.yml` | Định nghĩa 10 service                                                               |
| `.env.example`        | Mẫu biến môi trường (MySQL pass, DeepSeek key, JWT secret)                          |
| `Makefile`            | Lệnh tắt: `make dev`, `make prod`, `make train`, `make migrate`, `make ingest`      |
| `.gitignore`          | Ignore: `.env`, `node_modules/`, `__pycache__/`, `*.pkl`, `chroma.sqlite3`, `logs/` |
| `.dockerignore`       | Ignore để image nhẹ                                                                 |
| `README.md`           | Hướng dẫn setup, chạy, deploy                                                       |

---

### ✅ Checklist những gì đã bỏ

| Thư mục cũ                                                         | Xử lý                                                          |
| ------------------------------------------------------------------ | -------------------------------------------------------------- |
| `bot/`                                                             | ❌ Xóa — tách thành 4 service trong `services/`                |
| `bot/.rasa/`                                                       | ❌ Xóa — cache Rasa                                            |
| `bot/actions/`                                                     | ❌ Xóa — logic chuyển vào `ai-service` + `data-service`        |
| `bot/api/`                                                         | ❌ Xóa — chuyển thành FastAPI routers trong `ai-service`       |
| `bot/chroma_db/`                                                   | ➡️ Chuyển sang `services/rag-service/data/chroma/`             |
| `bot/data/nlu.yml`                                                 | ❌ Xóa — thay bằng CSV dataset trong `intent-service/dataset/` |
| `bot/data/stories.yml`, `rules.yml`                                | ❌ Xóa — không dùng dialogue state machine                     |
| `bot/domain.yml`, `config.yml`, `credentials.yml`, `endpoints.yml` | ❌ Xóa — Rasa config                                           |
| `bot/models/*.tar.gz`                                              | ❌ Xóa — Rasa model cũ                                         |
| `bot/input/`                                                       | ➡️ Gộp vào `documents/`                                        |
| `bot/uploads/`                                                     | ➡️ Gộp vào `documents/` (bỏ trùng lặp)                         |
| `bot/tools/`                                                       | ❌ Xóa — rỗng                                                  |
| `bot/app_manager.py`, `build_db.py`                                | ❌ Xóa — không cần nữa                                         |
| `backend/src/services/studentService.js`                           | ➡️ Chuyển sang `services/data-service/` (Python)               |
| `backend/src/config/database.js`                                   | ➡️ Chuyển sang `services/data-service/app/db/`                 |
| `backend/src/services/chatService.js`                              | ✏️ Giữ + đơn giản hóa — chỉ streaming, không xử lý LLM         |

---

### 🎯 Lợi ích so với cấu trúc cũ

| Tiêu chí                | Cũ (Rasa)                           | Mới (custom)                           |
| ----------------------- | ----------------------------------- | -------------------------------------- |
| **Số container**        | 3 (backend, bot, frontend)          | **10** (rõ vai trò từng cái)           |
| **Classify intent**     | Rasa NLU (chậm 30–100ms)            | **Custom classifier** (nhanh 1–5ms)    |
| **SQL logic**           | Node.js `studentService.js`         | **Python `data-service`** (đúng stack) |
| **RAG**                 | Trong `bot/actions/`                | **`rag-service`** tách riêng           |
| **Tài liệu**            | `input/` + `uploads/` (trùng)       | **`documents/`** (1 nguồn)             |
| **Bảo mật DB**          | ai chạm MySQL cũng được             | **Chỉ `data-service`** chạm MySQL      |
| **Scalability**         | Phải scale cả Rasa khi tăng traffic | Scale riêng từng service               |
| **Debug**               | Khó (Rasa blackbox)                 | Dễ (`predict_proba`, log rõ)           |
| **Thời gian khởi động** | 10–15s (Rasa load model)            | **<2s** (custom classifier)            |

---

### 🚀 Lộ trình migrate

| Bước | Việc                                                      | Trạng thái |
| :--: | --------------------------------------------------------- | :--------: |
|  1   | Tạo skeleton thư mục mới                                  |  ✅ Đã có  |
|  2   | Di chuyển `frontend/` (không đổi)                         |     —      |
|  3   | Refactor `backend/` (bỏ SQL, giữ auth + streaming)        |     —      |
|  4   | Tạo `intent-service/` từ model hiện tại                   |     —      |
|  5   | Tạo `rag-service/` từ `bot/chroma_db/` + `documents/`     |     —      |
|  6   | Tạo `data-service/` từ `studentService.js` + schema MySQL |     —      |
|  7   | Tạo `ai-service/` orchestrator                            |     —      |
|  8   | Viết `nginx/`, `redis/` config                            |     —      |
|  9   | Viết 3 file `docker-compose*.yml`                         |     —      |
|  10  | Test end-to-end → xóa `bot/` cũ                           |     —      |

---

**📌 Ghi chú cuối:** Cấu trúc này **không còn Rasa**. Intent classification được thay bằng custom classifier (sklearn TF-IDF + LogisticRegression) trong `intent-service/` — nhẹ hơn 20–100x, nhanh hơn, dễ debug. Toàn bộ logic dialogue được xử lý bằng LLM `ai-service` với history context thay vì stories/rules của Rasa.
