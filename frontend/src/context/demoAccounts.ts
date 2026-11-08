import type { User } from '../types'

/** Tài khoản demo (chỉ dùng khi chưa có backend). */
export const DEMO_ACCOUNTS: Record<string, { password: string; user: User }> = {
  sv: {
    password: '123456',
    user: { id: 'u1', name: 'Nguyễn Như Khiêm', email: 'sv@demo.local', role: 'student', studentId: 'SV1001' },
  },
  covan: {
    password: '123456',
    user: { id: 'u2', name: 'Giảng Viên Hướng Dẫn', email: 'covan@demo.local', role: 'advisor' },
  },
  admin: {
    password: '123456',
    user: { id: 'u3', name: 'Quản trị viên', email: 'admin@demo.local', role: 'admin' },
  },
}

/** Mật khẩu mặc định cho các tài khoản demo. 
Nhập HN231510604001 / duong@123 -> Vào đúng giao diện Sinh viên.

Nhập covan_dhg / covan@123 -> Vào đúng giao diện Cố vấn.

Nhập admin / admin@123 -> Vào đúng giao diện Admin.
**/
