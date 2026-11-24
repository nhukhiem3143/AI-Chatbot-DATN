# File Tree: AI-Chatbot-DATN

**Generated:** 11/24/2026, 6:34:43 PM
**Root Path:** `/home/chatbot/AI-Chatbot-DATN`

```
├── 📁 data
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
│   │   ├── ⚙️ evaluations.json
│   │   ├── 🐍 main.py
│   │   ├── 📄 requirements.txt
│   │   ├── 📄 route_logs.jsonl
│   │   ├── 🐍 student_api.py
│   │   ├── 🐍 test-retrieval.py
│   │   └── 🐍 test_cli.py
│   ├── 📁 data-service
│   │   ├── 📁 src
│   │   │   ├── 📁 api
│   │   │   │   ├── 📄 axiosClient.js
│   │   │   │   └── 📄 sentEmail.js
│   │   │   ├── 📁 config
│   │   │   │   ├── 📄 check_db.js
│   │   │   │   └── 📄 database.js
│   │   │   ├── 📁 middleware
│   │   │   │   ├── 📄 apiLogger.js
│   │   │   │   └── 📄 authMiddleware.js
│   │   │   ├── 📁 routes
│   │   │   │   ├── 📄 admin.js
│   │   │   │   ├── 📄 advisor.js
│   │   │   │   ├── 📄 advisorChat.js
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
│   │   │   ├── 📁 train
│   │   │   ├── 📁 valid
│   │   │   ├── 📁 test
│   │   ├── 📁 logs
│   │   │   └── 📄 unclear_queries.csv
│   │   ├── 📁 models
│   │   │   ├── 📄 intent_classifier.pkl
│   │   │   └── ⚙️ model_info.json
│   │   ├── 📁 reports
│   │   ├── ⚙️ .dockerignore
│   │   ├── 🐳 Dockerfile
│   │   ├── 📝 README.md
│   │   ├── 🐍 app.py
│   │   ├── 🐍 evaluate.py
│   │   ├── 🐍 intent_classifier.py
│   │   ├── 🐍 preprocess.py
│   │   ├── 📄 requirements.txt
│   │   └── 🐍 train.py
│   └── 📁 rag-service
│       ├── 📁 chroma-db
│       │   └── 📄 chroma.sqlite3
│       ├── 📁 input
│       │   ├── ⚙️ .doc_meta.json
│       │   ├── 📝 Phuc_luc_IV_V_VI_VII_VIII_kem_QC ĐTTX 2025_18_2_(222).md
│       │   ├── 📝 phu_luc_I_II.md
│       │   ├── 📝 quy_che_2025.md
│       │   └── 📝 so_tay_GVCN_2025.md
│       ├── ⚙️ .dockerignore
│       ├── 🐳 Dockerfile
│       ├── 🐍 build_db.py
│       ├── 📝 cách chạy.md
│       └── 📄 requirements.txt
├── 📁 frontend
│   ├── 📁 public
│   │   ├── 🖼️ anh-truong.jpg
│   │   ├── 🖼️ bot.jpg
│   │   ├── 🖼️ bot_icon.jpg
│   │   ├── 📄 chat-widget.js
│   │   ├── 🖼️ erd.png
│   │   ├── 🖼️ etali.png
│   │   ├── 🖼️ favicon.svg
│   │   ├── 🖼️ icon.gif
│   │   ├── 🖼️ icon.png
│   │   ├── 🖼️ icon_dong.gif
│   │   ├── 🖼️ logo.png
│   │   ├── 🖼️ logo_title.png
│   │   ├── 🖼️ tnut.png
│   │   └── 🖼️ vite.svg
│   ├── 📁 src
│   │   ├── 📁 assets
│   │   │   ├── 📁 icons
│   │   │   │   ├── 🖼️ admin.png
│   │   │   │   ├── 🖼️ bot-logo.png
│   │   │   │   ├── 🖼️ bot.gif
│   │   │   │   ├── 🖼️ campus.jpg
│   │   │   │   ├── 🖼️ chat-icon-noback.gif
│   │   │   │   ├── 🖼️ chat-icon.gif
│   │   │   │   ├── 🖼️ chat-icon2.gif
│   │   │   │   ├── 🖼️ co-van.png
│   │   │   │   ├── 🖼️ cũng xịn.png
│   │   │   │   ├── 🖼️ hoctap.png
│   │   │   │   ├── 🖼️ học.png
│   │   │   │   ├── 🖼️ logo-bot.png
│   │   │   │   ├── 🖼️ logo-side.png
│   │   │   │   ├── 🖼️ logo-sidebar.png
│   │   │   │   ├── 🖼️ logo-tnut.png
│   │   │   │   ├── 🖼️ logo.jpg
│   │   │   │   ├── 🖼️ logo.png
│   │   │   │   ├── 🖼️ logo.svg
│   │   │   │   ├── 🖼️ logo_etali.png
│   │   │   │   ├── 🖼️ react.svg
│   │   │   │   ├── 🖼️ sinh-vien.png
│   │   │   │   ├── 🖼️ student.gif
│   │   │   │   ├── 🖼️ sv.gif
│   │   │   │   ├── 🖼️ tnut.png
│   │   │   │   └── 🖼️ user.png
│   │   │   └── 📁 sounds
│   │   │       ├── ⚙️ .gitkeep
│   │   │       ├── 🎵 back.mp3
│   │   │       ├── 🎵 go_phim.mp3
│   │   │       ├── 🎵 nhan.mp3
│   │   │       ├── 🎵 receive.mp3
│   │   │       ├── 🎵 send.mp3
│   │   │       ├── 🎵 ting.mp3
│   │   │       └── 🎵 tinh_tinh.mp3
│   │   ├── 📁 components
│   │   │   ├── 📁 Charts
│   │   │   │   ├── 📄 ChartCard.tsx
│   │   │   │   ├── 📄 StatCard.tsx
│   │   │   │   └── 📄 chartTheme.ts
│   │   │   ├── 📁 Chat
│   │   │   │   ├── 📄 BotAvatar.tsx
│   │   │   │   ├── 🎨 Chat.css
│   │   │   │   ├── 🎨 ChatInput.css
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
│   │   │   ├── 📄 ChatContext.tsx
│   │   │   └── 📄 UnreadContext.tsx
│   │   ├── 📁 hooks
│   │   │   ├── 📄 useAdmin.ts
│   │   │   └── 📄 useStudentGroup.ts
│   │   ├── 📁 pages
│   │   │   ├── 📁 admin
│   │   │   │   ├── 📄 AdminDashboard.tsx
│   │   │   │   ├── 📄 AdminLogsPage.tsx
│   │   │   │   ├── 🎨 AdminPage.css
│   │   │   │   ├── 📄 AdminPage.tsx
│   │   │   │   ├── 📄 AdminStudentsPage.tsx
│   │   │   │   ├── 📄 AdminUsersPage.tsx
│   │   │   │   ├── 🎨 BotConfigPage.css
│   │   │   │   ├── 📄 BotConfigPage.tsx
│   │   │   │   ├── 📄 DocResultModal.tsx
│   │   │   │   ├── 📄 EvaluatePage.tsx
│   │   │   │   ├── 📄 FileUploader.tsx
│   │   │   │   ├── 📄 TestRagPage.tsx
│   │   │   │   └── 📄 TestSqlPage.tsx
│   │   │   ├── 📁 advisor
│   │   │   │   ├── 📄 AdvisorChat.tsx
│   │   │   │   ├── 🎨 AdvisorInbox.css
│   │   │   │   ├── 📄 AdvisorInbox.tsx
│   │   │   │   ├── 🎨 AdvisorPages.css
│   │   │   │   ├── 📄 AdvisorReports.tsx
│   │   │   │   ├── 📄 AdvisorStudents.tsx
│   │   │   │   ├── 🎨 DirectChat.css
│   │   │   │   └── 📄 DirectChat.tsx
│   │   │   ├── 📁 auth
│   │   │   │   ├── 🎨 Auth.css
│   │   │   │   └── 📄 Login.tsx
│   │   │   ├── 📁 bot
│   │   │   │   ├── 🎨 ChatPage.css
│   │   │   │   ├── 📄 ChatPage.tsx
│   │   │   │   ├── 🎨 ConversationList.css
│   │   │   │   └── 📄 ConversationList.tsx
│   │   │   ├── 📁 home
│   │   │   │   ├── 🎨 HomePage.css
│   │   │   │   └── 📄 HomePage.tsx
│   │   │   ├── 📁 student
│   │   │   │   ├── 📄 InfoList.tsx
│   │   │   │   ├── 📄 PageToolbar.tsx
│   │   │   │   ├── 🎨 StudentAdvisor.css
│   │   │   │   ├── 📄 StudentAdvisor.tsx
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
│   │   │   ├── 📄 advisorChatService.ts
│   │   │   ├── 📄 advisorInboxService.ts
│   │   │   ├── 📄 apiClient.ts
│   │   │   └── 📄 chatService.ts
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
└── ⚙️ package.json
```

---

_Generated by FileTree Pro Extension_
