import { apiClient } from "./apiClient";

export type TicketTab = "new" | "doing" | "done";

export interface TicketProfile {
  maSv: string | null;
  email: string | null;
  sdt: string | null;
  maCtdt: string | null;
  namNhapHoc: number | null;
  trangThai: string | null;
  maLop: string | null;
  tenLop: string | null;
  gpa: number | null;
  credits: number | null;
  debts: number | null;
  warning: string | null;
  gpaHistory: number[];
}

export interface TicketSummary {
  id: string; // conversation_id
  title: string | null;
  status: TicketTab;
  lastActivity: string;
  student: string;
  maSv: string | null;
  reason: string;
  profile: TicketProfile;
}

export interface TicketMessage {
  id: string;
  from: "student" | "bot" | "advisor";
  text: string;
  at: string;
}

export interface TicketDetail {
  messages: TicketMessage[];
  note: string;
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

export interface AdvisorStudent {
  maSv: string;
  hoTen: string;
  email: string | null;
  sdt: string | null;
  trangThai: string | null;
  namNhapHoc: number | null;
  maCtdt: string | null;
  maLop: string | null;
  tenLop: string | null;
  unread: number;
  gpa: number | null;
  credits: number | null;
  debts: number;
  warning: string | null;
  gpaHistory: number[];
}

export interface AdvisorReport {
  totals: {
    students: number;
    avgGpa: number | null;
    warning: number;
    withDebts: number;
    unread: number;
  };
  chat: {
    activeStudents: number;
    forwarded: number;
    week: number;
    unread: number;
  };
  gpaBuckets: { label: string; value: number }[];
  byClass: {
    lop: string;
    students: number;
    avgGpa: number | null;
    warning: number;
  }[];
  feedback: { up: number; down: number };
  atRisk: {
    maSv: string;
    hoTen: string;
    maLop: string | null;
    gpa: number;
    debts: number;
  }[];
}

const base = "/chatbot/advisor/tickets";

export const advisorApi = {
  students: () =>
    unwrap(apiClient.get<Res<AdvisorStudent[]>>("/chatbot/advisor/students")),
  report: () =>
    unwrap(apiClient.get<Res<AdvisorReport>>("/chatbot/advisor/reports")),
  list: () => unwrap(apiClient.get<Res<TicketSummary[]>>(base)),
  detail: (id: string) =>
    unwrap(apiClient.get<Res<TicketDetail>>(`${base}/${id}`)),
  take: (id: string) =>
    unwrap(apiClient.post<Res<unknown>>(`${base}/${id}/take`, {})),
  reply: (id: string, text: string) =>
    unwrap(apiClient.post<Res<unknown>>(`${base}/${id}/reply`, { text })),
  giveBack: (id: string) =>
    unwrap(apiClient.post<Res<unknown>>(`${base}/${id}/give-back`, {})),
  saveNote: (id: string, note: string) =>
    unwrap(apiClient.post<Res<unknown>>(`${base}/${id}/note`, { note })),
};

/** "5 phút", "2 giờ", "3 ngày" (không kèm chữ "trước") */
export function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return "vừa xong";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} phút`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ`;
  return `${Math.floor(h / 24)} ngày`;
}
