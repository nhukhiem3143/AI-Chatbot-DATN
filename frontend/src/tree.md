# File Tree: AI-Chatbot-DATN

**Generated:** 11/17/2026, 10:01:17 AM
**Root Path:** `/home/chatbot/AI-Chatbot-DATN`

```
├── 📁 backend
│   ├── 📁 ai-service
│   │   ├── 📁 chroma-db
│   │   ├── 📁 intent-config
│   │   ├── 📁 services
│   │   │   └── 🐍 cache.py
│   │   ├── ⚙️ .dockerignore
│   │   ├── 🐳 Dockerfile
│   │   ├── 🐍 ai_engine.py
│   │   ├── ⚙️ bot_config.yml
│   │   ├── 🐍 main.py
│   │   ├── 📄 requirements.txt
│   │   ├── 🐍 student_api.py
│   │   ├── 🐍 test_cli.py
│   │   └── 🐍 text-to-speak.py
│   ├── 📁 data-service
│   │   ├── 📁 src
│   │   │   ├── 📁 api
│   │   │   │   ├── 📄 axiosClient.js
│   │   │   │   └── 📄 sentEmail.js
│   │   │   ├── 📁 config
│   │   │   │   ├── 📄 check_db.js
│   │   │   │   └── 📄 database.js
│   │   │   ├── 📁 middleware
│   │   │   │   └── 📄 authMiddleware.js
│   │   │   ├── 📁 routes
│   │   │   │   ├── 📄 admin.js
│   │   │   │   ├── 📄 advisor.js
│   │   │   │   ├── 📄 auth.js
│   │   │   │   ├── 📄 chatbot.js
│   │   │   │   └── 📄 contact.js
│   │   │   ├── 📁 services
│   │   │   │   ├── 📄 academicService.js
│   │   │   │   ├── 📄 advisorService.js
│   │   │   │   ├── 📄 authService.js
│   │   │   │   ├── 📄 chatService.js
│   │   │   │   ├── 📄 examService.js
│   │   │   │   ├── 📄 ragService.js
│   │   │   │   └── 📄 tuitionService.js
│   │   │   └── 📁 tests
│   │   │       ├── 📝 api.md
│   │   │       ├── 📄 create-admin.js
│   │   │       ├── 📝 new_api.md
│   │   │       ├── 📄 studentService.js
│   │   │       └── 📄 test-example.js
│   │   ├── ⚙️ .dockerignore
│   │   ├── 🐳 Dockerfile
│   │   ├── 📝 README.md
│   │   ├── 📝 api-new.md
│   │   ├── 📝 chatbot_group_apis.md
│   │   ├── 📝 cấu trúc file.md
│   │   ├── 📝 mk-sinhvien.md
│   │   ├── ⚙️ package-lock.json
│   │   ├── ⚙️ package.json
│   │   └── 📄 server.js
│   ├── 📁 intent-service
│   │   ├── 📁 config
│   │   │   ├── ⚙️ abbreviations.json
│   │   │   ├── ⚙️ intents.json
│   │   │   ├── ⚙️ responses.json
│   │   │   └── ⚙️ settings.json
│   │   ├── 📁 dataset
│   │   │   ├── 📁 test
│   │   │   ├── 📁 train
│   │   │   ├── 📁 valid
│   │   │   ├── 📄 dataset_all.csv
│   │   │   └── ⚙️ dataset_all.json
│   │   ├── 📁 logs
│   │   │   └── 📄 unclear_queries.csv
│   │   ├── 📁 models
│   │   │   ├── 📄 intent_classifier.pkl
│   │   │   └── ⚙️ model_info.json
│   │   │   └── 📝 tree.md
│   │   ├── ⚙️ .dockerignore
│   │   ├── 🐳 Dockerfile
│   │   ├── 📝 README.md
│   │   ├── 🐍 app.py
│   │   ├── 📦 dataset.zip
│   │   ├── 🐍 evaluate.py
│   │   ├── 🐍 intent_classifier.py
│   │   ├── 🐍 preprocess.py
│   │   ├── 📄 requirements.txt
│   │   └── 🐍 train.py
│   ├── 📁 rag-service
│   │   ├── 📁 chroma-db
│   │   │   └── 📄 chroma.sqlite3
│   │   ├── 📁 input
│   │   │   ├── ⚙️ .doc_meta.json
│   │   │   ├── 📝 Phuc_luc_IV_V_VI_VII_VIII_kem_QC ĐTTX 2025_18_2_(222).md
│   │   │   ├── 📝 phu_luc_I_II.md
│   │   │   ├── 📝 quy_che_2025.md
│   │   │   └── 📝 so_tay_GVCN_2025.md
│   │   ├── ⚙️ .dockerignore
│   │   ├── 🐳 Dockerfile
│   │   ├── 🐍 build_db.py
│   │   ├── 📝 cách chạy.md
│   │   └── 📄 requirements.txt
│   └── 📝 tree.md
├── 📁 frontend
│   ├── 📁 public
│   ├── 📁 src
│   │   ├── 📁 assets
│   │   │   ├── 📁 icons
│   │   │   └── 📁 sounds
│   │   ├── 📁 components
│   │   │   ├── 📁 Charts
│   │   │   │   ├── 📄 ChartCard.tsx
│   │   │   │   ├── 📄 StatCard.tsx
│   │   │   │   └── 📄 chartTheme.ts
│   │   │   ├── 📁 Chat
│   │   │   │   ├── 📄 BotAvatar.tsx
│   │   │   │   ├── 🎨 Chat.css
│   │   │   │   ├── 📄 ChatInput.tsx
│   │   │   │   ├── 📄 ChatWidget.tsx
│   │   │   │   ├── 📄 DataCards.tsx
│   │   │   │   ├── 📄 Markdown.tsx
│   │   │   │   ├── 📄 MessageBubble.tsx
│   │   │   │   └── 📄 TypingIndicator.tsx
│   │   │   ├── 📁 Layout
│   │   │   │   ├── 📄 AppLayout.tsx
│   │   │   │   ├── 📄 Footer.tsx
│   │   │   │   ├── 🎨 FooterContact.css
│   │   │   │   ├── 📄 Header.tsx
│   │   │   │   ├── 📄 PublicLayout.tsx
│   │   │   │   ├── 📄 Sidebar.tsx
│   │   │   │   ├── 🎨 SidebarLogo.css
│   │   │   │   └── 📄 menus.ts
│   │   │   └── 📄 ProtectedRoute.tsx
│   │   ├── 📁 context
│   │   │   ├── 📄 AuthContext.tsx
│   │   │   └── 📄 demoAccounts.ts
│   │   ├── 📁 hooks
│   │   │   ├── 📄 useAdmin.ts
│   │   │   ├── 📄 useChat.ts
│   │   │   └── 📄 useStudentGroup.ts
│   │   ├── 📁 pages
│   │   │   ├── 📁 admin
│   │   │   │   ├── 📄 AdminDashboard.tsx
│   │   │   │   ├── 🎨 AdminPage.css
│   │   │   │   ├── 📄 AdminPage.tsx
│   │   │   │   ├── 🎨 BotConfigPage.css
│   │   │   │   ├── 📄 BotConfigPage.tsx
│   │   │   │   ├── 📄 DocResultModal.tsx
│   │   │   │   ├── 🎨 QuanLyDiem.css
│   │   │   │   └── 📄 QuanLyDiem.tsx
│   │   │   ├── 📁 advisor
│   │   │   │   ├── 🎨 AdvisorInbox.css
│   │   │   │   └── 📄 AdvisorInbox.tsx
│   │   │   ├── 📁 auth
│   │   │   │   ├── 🎨 Auth.css
│   │   │   │   └── 📄 Login.tsx
│   │   │   ├── 📁 bot
│   │   │   │   ├── 🎨 ChatPage.css
│   │   │   │   ├── 📄 ChatPage.tsx
│   │   │   │   └── 📄 FileUploader.tsx
│   │   │   ├── 📁 home
│   │   │   │   ├── 🎨 HomePage.css
│   │   │   │   └── 📄 HomePage.tsx
│   │   │   ├── 📁 student
│   │   │   │   ├── 📄 InfoList.tsx
│   │   │   │   ├── 📄 PageToolbar.tsx
│   │   │   │   ├── 🎨 StudentExams.css
│   │   │   │   ├── 📄 StudentExams.tsx
│   │   │   │   ├── 🎨 StudentGrades.css
│   │   │   │   ├── 📄 StudentGrades.tsx
│   │   │   │   ├── 🎨 StudentOverview.css
│   │   │   │   ├── 📄 StudentOverview.tsx
│   │   │   │   ├── 🎨 StudentPortal.css
│   │   │   │   ├── 🎨 StudentProfile.css
│   │   │   │   ├── 📄 StudentProfile.tsx
│   │   │   │   ├── 🎨 StudentProgress.css
│   │   │   │   ├── 📄 StudentProgress.tsx
│   │   │   │   ├── 🎨 StudentRegister.css
│   │   │   │   ├── 📄 StudentRegister.tsx
│   │   │   │   ├── 🎨 StudentSidebar.css
│   │   │   │   ├── 🎨 StudentTuition.css
│   │   │   │   └── 📄 StudentTuition.tsx
│   │   │   ├── 📄 AboutPage.tsx
│   │   │   ├── 📄 ContactPage.tsx
│   │   │   └── 📄 PlaceholderPage.tsx
│   │   ├── 📁 services
│   │   │   ├── 📄 adminService.ts
│   │   │   ├── 📄 apiClient.ts
│   │   │   └── 📄 chatService.ts
│   │   ├── 📁 tests
│   │   │   └── 📄 Register.tsx
│   │   ├── 📁 types
│   │   │   └── 📄 index.ts
│   │   ├── 📁 utils
│   │   │   ├── 📄 format.ts
│   │   │   ├── 📄 grade.ts
│   │   │   ├── 📄 groupUtils.ts
│   │   │   └── 📄 sound.ts
│   │   ├── 🎨 App.css
│   │   ├── 📄 App.tsx
│   │   ├── 📄 config.ts
│   │   ├── 🎨 index.css
│   │   ├── 📄 main.tsx
│   │   └── 📄 vite-env.d.ts
│   ├── ⚙️ .dockerignore
│   ├── ⚙️ .gitignore
│   ├── 🐳 Dockerfile
│   ├── 📝 README.md
│   ├── 📄 eslint.config.js
│   ├── 🌐 index.html
│   ├── ⚙️ nginx.conf
│   ├── ⚙️ package-lock.json
│   ├── ⚙️ package.json
│   ├── ⚙️ tsconfig.app.json
│   ├── ⚙️ tsconfig.json
│   ├── ⚙️ tsconfig.node.json
│   └── 📄 vite.config.ts
├── ⚙️ .dockerignore
├── ⚙️ .gitignore
├── 📝 README.md
├── ⚙️ docker-compose.yml
├── ⚙️ package-lock.json
├── ⚙️ package.json
└── 📝 tree.md
```

---

_Generated by FileTree Pro Extension_
