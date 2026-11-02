const BASE: string = import.meta.env.VITE_API_URL ?? '/api'
// Mặc định dùng dữ liệu mẫu; đặt VITE_USE_MOCK=false để gọi API thật
const FORCE_MOCK: boolean = import.meta.env.VITE_USE_MOCK !== 'false'

export class ApiError extends Error {
  status: number
  /** Body JSON backend trả về khi lỗi (nếu có), vd {success:false,status:'failed',message:'...'} */
  body?: unknown
  constructor(message: string, status: number, body?: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem('tnut_token')
  } catch {
    return null
  }
}

/** Đọc body JSON một cách an toàn (body rỗng hoặc không phải JSON -> undefined). */
async function readJson(res: Response): Promise<unknown> {
  try {
    const text = await res.text()
    return text ? JSON.parse(text) : undefined
  } catch {
    return undefined
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const res = await fetch(`${BASE}${path}`, { ...init, headers })
  const body = await readJson(res)

  if (!res.ok) {
    const b = body as { message?: unknown; detail?: unknown } | undefined
    const msg =
      (typeof b?.message === 'string' && b.message) ||
      (typeof b?.detail === 'string' && b.detail) ||
      res.statusText ||
      'Request failed'
    throw new ApiError(msg, res.status, body)
  }
  return body as T
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  postForm: <T>(path: string, form: FormData) => request<T>(path, { method: 'POST', body: form }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}

/**
 * Gọi API thật; nếu backend chưa chạy / lỗi mạng thì rơi về dữ liệu mẫu
 * để giao diện luôn demo được. Đặt VITE_USE_MOCK=true để luôn dùng dữ liệu mẫu.
 */
export async function withFallback<T>(
  call: () => Promise<T>,
  fallback: () => T | Promise<T>,
): Promise<T> {
  if (FORCE_MOCK) return fallback()
  try {
    return await call()
  } catch {
    return fallback()
  }
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))