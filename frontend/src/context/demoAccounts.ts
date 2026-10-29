import type { User } from '../types'

/** Tài khoản demo (chỉ dùng khi chưa có backend). */
export const DEMO_ACCOUNTS: Record<string, { password: string; user: User }> = {
  sv: {
    password: '123456',
    user: { id: 'u1', name: 'Nguyễn Văn A', email: 'sv@demo.local', role: 'student', studentId: 'SV1001' },
  },
  covan: {
    password: '123456',
    user: { id: 'u2', name: 'Trần Minh Đức', email: 'covan@demo.local', role: 'advisor' },
  },
  admin: {
    password: '123456',
    user: { id: 'u3', name: 'Quản trị viên', email: 'admin@demo.local', role: 'admin' },
  },
}
