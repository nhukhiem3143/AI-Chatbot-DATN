import type {
  DashboardData,
  DocActionResult,
  DocActionStatus,
  DocCategory,
  DocItem,
  StudentGrade,
  Ticket,
  BotConfigData, // <-- Sửa ở đây
} from '../types'
import { ApiError, apiClient, sleep, withFallback } from './apiClient'
import { dashboardData, gradesData, ticketsData } from './mockData'

/* ---------- Chuẩn hóa kết quả thao tác tài liệu ---------- */
const VALID: DocActionStatus[] = ['created', 'reindexed', 'unchanged', 'deleted', 'failed']

const failed = (message: string, filename?: string, error?: string): DocActionResult => ({
  success: false,
  status: 'failed',
  message,
  filename,
  error,
})

/** Chuẩn hóa response của backend; không bao giờ tự bịa kết quả thành công. */
function normalize(raw: unknown, filename?: string): DocActionResult {
  const r = raw as Partial<DocActionResult> | null
  if (r && typeof r === 'object' && typeof r.success === 'boolean' && r.status && VALID.includes(r.status)) {
    const ok = r.success && r.status !== 'failed'
    return {
      success: ok,
      status: ok ? r.status : 'failed',
      message: r.message ?? '',
      filename: r.filename ?? filename,
      chunks: r.chunks,
      error: r.error,
    }
  }
  return failed('Máy chủ trả về dữ liệu không đúng định dạng', filename)
}

/** Chuyển exception của apiClient thành kết quả "failed" (ưu tiên body JSON do backend trả). */
function fromError(e: unknown, filename?: string): DocActionResult {
  if (e instanceof ApiError) {
    const b = e.body as { success?: unknown } | undefined
    if (b && typeof b === 'object' && typeof b.success === 'boolean') {
      const r = normalize(b, filename)
      return r.success ? failed(e.message, filename) : r
    }
    if (e.status === 401 || e.status === 403) return failed('Bạn không có quyền thực hiện thao tác này', filename)
    if (e.status >= 500) return failed('Máy chủ gặp lỗi khi xử lý tài liệu', filename, e.message)
    return failed(e.message || 'Không thể xử lý tài liệu', filename)
  }
  if (e instanceof TypeError) {
    return failed('Không kết nối được tới máy chủ', filename, (e as Error).message)
  }
  return failed('Không thể xử lý tài liệu', filename, e instanceof Error ? e.message : undefined)
}

async function runDocAction(fn: () => Promise<unknown>, filename?: string): Promise<DocActionResult> {
  try {
    return normalize(await fn(), filename)
  } catch (e) {
    return fromError(e, filename)
  }
}

export const adminService = {
  getDashboard: () =>
    withFallback<DashboardData>(
      () => apiClient.get<DashboardData>('/admin/dashboard'),
      async () => {
        await sleep(350)
        return dashboardData
      },
    ),

  /* ---------- Tài liệu RAG ---------- */
  listDocs: () => apiClient.get<DocItem[]>('/admin/documents'),

  uploadDoc: (file: File, category: DocCategory) => {
    const form = new FormData()
    form.append('file', file)
    form.append('category', category)
    return runDocAction(() => apiClient.postForm<DocActionResult>('/admin/documents', form), file.name)
  },

  reindexDoc: (id: string) =>
    runDocAction(
      () => apiClient.post<DocActionResult>(`/admin/documents/${encodeURIComponent(id)}/reindex`),
      id,
    ),

  deleteDoc: (id: string) =>
    runDocAction(() => apiClient.delete<DocActionResult>(`/admin/documents/${encodeURIComponent(id)}`), id),

  /* ---------- Điểm ---------- */
  listGrades: () =>
    withFallback<StudentGrade[]>(
      () => apiClient.get<StudentGrade[]>('/admin/grades'),
      async () => {
        await sleep(250)
        return gradesData
      },
    ),

  updateGrade: (id: string, score: number) =>
    withFallback<void>(
      () => apiClient.put<void>(`/admin/grades/${id}`, { score }),
      () => undefined,
    ),

  /* ---------- Cố vấn ---------- */
  listTickets: () =>
    withFallback<Ticket[]>(
      () => apiClient.get<Ticket[]>('/advisor/tickets'),
      async () => {
        await sleep(200)
        return ticketsData
      },
    ),

  /* ---------- Cấu hình Bot ---------- */
  getBotConfig: () => apiClient.get<BotConfigData>('/admin/bot/config'),
  updateBotConfig: (config: BotConfigData) => 
    apiClient.post<{ success: boolean; message: string }>('/admin/bot/config', config),
}