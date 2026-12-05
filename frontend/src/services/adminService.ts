import type {
  DashboardData,
  DocActionResult,
  DocActionStatus,
  DocCategory,
  DocItem,
  StudentGrade,
  Ticket,
  BotConfigData,
  FeedbackItem,
  RagTestResponse,
  SqlTestResponse,
} from "../types";
import { ApiError, apiClient, aiApiClient } from "./apiClient";

/* ---------- Chuẩn hóa kết quả thao tác tài liệu ---------- */
const VALID: DocActionStatus[] = [
  "created",
  "reindexed",
  "unchanged",
  "deleted",
  "failed",
];

const failed = (
  message: string,
  filename?: string,
  error?: string,
): DocActionResult => ({
  success: false,
  status: "failed",
  message,
  filename,
  error,
});

/** Chuẩn hóa response của backend; không bao giờ tự bịa kết quả thành công. */
function normalize(raw: unknown, filename?: string): DocActionResult {
  const r = raw as Partial<DocActionResult> | null;
  if (
    r &&
    typeof r === "object" &&
    typeof r.success === "boolean" &&
    r.status &&
    VALID.includes(r.status)
  ) {
    const ok = r.success && r.status !== "failed";
    return {
      success: ok,
      status: ok ? r.status : "failed",
      message: r.message ?? "",
      filename: r.filename ?? filename,
      chunks: r.chunks,
      error: r.error,
    };
  }
  return failed("Máy chủ trả về dữ liệu không đúng định dạng", filename);
}

/** Chuyển exception của apiClient thành kết quả "failed" (ưu tiên body JSON do backend trả). */
function fromError(e: unknown, filename?: string): DocActionResult {
  if (e instanceof ApiError) {
    const b = e.body as { success?: unknown } | undefined;
    if (b && typeof b === "object" && typeof b.success === "boolean") {
      const r = normalize(b, filename);
      return r.success ? failed(e.message, filename) : r;
    }
    if (e.status === 401 || e.status === 403)
      return failed("Bạn không có quyền thực hiện thao tác này", filename);
    if (e.status >= 500)
      return failed("Máy chủ gặp lỗi khi xử lý tài liệu", filename, e.message);
    return failed(e.message || "Không thể xử lý tài liệu", filename);
  }
  if (e instanceof TypeError) {
    return failed(
      "Không kết nối được tới máy chủ",
      filename,
      (e as Error).message,
    );
  }
  return failed(
    "Không thể xử lý tài liệu",
    filename,
    e instanceof Error ? e.message : undefined,
  );
}

async function runDocAction(
  fn: () => Promise<unknown>,
  filename?: string,
): Promise<DocActionResult> {
  try {
    return normalize(await fn(), filename);
  } catch (e) {
    return fromError(e, filename);
  }
}

/** Thống kê từ ai-service (route thực tế, độ trễ, chất lượng xử lý) */
export interface AiStats {
  total: number;
  routes: { name: string; value: number }[];
  topics: { name: string; value: number }[];
  daily: { date: string; avgMs: number; count: number }[];
  quality: {
    ragHitRate: number | null;
    sqlOkRate: number | null;
    successRate: number | null;
    evalAvg: number | null;
    evalCount: number;
  };
  recent: {
    time: string;
    date: string;
    q: string;
    route: string;
    ms: number;
    ok: boolean;
  }[];
}

export const adminService = {
  /* ---------- Dashboard ---------- */
  getDashboard: () => apiClient.get<DashboardData>("/admin/dashboard"),
  getBadFeedbacks: () => apiClient.get<FeedbackItem[]>('/admin/feedbacks'),
  getAiStats: (days: number) =>
    aiApiClient.get<AiStats>(`/api/admin/stats?days=${days}`),
  /* ---------- Feedback ---------- */

  /* ---------- Tài liệu RAG ---------- */
  listDocs: () => apiClient.get<DocItem[]>("/admin/documents"),

  uploadDoc: (file: File, category: DocCategory) => {
    const form = new FormData();
    form.append("file", file);
    form.append("category", category);
    return runDocAction(
      () => apiClient.postForm<DocActionResult>("/admin/documents", form),
      file.name,
    );
  },

  reindexDoc: (id: string) =>
    runDocAction(
      () =>
        apiClient.post<DocActionResult>(
          `/admin/documents/${encodeURIComponent(id)}/reindex`,
        ),
      id,
    ),

  deleteDoc: (id: string) =>
    runDocAction(
      () =>
        apiClient.delete<DocActionResult>(
          `/admin/documents/${encodeURIComponent(id)}`,
        ),
      id,
    ),

  // Các hàm AI chuyển sang dùng aiApiClient:
  testRag: (query: string, useRerank: boolean = false) =>
    aiApiClient.post<RagTestResponse>("/api/admin/test/rag", {
      query,
      use_rerank: useRerank,
    }),

  testSql: (question: string, ma_sv: string = "") =>
    aiApiClient.post<SqlTestResponse>("/api/admin/test/sql", {
      question,
      ma_sv,
    }),

  loadReranker: () =>
    aiApiClient.post<{ success: boolean; message: string }>(
      "/api/admin/load-reranker",
    ),

  // Thêm vào object adminService
  evaluateGenerate: (question: string) =>
    aiApiClient.post<{ answer: string; context: string }>(
      "/api/admin/evaluate/generate",
      { question },
    ),

  evaluateSave: (data: {
    question: string;
    answer: string;
    context: string;
    score: number;
    feedback: string;
  }) =>
    aiApiClient.post<{ success: boolean; message: string }>(
      "/api/admin/evaluate/save",
      data,
    ),

  evaluateList: () => aiApiClient.get<any[]>("/api/admin/evaluate/list"),

  // Thêm vào object adminService:
  // Quản lý Sinh viên
  listStudents: () => apiClient.get<any[]>("/admin/students"),

  // Quản lý Người dùng
  listUsers: () => apiClient.get<any[]>("/admin/users"),
  updateUserStatus: (id: string, is_active: number) =>
    apiClient.put<void>(`/admin/users/${id}/status`, { is_active }),

  // Nhật ký (Logs)
  listLogs: () => apiClient.get<any[]>("/admin/logs"),

  /* ---------- Điểm ---------- */
listGrades: (ma_sv?: string) =>
  apiClient.get<StudentGrade[]>(
    `/admin/grades${ma_sv ? `?ma_sv=${encodeURIComponent(ma_sv)}` : ""}`,
  ),

  updateGrade: (data: {
    ma_sv: string;
    ma_lop_hp: string;
    lan_hoc: number;
    diem_thanh_phan: number | null;
    diem_thi: number | null;
  }) =>
    apiClient.put<{ success: boolean; message: string; grade: StudentGrade }>(
      "/admin/grades",
      data,
    ),
  /* ---------- Cố vấn ---------- */
  listTickets: () => apiClient.get<Ticket[]>("/advisor/tickets"),

  /* ---------- Cấu hình Bot ---------- */
  getBotConfig: () => apiClient.get<BotConfigData>("/admin/bot/config"),
  updateBotConfig: (config: BotConfigData) =>
    apiClient.post<{ success: boolean; message: string }>(
      "/admin/bot/config",
      config,
    ),
};
