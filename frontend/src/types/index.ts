export type Role = "guest" | "student" | "advisor" | "admin";
export type UserRole = Exclude<Role, "guest">;

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  studentId?: string;
}

/* ---------- Học vụ ---------- */
export interface GradeRow {
  course: string;
  credits: number;
  score: number;
}

export interface ExamItem {
  course: string;
  date: string;
  time: string;
  room: string;
}

/* ---------- Chat ---------- */
export type CardData =
  | { type: "grades"; title: string; rows: GradeRow[] }
  | { type: "exams"; items: ExamItem[] }
  | { type: "progress"; earned: number; total: number; debts: string[] };

export interface ChatMessage {
  id: string;
  role: "user" | "bot" | "advisor";
  text: string;
  time: string;
  card?: CardData;
  sources?: string[];
  attachments?: string[];
  suggestions?: string[];
  feedback?: "up" | "down";
  escalated?: boolean;
  cta?: "login";
  error?: boolean;
}

export type BotReply = Omit<ChatMessage, "id" | "time">;

export interface Conversation {
  id: string;
  title: string;
  group: "Hôm nay" | "Tuần trước";
  messages: ChatMessage[];
}

/* ---------- Admin ---------- */
export type DocCategory = "Học vụ" | "Tuyển sinh" | "Tài chính" | "Khác";
export type DocStatus = "indexed" | "processing" | "error";

export interface DocItem {
  id: string;
  name: string;
  category: DocCategory;
  uploadedAt: string;
  status: DocStatus;
  size: string;
  chunks: number;
  error?: string;
}

export type DocActionStatus =
  | "created"
  | "reindexed"
  | "unchanged"
  | "deleted"
  | "failed";

export interface DocActionResult {
  success: boolean;
  status: DocActionStatus;
  message: string;
  filename?: string;
  chunks?: number;
  error?: string;
}

export interface StudentGrade {
  id: string;
  studentId: string;
  name: string;
  className: string;
  course: string;
  score: number;
}

export interface DailyStat {
  date: string;
  questions: number;
  botAnswered: number;
  escalated: number;
  avgMs: number;
}

export interface ServiceHealth {
  name: string;
  status: "ok" | "warn" | "down";
  latency: number;
  uptime: number;
  note: string;
}

export interface DashboardData {
  daily: DailyStat[];
  topics: { name: string; value: number }[];
  hours: { label: string; value: number }[];
  services: ServiceHealth[];
  online: number;
  helpfulRate: number;
}

/* ---------- Cố vấn ---------- */
export type TicketStatus = "new" | "doing" | "done";

export interface TicketMessage {
  from: "student" | "bot" | "advisor";
  text: string;
}

export interface Ticket {
  id: string;
  student: string;
  reason: string;
  ago: string;
  status: TicketStatus;
  messages: TicketMessage[];
  draft: string;
  profile: {
    gpa: number;
    credits: string;
    debts: string;
    warning: string;
    gpaHistory: number[];
  };
  note: string;
}

/* ---------- Cấu hình Bot ---------- */
export interface BotSettings {
  confidence_threshold: number;
  margin_threshold: number;
  min_words: number;
  history_turns: number;
  superclass_thresholds: {
    rag: number;
    personal: number;
    llm_rag: number;
    smalltalk: number;
    refuse: number;
    clarify: number;
  };
  [key: string]: any;
}

export interface BotSuggestions {
  enabled: boolean;
  count: number;
  max_tokens: number;
  temperature: number;
  timeout_seconds: number;
  prompt: string;
}

export interface BotResponses {
  [key: string]: string[] | Record<string, string>;
}

export interface BotConfigData {
  system_prompt: string;
  semantic_map: Record<string, string>;
  suggestions: BotSuggestions;
  settings: BotSettings;
  responses: BotResponses;
}

/* ---------- Kiểm thử RAG & SQL ---------- */
export interface RagChunkResult {
  id: string;
  content: string;
  source: string; // Tên file
  score: number; // Điểm tương đồng
  method: "vector" | "bm25" | "rerank"; // Phương pháp tìm kiếm
}

export interface RagTestResponse {
  query: string;
  results: RagChunkResult[];
  execution_time_ms: number;
}

export interface SqlTestResponse {
  query: string;
  intent: string; // Ví dụ: "Tra cứu điểm", "Hỏi quy chế"
  generated_sql: string; // Câu lệnh SQL thực tế bot sinh ra
  raw_data: Record<string, any>[]; // Kết quả thô từ DB
  execution_time_ms: number;
}
