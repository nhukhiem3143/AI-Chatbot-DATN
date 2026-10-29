import { useCallback, useEffect, useState } from 'react'
import { adminService } from '../services/adminService'
import type { DashboardData, DocCategory, DocItem, StudentGrade, Ticket } from '../types'

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  useEffect(() => {
    let alive = true
    adminService.getDashboard().then((d) => alive && setData(d))
    return () => { alive = false }
  }, [])
  return { data, loading: data === null }
}

export function useDocs() {
  const [docs, setDocs] = useState<DocItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    adminService.listDocs().then((d) => {
      if (!alive) return
      setDocs(d)
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  const setStatus = useCallback((id: string, status: DocItem['status'], chunks?: number) => {
    setDocs((ds) => ds.map((d) => (d.id === id ? { ...d, status, chunks: chunks ?? d.chunks } : d)))
  }, [])

  // Demo: giả lập quá trình index xong sau ~2.5s. Khi nối backend thật, thay bằng polling trạng thái.
  const finishLater = useCallback(
    (id: string) => setTimeout(() => setStatus(id, 'indexed', 20 + Math.floor(Math.random() * 120)), 2500),
    [setStatus],
  )

  const upload = useCallback(async (files: File[], category: DocCategory) => {
    for (const f of files) {
      const doc = await adminService.uploadDoc(f, category)
      setDocs((ds) => [doc, ...ds])
      finishLater(doc.id)
    }
  }, [finishLater])

  const reindex = useCallback(async (id: string) => {
    setStatus(id, 'processing')
    await adminService.reindexDoc(id)
    finishLater(id)
  }, [finishLater, setStatus])

  const remove = useCallback(async (id: string) => {
    await adminService.deleteDoc(id)
    setDocs((ds) => ds.filter((d) => d.id !== id))
  }, [])

  return { docs, loading, upload, reindex, remove }
}

export function useGrades() {
  const [rows, setRows] = useState<StudentGrade[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    adminService.listGrades().then((d) => {
      if (!alive) return
      setRows(d)
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  const update = useCallback(async (id: string, score: number) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, score } : r)))
    await adminService.updateGrade(id, score)
  }, [])

  return { rows, loading, update }
}

export function useTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    adminService.listTickets().then((d) => {
      if (!alive) return
      setTickets(d)
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  const patch = useCallback((id: string, fn: (t: Ticket) => Ticket) => {
    setTickets((ts) => ts.map((t) => (t.id === id ? fn(t) : t)))
  }, [])

  return { tickets, loading, patch }
}
