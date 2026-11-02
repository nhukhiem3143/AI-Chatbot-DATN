import { useEffect, useRef } from 'react'
import { CheckCircle2, Info, XCircle } from 'lucide-react'
import type { DocActionResult } from '../../types'

export type NoticeTone = 'success' | 'info' | 'error'
export type NoticeAction = 'upload' | 'reindex' | 'delete'

export interface Notice {
  tone: NoticeTone
  title: string
  message: string
  detail?: string
  badge: string
}

const ICON = { success: CheckCircle2, info: Info, error: XCircle }
const LABEL: Record<NoticeAction, string> = {
  upload: 'Upload tài liệu',
  reindex: 'Index lại tài liệu',
  delete: 'Xóa tài liệu',
}

/** Chuyển kết quả backend thành nội dung thông báo (thành công / không thay đổi / thất bại). */
export function buildNotice(results: DocActionResult[], action: NoticeAction): Notice {
  const label = LABEL[action]

  if (results.length === 1) {
    const r = results[0]

    if (!r.success) {
      return {
        tone: 'error',
        badge: 'Thất bại',
        title: `${label} thất bại`,
        message: r.message || 'Không thể xử lý tài liệu. Vui lòng kiểm tra và thử lại.',
        detail: [r.filename, r.error].filter(Boolean).join(' — ') || undefined,
      }
    }
    if (r.status === 'unchanged') {
      return {
        tone: 'info',
        badge: 'Không thay đổi',
        title: 'Tài liệu không có thay đổi',
        message: 'Nội dung trùng với phiên bản hiện tại. Không cần xử lý lại.',
        detail: r.filename,
      }
    }
    return {
      tone: 'success',
      badge: 'Thành công',
      title: `${label} thành công`,
      message:
        action === 'delete'
          ? 'Tài liệu đã được xóa khỏi cơ sở dữ liệu vector.'
          : 'Tài liệu đã được xử lý và cập nhật vào cơ sở dữ liệu vector.',
      detail: [r.filename, r.chunks ? `${r.chunks} đoạn` : ''].filter(Boolean).join(' · ') || undefined,
    }
  }

  // Nhiều file một lần
  const ok = results.filter((r) => r.success && r.status !== 'unchanged').length
  const same = results.filter((r) => r.success && r.status === 'unchanged').length
  const bad = results.filter((r) => !r.success)
  const parts = [
    ok > 0 && `${ok} thành công`,
    same > 0 && `${same} không thay đổi`,
    bad.length > 0 && `${bad.length} thất bại`,
  ].filter(Boolean)

  return {
    tone: bad.length ? 'error' : ok ? 'success' : 'info',
    badge: bad.length ? 'Có lỗi' : ok ? 'Thành công' : 'Không thay đổi',
    title: `Đã xử lý ${results.length} tài liệu`,
    message: parts.join(' · '),
    detail: bad.length
      ? bad.map((b) => `${b.filename ?? '?'}: ${b.error || b.message}`).join('\n')
      : undefined,
  }
}

interface Props {
  notice: Notice | null
  onClose: () => void
}

/** Modal thông báo kết quả ở giữa màn hình, nền phủ mờ. */
export default function DocResultModal({ notice, onClose }: Props) {
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!notice) return
    btn.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [notice, onClose])

  if (!notice) return null
  const Icon = ICON[notice.tone]

  return (
    <div className="result-overlay" onClick={onClose}>
      <div
        className={`result-modal ${notice.tone}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="result-title"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="result-ico"><Icon size={34} strokeWidth={2} /></span>
        <h2 id="result-title">{notice.title}</h2>
        <p>{notice.message}</p>
        {notice.detail && <pre className="result-detail">{notice.detail}</pre>}
        <span className="result-badge">{notice.badge}</span>
        <button ref={btn} className="btn btn-primary" onClick={onClose}>Đóng</button>
      </div>
    </div>
  )
}