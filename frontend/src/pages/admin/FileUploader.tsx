import { useRef, useState, type ReactNode } from 'react'
import { CloudUpload } from 'lucide-react'

interface Props {
  variant?: 'button' | 'dropzone'
  onFiles: (files: File[]) => void
  accept?: string
  multiple?: boolean
  maxSizeMB?: number
  /** variant="button": nội dung nút (icon, chữ...) */
  children?: ReactNode
  /** variant="dropzone": tiêu đề + gợi ý */
  title?: string
  hint?: string
}

/**
 * Chọn / kéo thả tệp. Dùng ở ô chat (variant="button")
 * và ở trang quản lý tài liệu (variant="dropzone").
 */
export default function FileUploader({
  variant = 'button',
  onFiles,
  accept = '.pdf,.doc,.docx,.png,.jpg,.jpeg',
  multiple = true,
  maxSizeMB = 10,
  children,
  title = 'Kéo thả tệp vào đây',
  hint,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [error, setError] = useState('')

  const exts = accept.split(',').map((s) => s.trim().toLowerCase())

  const handle = (list: FileList | null) => {
    if (!list) return
    const ok: File[] = []
    const bad: string[] = []
    Array.from(list).forEach((f) => {
      const ext = '.' + (f.name.split('.').pop() ?? '').toLowerCase()
      if (!exts.includes(ext)) bad.push(`${f.name}: định dạng không hỗ trợ`)
      else if (f.size > maxSizeMB * 1024 * 1024) bad.push(`${f.name}: vượt quá ${maxSizeMB} MB`)
      else ok.push(f)
    })
    setError(bad.join(' · '))
    if (ok.length) onFiles(ok)
    if (inputRef.current) inputRef.current.value = ''
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      hidden
      accept={accept}
      multiple={multiple}
      onChange={(e) => handle(e.target.files)}
    />
  )

  if (variant === 'button') {
    return (
      <label className="uploader-btn" title="Đính kèm tệp">
        {children}
        {input}
      </label>
    )
  }

  return (
    <div>
      <div
        className={`dropzone ${over ? 'over' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files) }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter') inputRef.current?.click() }}
      >
        <span className="dropzone-icon"><CloudUpload size={26} /></span>
        <b>{title}</b>
        <small>{hint ?? `Hỗ trợ ${accept.replace(/\./g, '').toUpperCase().replace(/,/g, ', ')} · tối đa ${maxSizeMB} MB`}</small>
        {input}
      </div>
      {error && <div className="uploader-error">{error}</div>}
    </div>
  )
}
