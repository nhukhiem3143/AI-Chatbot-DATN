/** Thông tin chung của site. Cập nhật các giá trị [ ] cho đúng thực tế. */
export const SITE = {
  shortName: 'TNUT',
  fullName: 'Trường Đại học Kỹ thuật Công nghiệp',
  program: 'Đào tạo từ xa',
  address: '[Địa chỉ trường]',
  hotline: '[Hotline]',
  email: '[Email liên hệ]',
  hours: 'Thứ 2 – Thứ 6 · 7:30 – 17:00',
}

// Cấu hình âm thanh chat. Nếu muốn tắt âm, đặt CHAT_SOUND = false
export const CHAT_SOUND = true
export const CHAT_SOUND_VOLUME = 0.6

/** Mã sự kiện để các trang điều khiển ChatWidget từ bên ngoài. */
export const CHAT_EVENTS = {
  open: 'tnut:open-chat',
  ask: 'tnut:ask',
}

/**
 * Địa chỉ ai-service. Để trống = gọi cùng origin (/api/chat):
 *  - dev: Vite proxy chuyển tới VITE_PROXY_TARGET
 *  - Docker: nginx chuyển tới ai-service:8000
 * Chỉ đặt giá trị (vd http://localhost:8000) khi muốn gọi thẳng, lúc đó ai-service phải bật CORS.
 */
export const AI_URL: string = (import.meta.env.VITE_AI_URL ?? '').replace(/\/$/, '')

/** true = trả lời giả lập, không gọi ai-service (để demo giao diện khi chưa chạy backend). */
export const CHAT_MOCK: boolean = import.meta.env.VITE_CHAT_MOCK === 'true'
