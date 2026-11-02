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
## 🌳 Cấu trúc thư mục

```
Chatbot_tnut/
│
├── 📂 frontend/                                  # React + Vite + TypeScript
│   ├── 📂 public/
│   ├── 📂 src/
│   │   ├── 📂 assets/
│   │   │   ├── 📂 icons/
│   │   │   └── 📂 sounds/
│   │   ├── 📂 components/
│   │   │   ├── 📂 Layout/
│   │   │   │   ├── 📄 Footer.tsx
│   │   │   │   └── 📄 Header.tsx
│   │   │   └── 📄 ProtectedRoute.tsx
│   │   ├── 📂 context/
│   │   │   └── 📄 AuthContext.tsx
│   │   ├── 📂 hooks/
│   │   │   ├── 📄 useAdmin.ts
│   │   │   └── 📄 useChat.ts
│   │   ├── 📂 pages/
│   │   │   ├── 📂 admin/
│   │   │   │   ├── 📄 AdminDashboard.tsx
│   │   │   │   ├── 🎨 AdminPage.css
│   │   │   │   ├── 📄 AdminPage.tsx
│   │   │   │   ├── 🎨 QuanLyDiem.css
│   │   │   │   └── 📄 QuanLyDiem.tsx
│   │   │   ├── 📂 auth/
│   │   │   │   ├── 📄 Login.tsx
│   │   │   │   └── 📄 Register.tsx
│   │   │   ├── 📂 bot/
│   │   │   │   ├── 🎨 ChatPage.css
│   │   │   │   ├── 📄 ChatPage.tsx
│   │   │   │   └── 📄 FileUploader.tsx
│   │   │   ├── 📂 home/
│   │   │   │   ├── 🎨 HomePage.css
│   │   │   │   └── 📄 HomePage.tsx
│   │   │   ├── 📄 AboutPage.tsx
│   │   │   └── 📄 ContactPage.tsx
│   │   ├── 📂 services/
│   │   │   ├── 📄 adminService.ts
│   │   │   ├── 📄 apiClient.ts
│   │   │   └── 📄 chatService.ts
│   │   ├── 🎨 App.css
│   │   ├── 📄 App.tsx
│   │   ├── 🎨 index.css
│   │   └── 📄 main.tsx
│   ├── 🌐 index.html
│   ├── 📄 eslint.config.js
│   ├── ⚙️ package.json
│   ├── ⚙️ package-lock.json
│   ├── ⚙️ tsconfig.app.json
│   ├── ⚙️ tsconfig.json
│   ├── ⚙️ tsconfig.node.json
│   ├── 📄 vite.config.ts
│   └── 🐳 Dockerfile
│
├── 📂 backend/                                   # Node.js gateway (BFF)
│   ├── 📂 src/
│   │   ├── 📂 config/
│   │   │   ├── 📄 env.js
│   │   │   └── 📄 redis.js
│   │   ├── 📂 routes/
│   │   │   ├── 📄 auth.route.js
│   │   │   ├── 📄 chat.route.js
│   │   │   └── 📄 admin.route.js
│   │   ├── 📂 controllers/
│   │   │   ├── 📄 auth.controller.js
│   │   │   └── 📄 chat.controller.js
│   │   ├── 📂 middleware/
│   │   │   ├── 📄 auth.middleware.js
│   │   │   ├── 📄 rate-limit.middleware.js
│   │   │   └── 📄 logger.middleware.js
│   │   ├── 📂 services/
│   │   │   ├── 📄 auth.service.js
│   │   │   └── 📄 session.service.js
│   │   ├── 📂 clients/
│   │   │   └── 📄 ai.client.js
│   │   ├── 📂 utils/
│   │   │   └── 📄 logger.js
│   │   └── 📄 app.js
│   ├── 📂 tests/
│   │   └── 📄 auth.test.js
│   ├── 📄 server.js
│   ├── ⚙️ package.json
│   ├── ⚙️ package-lock.json
│   ├── ⚙️ .env.example
│   └── 🐳 Dockerfile
│
├── 📂 services/                                  # Python microservices
│   │
│   ├── 📂 ai-service/                            # Orchestrator (điều phối LLM + RAG + SQL)
│   │   ├── 📂 app/
│   │   │   ├── 📂 api/
│   │   │   │       ├── 📄 chat.py
│   │   │   │       ├── 📄 stream.py
│   │   │   │       └── 📄 health.py
│   │   │   ├── 📂 clients/
│   │   │   │   ├── 📄 intent.client.py
│   │   │   │   ├── 📄 rag.client.py
│   │   │   │   ├── 📄 data.client.py
│   │   │   │   └── 📄 llm.client.py
│   │   │   ├── 📂 pipelines/
│   │   │   │   ├── 📄 pipeline.py
│   │   │   │   ├── 📄 single_hop.py
│   │   │   │   ├── 📄 multi_hop.py
│   │   │   │   └── 📄 synthesizer.py
│   │   │   ├── 📂 schemas/
│   │   │   │   ├── 📄 chat.py
│   │   │   │   └── 📄 intent.py
│   │   │   ├── 📂 core/
│   │   │   │   ├── 📄 config.py
│   │   │   │   ├── 📄 logging.py
│   │   │   │   └── 📄 exceptions.py
│   │   │   └── 📄 main.py
│   │   ├── 📂 config/
│   │   │   └── 📄 llm_prompts.json
│   │   ├── 📂 tests/
│   │   ├── ⚙️ requirements.txt
│   │   └── 🐳 Dockerfile
│   │
│   ├── 📂 intent-service/                        # Classifier NLP
│   │   ├── 📂 app/
│   │   │   ├── 📂 api/
│   │   │   │   └── 📄 predict.py
│   │   │   ├── 📂 classifier/
│   │   │   │   ├── 📄 classifier.py
│   │   │   │   └── 📄 preprocess.py
│   │   │   ├── 📂 core/
│   │   │   │   └── 📄 config.py
│   │   │   └── 📄 main.py
│   │   ├── 📂 models/
│   │   │   └── 📦 intent_classifier.pkl
│   │   ├── 📂 config/
│   │   │   ├── 📄 intents.json
│   │   │   ├── 📄 settings.json
│   │   │   ├── 📄 responses.json
│   │   │   └── 📄 abbreviations.json
│   │   ├── 📂 dataset/
│   │   │   ├── 📂 train/
│   │   │   ├── 📂 valid/
│   │   │   └── 📂 test/
│   │   ├── 📂 training/
│   │   │   ├── 📄 train.py
│   │   │   └── 📄 evaluate.py
│   │   ├── 📂 reports/
│   │   ├── ⚙️ requirements.txt
│   │   └── 🐳 Dockerfile
│   │
│   ├── 📂 rag-service/                           # ChromaDB + bge-Embedding
│   │   ├── 📂 app/
│   │   │   ├── 📂 api/
│   │   │   │       ├── 📄 search.py
│   │   │   │       ├── 📄 ingest.py
│   │   │   │       └── 📄 health.py
│   │   │   ├── 📂 core/
│   │   │   │   ├── 📄 config.py
│   │   │   │   └── 📄 logging.py
│   │   │   ├── 📄 embedder.py
│   │   │   ├── 📄 retriever.py
│   │   │   ├── 📄 ingest.py
│   │   │   ├── 📄 chunker.py
│   │   │   └── 📄 main.py
│   │   ├── 📂 data/
│   │   │   └── 📂 chroma/
│   │   │       └── 🗄️ chroma.sqlite3
│   │   ├── ⚙️ requirements.txt
│   │   └── 🐳 Dockerfile
│   │
│   └── 📂 data-service/                          # API dữ liệu sinh viên (MySQL)
│       ├── 📂 app/
│       │   ├── 📂 api/
│       │   │   └── 📂 v1/
│       │   │       ├── 📄 student.py
│       │   │       ├── 📄 full.py
│       │   │       ├── 📄 admin.py
│       │   │       └── 📄 health.py
│       │   ├── 📂 db/
│       │   │   ├── 📄 session.py
│       │   │   ├── 📂 models/
│       │   │   │   ├── 📄 sinh_vien.py
│       │   │   │   ├── 📄 diem.py
│       │   │   │   ├── 📄 mon_hoc.py
│       │   │   │   ├── 📄 lich_thi.py
│       │   │   │   ├── 📄 hoc_phi.py
│       │   │   │   ├── 📄 tin_chi.py
│       │   │   │   └── 📄 canh_bao.py
│       │   │   └── 📂 repositories/
│       │   │       ├── 📄 diem_repo.py
│       │   │       ├── 📄 gpa_repo.py
│       │   │       ├── 📄 lich_thi_repo.py
│       │   │       ├── 📄 hoc_phi_repo.py
│       │   │       ├── 📄 tin_chi_repo.py
│       │   │       └── 📄 full_repo.py
│       │   ├── 📂 services/
│       │   │   ├── 📄 diem_service.py
│       │   │   ├── 📄 gpa_service.py
│       │   │   ├── 📄 full_service.py
│       │   │   └── 📄 cache_service.py
│       │   ├── 📂 schemas/
│       │   │   ├── 📄 diem.py
│       │   │   ├── 📄 gpa.py
│       │   │   ├── 📄 lich_thi.py
│       │   │   ├── 📄 full.py
│       │   │   └── 📄 common.py
│       │   ├── 📂 core/
│       │   │   ├── 📄 config.py
│       │   │   ├── 📄 security.py
│       │   │   ├── 📄 logging.py
│       │   │   └── 📄 exceptions.py
│       │   └── 📄 main.py
│       ├── 📂 alembic/
│       │   ├── 📂 versions/
│       │   └── 📄 env.py
│       ├── 📂 tests/
│       │   ├── 📂 unit/
│       │   └── 📂 integration/
│       ├── ⚙️ alembic.ini
│       ├── ⚙️ requirements.txt
│       └── 🐳 Dockerfile
│
├── 📂 database/                                  # MySQL
├── 📂 infra/                                     # Cấu hình hạ tầng
│   ├── 📂 nginx/
│   │   ├── ⚙️ nginx.conf
│   │   └── 📂 conf.d/
│   │       ├── ⚙️ web.conf
│   │       ├── ⚙️ api.conf
│   │       └── ⚙️ streaming.conf
│   └── 📂 redis/
│       └── ⚙️ redis.conf
├── 📂 logs/                                      # Logs (gitignore)
│
├── 🐳 docker-compose.yml
├── 🐳 docker-compose.dev.yml
├── 🐳 docker-compose.prod.yml
├── ⚙️ .env.example
├── 🚫 .gitignore
├── 🚫 .dockerignore
├── ⚙️ Makefile
└── 📖 README.md
```

---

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
