import type { DashboardData, DocCategory, DocItem, StudentGrade, Ticket } from '../types'
import { apiClient, sleep, withFallback } from './apiClient'
import { dashboardData, docsData, gradesData, ticketsData } from './mockData'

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
  listDocs: () =>
    withFallback<DocItem[]>(
      () => apiClient.get<DocItem[]>('/admin/documents'),
      async () => {
        await sleep(250)
        return docsData
      },
    ),

  uploadDoc: (file: File, category: DocCategory) =>
    withFallback<DocItem>(
      () => {
        const form = new FormData()
        form.append('file', file)
        form.append('category', category)
        return apiClient.postForm<DocItem>('/admin/documents', form)
      },
      async () => {
        await sleep(400)
        const kb = file.size / 1024
        return {
          id: `d${Date.now()}`,
          name: file.name,
          category,
          uploadedAt: new Date().toLocaleDateString('vi-VN'),
          status: 'processing',
          size: kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`,
          chunks: 0,
        }
      },
    ),

  reindexDoc: (id: string) =>
    withFallback<void>(
      () => apiClient.post<void>(`/admin/documents/${id}/reindex`),
      () => sleep(300),
    ),

  deleteDoc: (id: string) =>
    withFallback<void>(
      () => apiClient.delete<void>(`/admin/documents/${id}`),
      () => sleep(200),
    ),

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
}
