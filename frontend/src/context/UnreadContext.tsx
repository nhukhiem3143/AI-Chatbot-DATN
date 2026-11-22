import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./AuthContext";
import {
  advisorChatApi,
  studentAdvisorApi,
} from "../services/advisorChatService";

export interface UnreadItem {
  key: string;
  name: string;
  preview: string;
  unread: number;
  /** đường dẫn mở cuộc chat tương ứng */
  to: string;
}

interface UnreadCtx {
  count: number;
  items: UnreadItem[];
  refresh: () => void;
}

const Ctx = createContext<UnreadCtx>({
  count: 0,
  items: [],
  refresh: () => {},
});
export const useUnread = () => useContext(Ctx);

/** Tin nhắn chưa đọc giữa sinh viên ↔ cố vấn (cố vấn: tổng các sinh viên) */
export function UnreadProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const role = user?.role;
  const maSv = user?.studentId;
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<UnreadItem[]>([]);

  const refresh = useCallback(async () => {
    try {
      if (role === "advisor") {
        const list = await advisorChatApi.contacts();
        setCount(list.reduce((a, c) => a + c.unread, 0));
        setItems(
          list
            .filter((c) => c.unread > 0)
            .slice(0, 8)
            .map((c) => ({
              key: c.maSv,
              name: c.hoTen,
              preview: c.lastContent,
              unread: c.unread,
              to: `/advisor?sv=${encodeURIComponent(c.maSv)}`,
            })),
        );
      } else if (role === "student" && maSv) {
        const r = await studentAdvisorApi.unread(maSv);
        setCount(r.unread);
        setItems(
          r.unread > 0
            ? [
                {
                  key: "advisor",
                  name: "Cố vấn học tập",
                  preview: "Bạn có tin nhắn mới",
                  unread: r.unread,
                  to: "/student/advisor",
                },
              ]
            : [],
        );
      } else {
        setCount(0);
        setItems([]);
      }
    } catch {
      /* giữ số cũ, lần poll sau thử lại */
    }
  }, [role, maSv]);

  useEffect(() => {
    setCount(0);
    setItems([]);
    refresh();
    const t = window.setInterval(() => {
      if (!document.hidden) refresh();
    }, 5000);
    return () => window.clearInterval(t);
  }, [refresh]);

  const value = useMemo(
    () => ({ count, items, refresh }),
    [count, items, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
