Chatbot_tnut/
├── 📂 frontend/ # React + Vite + TypeScript
│ ├── 📂 public/
│ ├── 📂 src/
│ │ ├── 📂 assets/
│ │ │ ├── 📂 icons/
│ │ │ └── 📂 sounds/
│ │ ├── 📂 components/
│ │ │ ├── 📂 Layout/
│ │ │ │ ├── 📄 Footer.tsx
│ │ │ │ └── 📄 Header.tsx
│ │ │ └── 📄 ProtectedRoute.tsx
│ │ ├── 📂 context/
│ │ │ └── 📄 AuthContext.tsx
│ │ ├── 📂 hooks/
│ │ │ ├── 📄 useAdmin.ts
│ │ │ └── 📄 useChat.ts
│ │ ├── 📂 pages/
│ │ │ ├── 📂 admin/
│ │ │ │ ├── 📄 AdminDashboard.tsx
│ │ │ │ ├── 🎨 AdminPage.css
│ │ │ │ ├── 📄 AdminPage.tsx
│ │ │ │ ├── 🎨 QuanLyDiem.css
│ │ │ │ └── 📄 QuanLyDiem.tsx
│ │ │ ├── 📂 auth/
│ │ │ │ ├── 📄 Login.tsx
│ │ │ │ └── 📄 Register.tsx
│ │ │ ├── 📂 bot/
│ │ │ │ ├── 🎨 ChatPage.css
│ │ │ │ ├── 📄 ChatPage.tsx
│ │ │ │ └── 📄 FileUploader.tsx
│ │ │ ├── 📂 home/
│ │ │ │ ├── 🎨 HomePage.css
│ │ │ │ └── 📄 HomePage.tsx
│ │ │ ├── 📄 AboutPage.tsx
│ │ │ └── 📄 ContactPage.tsx
│ │ ├── 📂 services/
│ │ │ ├── 📄 adminService.ts
│ │ │ ├── 📄 apiClient.ts
│ │ │ └── 📄 chatService.ts
│ │ ├── 🎨 App.css
│ │ ├── 📄 App.tsx
│ │ ├── 🎨 index.css
│ │ └── 📄 main.tsx
│ ├── 🌐 index.html
│ ├── 📄 eslint.config.js
│ ├── ⚙️ package.json
│ ├── ⚙️ package-lock.json
│ ├── ⚙️ tsconfig.app.json
│ ├── ⚙️ tsconfig.json
│ ├── ⚙️ tsconfig.node.json
│ ├── 📄 vite.config.ts
│ └── 🐳 Dockerfile
│
├── backend/ # Node.js API + MySQL
│ ├── src/
│ │ ├── config/
│ │ │ ├── db.js
│ │ │ ├── redis.js
│ │ │ └── env.js
│ │ ├── routes/
│ │ │ ├── auth.js
│ │ │ ├── chat.js
│ │ │ ├── student.js
│ │ │ └── admin.js
│ │ ├── controllers/
│ │ │ ├── auth.js
│ │ │ ├── chat.js
│ │ │ ├── student.js
│ │ │ └── admin.js
│ │ ├── services/
│ │ │ ├── auth.js
│ │ │ ├── student.js
│ │ │ ├── academic.js
│ │ │ └── aiClient.js
│ │ ├── middleware/
│ │ │ ├── auth.js
│ │ │ ├── roles.js
│ │ │ └── rateLimit.js
│ │ ├── db/
│ │ │ ├── queries/
│ │ │ └── migrations/
│ │ └── app.js
│ ├── server.js
│ ├── package.json
│ └── Dockerfile
│
├── ai_engine/ # FastAPI + AI
│ ├── app/
│ │ ├── api/
│ │ │ ├── chat.py
│ │ │ └── health.py
│ │ ├── intent/
│ │ │ ├── classifier.py
│ │ │ ├── preprocess.py
│ │ │ └── router.py
│ │ ├── rag/
│ │ │ ├── loader.py
│ │ │ ├── chunker.py
│ │ │ ├── embedder.py
│ │ │ ├── retriever.py
│ │ │ └── reranker.py
│ │ ├── llm/
│ │ │ ├── client.py
│ │ │ └── prompts.py
│ │ ├── pipelines/
│ │ │ ├── orchestrator.py
│ │ │ └── synthesizer.py
│ │ ├── core/
│ │ │ ├── config.py
│ │ │ └── cache.py
│ │ └── main.py
│ ├── config/
│ │ ├── intents.json
│ │ ├── settings.json
│ │ ├── responses.json
│ │ ├── abbreviations.json
│ │ └── prompts.json
│ ├── models/
│ │ └── intent_classifier.pkl
│ ├── dataset/
│ │ ├── train/
│ │ ├── valid/
│ │ └── test/
│ ├── training/
│ │ ├── train.py
│ │ └── evaluate.py
│ ├── documents/
│ ├── reports/
│ ├── requirements.txt
│ └── Dockerfile
│
├── database/
│ └── init.sql
├── infra/
│ ├── nginx/
│ │ └── nginx.conf
│ └── redis/
│ └── redis.conf
├── docker-compose.yml
├── .env # CẤU HÌNH CHUNG (không commit)
├── .env.example # File mẫu (đưa lên GitHub)
├── .gitignore
├── .dockerignore
└── README.md
