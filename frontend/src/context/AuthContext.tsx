import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { User, UserRole } from '../types'
import { apiClient, sleep, withFallback } from '../services/apiClient'
import { DEMO_ACCOUNTS } from './demoAccounts'

interface RegisterInput {
  name: string
  studentId: string
  email: string
  password: string
}

interface AuthCtx {
  user: User | null
  login: (username: string, password: string) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => void
}

const STORAGE_KEY = 'tnut_user'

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
      if (token) localStorage.setItem('tnut_token', token)
    } else {
      localStorage.removeItem(STORAGE_KEY)
      localStorage.removeItem('tnut_token')
    }
  } catch {
    /* bỏ qua nếu trình duyệt chặn storage */
  }
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser)

  const login = useCallback(async (username: string, password: string) => {
    const res = await withFallback<{ token: string; user: User }>(
      () => apiClient.post('/auth/login', { username, password }),
      async () => {
        await sleep(500)
        const acc = DEMO_ACCOUNTS[username.trim().toLowerCase()]
        if (!acc || acc.password !== password) throw new Error('Sai tên đăng nhập hoặc mật khẩu')
        return { token: 'demo-token', user: acc.user }
      },
    )
    persist(res.user, res.token)
    setUser(res.user)
    return res.user
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const res = await withFallback<{ token: string; user: User }>(
      () => apiClient.post('/auth/register', input),
      async () => {
        await sleep(600)
        return {
          token: 'demo-token',
          user: { id: `u${Date.now()}`, name: input.name, email: input.email, role: 'student' as UserRole, studentId: input.studentId },
        }
      },
    )
    persist(res.user, res.token)
    setUser(res.user)
    return res.user
  }, [])

  const logout = useCallback(() => {
    persist(null)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth phải nằm trong <AuthProvider>')
  return ctx
}
