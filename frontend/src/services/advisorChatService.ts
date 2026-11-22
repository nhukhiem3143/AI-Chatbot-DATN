import { apiClient } from "./apiClient";

export interface DirectMessage {
  id: string;
  sender: "student" | "advisor";
  kind: "text" | "forward";
  content: string;
  /** với kind = forward: câu hỏi của sinh viên ngay trước câu trả lời của bot */
  refQuestion: string | null;
  at: string;
  read: boolean;
}

export interface Contact {
  maSv: string;
  hoTen: string;
  maLop: string | null;
  tenLop: string | null;
  lastContent: string;
  lastSender: "student" | "advisor" | null;
  lastAt: string | null;
  unread: number;
}

export interface StudentProfile {
  maSv: string;
  hoTen: string;
  email: string | null;
  sdt: string | null;
  trangThai: string | null;
  namNhapHoc: number | null;
  maCtdt: string | null;
  maLop: string | null;
  tenLop: string | null;
  gpa: number | null;
  credits: number | null;
  debts: number;
  warning: string | null;
  gpaHistory: number[];
}

export interface ChatDetail {
  profile: StudentProfile;
  messages: DirectMessage[];
}

export interface StudentThread {
  advisor: { id: number; name: string } | null;
  messages: DirectMessage[];
}

interface Res<T> {
  success: boolean;
  data: T;
  message?: string;
}

async function unwrap<T>(p: Promise<Res<T>>): Promise<T> {
  const r = await p;
  if (!r?.success) throw new Error(r?.message || "Request failed");
  return r.data;
}

/** Cố vấn */
export const advisorChatApi = {
  contacts: () =>
    unwrap(apiClient.get<Res<Contact[]>>("/chatbot/advisor/contacts")),
  chat: (maSv: string) =>
    unwrap(apiClient.get<Res<ChatDetail>>(`/chatbot/advisor/chat/${maSv}`)),
  send: (maSv: string, text: string) =>
    unwrap(
      apiClient.post<Res<unknown>>(`/chatbot/advisor/chat/${maSv}/send`, {
        text,
      }),
    ),
};

/** Sinh viên */
export const studentAdvisorApi = {
  thread: (maSv: string) =>
    unwrap(
      apiClient.get<Res<StudentThread>>(`/chatbot/student-advisor/${maSv}`),
    ),
  send: (maSv: string, text: string) =>
    unwrap(
      apiClient.post<Res<unknown>>(`/chatbot/student-advisor/${maSv}/send`, {
        text,
      }),
    ),
  /** Số tin chưa đọc từ cố vấn (không đánh dấu đã đọc, dùng để poll) */
  unread: (maSv: string) =>
    unwrap(
      apiClient.get<Res<{ unread: number }>>(
        `/chatbot/student-advisor/${maSv}/unread`,
      ),
    ),
};

/** "14:05" nếu hôm nay, "21/11" nếu cũ hơn */
export function shortTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

export function clock(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}
