import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { User, UserRole } from '../types'
import { apiClient, ApiError } from '../services/apiClient'

interface AuthCtx {
  user: User | null
  login: (identifier: string, password: string) => Promise<User>
  logout: () => void
}

const STORAGE_KEY = 'tnut_user'
const TOKEN_KEY = 'tnut_token'

// Thêm hàm decode JWT để lấy role khi backend không trả trong body
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(b64)
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    )
    return JSON.parse(json) as Record<string, unknown>
  } catch {
    return null
  }
}

// Map các biến thể role backend trả về
const ROLE_MAP: Record<string, UserRole> = {
  student: 'student',
  sinhvien: 'student',
  'sinh viên': 'student',
  sv: 'student',
  advisor: 'advisor',
  covan: 'advisor',
  'cố vấn': 'advisor',
  admin: 'admin',
  quantri: 'admin',
  'quản trị': 'admin',
}

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

function persist(user: User | null, token?: string) {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
      if (token) localStorage.setItem(TOKEN_KEY, token)
    } else {
      localStorage.removeItem(STORAGE_KEY)
      localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    /* ignore */
  }
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser)

  const login = useCallback(async (identifier: string, password: string) => {
    const isStudent = /^(HN|SG)/i.test(identifier.trim())

    type LoginRes = {
      success: boolean
      message?: string
      role?: string
      ma_sv?: string
      username?: string
      ho_ten?: string
      token?: string
    }

    try {
      const data: LoginRes = isStudent
        ? await apiClient.post('/auth/student/login', {
            ma_sv: identifier.trim(),
            password,
          })
        : await apiClient.post('/auth/login', {
            username: identifier.trim(),
            password,
          })

      if (!data.success) {
        throw new Error(data.message || 'Tài khoản hoặc mật khẩu không đúng')
      }

      // 1. Ưu tiên role trong body
      let rawRole = (data.role ?? '').toString().trim().toLowerCase()

      // 2. Nếu body không có role -> Decode từ JWT
      if (!rawRole && data.token) {
        const payload = decodeJwtPayload(data.token)
        rawRole = String(payload?.role ?? '').toString().trim().toLowerCase()
      }

      // 3. Map sang UserRole; nếu vẫn không khớp -> fallback theo endpoint
      const userRole: UserRole = ROLE_MAP[rawRole] ?? (isStudent ? 'student' : 'admin')
      
      if (!ROLE_MAP[rawRole]) {
        console.warn('[auth] Không nhận diện được role, fallback theo endpoint:', {
          fromBody: data.role,
          decodedFromJwt: rawRole,
          fallbackUsed: isStudent ? 'student' : 'admin',
        })
      }

      const loggedUser: User = {
        id: data.ma_sv || data.username || 'unknown',
        studentId: data.ma_sv || undefined,
        name: data.ho_ten || data.username || 'Người dùng',
        email: '',
        role: userRole,
      }

      persist(loggedUser, data.token)
      setUser(loggedUser)
      return loggedUser
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        const b = error.body as { message?: string; detail?: string } | undefined
        throw new Error(b?.message || b?.detail || error.message)
      }
      throw error instanceof Error ? error : new Error('Không thể kết nối đến máy chủ')
    }
  }, [])

  const logout = useCallback(() => {
    persist(null)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth phải nằm trong <AuthProvider>')
  return ctx
}