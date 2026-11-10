import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiClient } from '../services/apiClient'

export type GroupKey = 'academic' | 'schedule' | 'profile' | 'progress' | 'financial'

// 5 API nhóm của data-service: /api/chatbot/student/:ma_sv/<group>
const GROUP_PATH: Record<GroupKey, string> = {
  academic: 'academic-group',
  schedule: 'schedule-group',
  profile: 'profile-group',
  progress: 'progress-group',
  financial: 'financial-group',
}

/** Gọi 1 API nhóm cho sinh viên đang đăng nhập. Trả { data, loading, error, reload }. */
export function useStudentGroup(key: GroupKey) {
  const { user } = useAuth()
  const studentId = user?.studentId
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reqId = useRef(0)

  const load = useCallback(async () => {
    const id = ++reqId.current // bỏ qua kết quả của request cũ nếu có request mới
    if (!studentId) {
      setLoading(false)
      setError('Tài khoản chưa có mã sinh viên (user.studentId) nên không thể tải dữ liệu học vụ.')
      return
    }
    setLoading(true)
    setError('')
    try {
      // apiClient trả nguyên body { success, data } -> lấy .data
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await apiClient.get<any>(
        `/chatbot/student/${encodeURIComponent(studentId)}/${GROUP_PATH[key]}`,
      )
      if (id !== reqId.current) return
      setData(res?.data ?? null)
    } catch (err) {
      if (id !== reqId.current) return
      console.error(`Lỗi tải ${GROUP_PATH[key]}:`, err)
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu')
    } finally {
      if (id === reqId.current) setLoading(false)
    }
  }, [studentId, key])

  useEffect(() => {
    load()
  }, [load])

  return { data, loading, error, reload: load, studentId }
}
