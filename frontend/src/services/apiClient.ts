const BASE: string = import.meta.env.VITE_API_URL ?? "/api";
const AI_BASE: string = import.meta.env.VITE_AI_URL || "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  body?: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem("tnut_token");
  } catch {
    return null;
  }
}

function clearAuth() {
  try {
    localStorage.removeItem("tnut_token");
    localStorage.removeItem("tnut_user");
  } catch {
    /* ignore */
  }
}

async function readJson(res: Response): Promise<unknown> {
  try {
    const text = await res.text();
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

// Thêm tham số thứ 3: baseUrl: string = BASE
async function request<T>(
  path: string,
  init: RequestInit = {},
  baseUrl: string = BASE,
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    // Sử dụng baseUrl thay vì BASE
    res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  } catch {
    // Lỗi mạng / mất kết nối tới BE
    throw new ApiError("Không thể kết nối đến máy chủ", 0);
  }

  const body = await readJson(res);

  // Token hết hạn / chưa đăng nhập -> đá về /login
  if (res.status === 401) {
    clearAuth();
    if (
      typeof window !== "undefined" &&
      window.location.pathname !== "/login"
    ) {
      window.location.href = "/login";
    }
  }

  if (!res.ok) {
    const b = body as
      | { message?: unknown; detail?: unknown; error?: unknown }
      | undefined;
    const msg =
      (typeof b?.message === "string" && b.message) ||
      (typeof b?.detail === "string" && b.detail) ||
      (typeof b?.error === "string" && b.error) ||
      res.statusText ||
      "Request failed";
    throw new ApiError(msg, res.status, body);
  }

  return body as T;
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  postForm: <T>(path: string, form: FormData) =>
    request<T>(path, { method: "POST", body: form }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

export const sleep = (ms: number) =>
  new Promise<void>((r) => setTimeout(r, ms));

// Client dành riêng cho ai-service (Python)
export const aiApiClient = {
  get: <T>(path: string) => request<T>(path, {}, AI_BASE),
  post: <T>(path: string, body?: unknown) =>
    request<T>(
      path,
      {
        method: "POST",
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      AI_BASE,
    ),
};
