import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from "react";
import {
  describeChatError,
  newId,
  streamChat,
  timeLabel,
  fetchSuggestions,
  fetchChatHistory,
  fetchConversations,
  fetchBotMessageIds,
  sendFeedback,
  escalateToAdvisor,
  type HistoryTurn,
} from "../services/chatService";
import type { ChatMessage, Conversation } from "../types";
import { playSound } from "../utils/sound";
import { useAuth } from "./AuthContext";
import { apiClient } from "../services/apiClient";
interface ChatContextType {
  conversations: Conversation[];
  active: Conversation | undefined;
  activeId: string;
  setActiveId: (id: string) => void;
  messages: ChatMessage[];
  typing: boolean;
  loadingSidebar: boolean;
  send: (text: string, files?: File[]) => Promise<void>;
  newChat: () => void;
  renameConversation: (id: string, title: string) => Promise<void>;
  rate: (messageId: string, value: "up" | "down") => void;
  escalate: (messageId: string) => Promise<void>;
}

const ChatContext = createContext<ChatContextType | null>(null);
const NEW_TITLE = "Trò chuyện mới";
const MAX_HISTORY = 12;

// ===== LOG HELPER =====
// Bật/tắt log nhanh: đổi DEBUG thành false
const DEBUG = true;
const log = (...args: unknown[]) => {
  if (DEBUG) console.log("%c[Chat]", "color:#2563eb;font-weight:bold", ...args);
};
const warn = (...args: unknown[]) => {
  if (DEBUG) console.warn("[Chat]", ...args);
};

function toHistory(msgs: ChatMessage[]): HistoryTurn[] {
  const turns: HistoryTurn[] = msgs
    .filter((m) => m.role !== "advisor" && !m.error && m.text.trim())
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.text,
    }));
  while (turns.length && turns[0].role === "assistant") turns.shift();
  return turns.slice(-MAX_HISTORY);
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [typing, setTyping] = useState(false);
  const [loadingSidebar, setLoadingSidebar] = useState(true);

  const activeRef = useRef(activeId);
  activeRef.current = activeId;
  const convRef = useRef(conversations);
  convRef.current = conversations;

  // [FIX] Đánh dấu hội thoại vừa được tạo từ send() (c-xxx -> conv_xxx)
  // để effect "load tin nhắn" KHÔNG ghi đè state bằng dữ liệu DB
  // (nếu ghi đè, botId bị mất -> gợi ý không gắn được vào tin nhắn)
  const skipLoadRef = useRef<string | null>(null);

  // Các hội thoại đã chuyển cho cố vấn -> poll để nhận câu trả lời của cố vấn
  const [handoffIds, setHandoffIds] = useState<string[]>([]);

  const patchMsg = useCallback(
    (convId: string, msgId: string, patch: Partial<ChatMessage>) =>
      setConversations((cs) =>
        cs.map((c) =>
          c.id !== convId
            ? c
            : {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId ? { ...m, ...patch } : m,
                ),
              },
        ),
      ),
    [],
  );

  /** Tìm message_id thật (DB) của một tin nhắn bot. */
  const resolveDbId = useCallback(
    async (convId: string, msgId: string): Promise<string | null> => {
      const conv = convRef.current.find((c) => c.id === convId);
      const msg = conv?.messages.find((m) => m.id === msgId);
      if (!conv || !msg) return null;
      if (msg.dbId) return msg.dbId;
      const botIdx = conv.messages
        .filter((m) => m.role === "bot")
        .findIndex((m) => m.id === msgId);
      if (botIdx < 0) return null;
      const ids = await fetchBotMessageIds(convId);
      const found = ids[botIdx] ?? null;
      if (found) patchMsg(convId, msgId, { dbId: found });
      return found;
    },
    [patchMsg],
  );

  const userId = useMemo(() => {
    if (user?.id) return user.id;
    let guestId = localStorage.getItem("chat_guest_id");
    if (!guestId) {
      guestId = `guest_${Date.now()}`;
      localStorage.setItem("chat_guest_id", guestId);
    }
    return guestId;
  }, [user]);

  const studentId = user?.role === "student" ? user?.studentId : undefined;

  // 1. Load danh sách hội thoại
  useEffect(() => {
    const loadConvs = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const urlConvId = urlParams.get("conv");
      const savedId =
        urlConvId || localStorage.getItem(`chat_active_id_${userId}`);

      log("loadConvs: bắt đầu", { userId, urlConvId, savedId });
      const list = await fetchConversations(userId);
      log(
        "loadConvs: nhận được",
        list.length,
        "hội thoại",
        list.map((c) => `${c.id}="${c.title}"`),
      );

      if (list.length > 0) {
        setConversations(list);
        const targetId =
          savedId && list.some((c) => c.id === savedId) ? savedId : list[0].id;
        log("loadConvs: chọn activeId =", targetId);
        setActiveId(targetId);
        localStorage.setItem(`chat_active_id_${userId}`, targetId);
      } else {
        const newId = `c-${Date.now()}`;
        log("loadConvs: chưa có hội thoại nào -> tạo tạm", newId);
        setConversations([
          { id: newId, title: NEW_TITLE, group: "Hôm nay", messages: [] },
        ]);
        setActiveId(newId);
        localStorage.setItem(`chat_active_id_${userId}`, newId);
      }
      setLoadingSidebar(false);
    };
    loadConvs();
  }, [userId]);

  // 2. Load tin nhắn khi click vào hội thoại cũ (Sửa lỗi F5 mất lịch sử)
  useEffect(() => {
    if (!activeId || activeId.startsWith("c-")) return;

    // [FIX] Hội thoại vừa tạo từ send(): state đã đầy đủ, không load lại từ DB
    if (skipLoadRef.current === activeId) {
      log("loadMsgs: BỎ QUA (hội thoại vừa tạo trong phiên)", activeId);
      skipLoadRef.current = null;
      return;
    }

    let ignore = false;
    const loadMsgs = async () => {
      log("loadMsgs: fetch", activeId);
      const msgs = await fetchChatHistory(activeId);
      log("loadMsgs: nhận", msgs.length, "tin nhắn", activeId, { ignore });
      if (!ignore) {
        setConversations((cs) =>
          cs.map((c) => (c.id === activeId ? { ...c, messages: msgs } : c)),
        );
      }
    };
    loadMsgs();
    return () => {
      ignore = true;
    };
  }, [activeId]);

  // Lưu activeId
  useEffect(() => {
    if (activeId && userId) {
      localStorage.setItem(`chat_active_id_${userId}`, activeId);
      if (!activeId.startsWith("c-")) {
        window.history.replaceState(null, "", `?conv=${activeId}`);
      }
    }
  }, [activeId, userId]);

  // 3. Tạo chat mới
  const newChat = useCallback(() => {
    if (!userId) return;
    const id = `c-${Date.now()}`;
    log("newChat:", id);
    localStorage.setItem(`chat_active_id_${userId}`, id);
    setConversations((cs) => [
      { id, title: NEW_TITLE, group: "Hôm nay", messages: [] },
      ...cs,
    ]);
    setActiveId(id);
  }, [userId]);

  // 4. Gửi tin nhắn
  const send = useCallback(
    async (text: string, files?: File[]) => {
      const fileArr = files || []; // Xử lý mảng rỗng tại đây

      const clean = text.trim();
      if ((!clean && fileArr.length === 0) || !userId) return;

      const activeConvId = activeRef.current;
      const isNewConv = activeConvId.startsWith("c-");
      const history = toHistory(
        convRef.current.find((c) => c.id === activeConvId)?.messages ?? [],
      );
      const botId = newId();
      const time = timeLabel();
      let acc = "";
      let started = false;
      let rafId: number | null = null;

      const tempTitle = clean.length > 30 ? clean.slice(0, 30) + "..." : clean;

      log("send: bắt đầu", {
        text: clean,
        activeConvId,
        isNewConv,
        historyLen: history.length,
        botId,
      });

      setConversations((cs) =>
        cs.map((c) =>
          c.id !== activeConvId
            ? c
            : {
                ...c,
                title: c.messages.length === 0 ? tempTitle : c.title,
                messages: [
                  ...c.messages,
                  { id: newId(), role: "user", text: clean, time },
                ],
              },
        ),
      );

      playSound("send");
      setTyping(true);

      const upsert = (textNow: string, extra: Partial<ChatMessage> = {}) =>
        setConversations((cs) =>
          cs.map((c) => {
            if (c.id !== activeConvId) return c;
            const exists = c.messages.some((m) => m.id === botId);
            return {
              ...c,
              messages: exists
                ? c.messages.map((m) =>
                    m.id === botId ? { ...m, text: textNow, ...extra } : m,
                  )
                : [
                    ...c.messages,
                    { id: botId, role: "bot", text: textNow, time, ...extra },
                  ],
            };
          }),
        );

      const renderChunk = () => {
        if (acc) upsert(acc);
        rafId = null;
      };

      try {
        const {
          meta,
          extra,
          conversationId: newConvId,
          messageId: streamMessageId,
        } = await streamChat({
          text: clean,
          role: user?.role || "guest",
          studentId,
          userId,
          history,
          conversationId: isNewConv ? null : activeConvId,
          onChunk: (chunk) => {
            acc += chunk;
            if (!started) {
              started = true;
              log("send: nhận chunk đầu tiên");
              setTyping(false);
              playSound("receive");
            }
            if (rafId === null) rafId = requestAnimationFrame(renderChunk);
          },
        });

        log("send: stream xong", {
          meta,
          newConvId,
          answerLen: acc.length,
        });

        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }

        if (newConvId && newConvId !== activeConvId) {
          log("send: đổi id hội thoại", activeConvId, "->", newConvId);
          // [FIX] báo cho effect load tin nhắn bỏ qua lần đổi activeId này
          skipLoadRef.current = newConvId;
          setConversations((cs) =>
            cs.map((c) =>
              c.id === activeConvId ? { ...c, id: newConvId } : c,
            ),
          );
          setActiveId(newConvId);
          localStorage.setItem(`chat_active_id_${userId}`, newConvId);
          window.history.replaceState(null, "", `?conv=${newConvId}`);
        }

        upsert(
          acc || "Mình chưa có câu trả lời...",
          streamMessageId ? { ...extra, dbId: streamMessageId } : extra,
        );

        if (meta.action !== "ask_login" && meta.action !== "refuse") {
          // Gợi ý
          log("suggest: gọi API", { loggedIn: !!user });
          fetchSuggestions({
            message: clean,
            answer: acc,
            history,
            loggedIn: !!user,
          }).then((suggs) => {
            log("suggest: nhận", suggs.length, "gợi ý", suggs);
            if (suggs.length > 0) {
              setConversations((cs) => {
                const targetConvId = newConvId || activeConvId;
                const conv = cs.find((c) => c.id === targetConvId);
                const hasBot = !!conv?.messages.some((m) => m.id === botId);
                log("suggest: gắn gợi ý", {
                  targetConvId,
                  foundConv: !!conv,
                  foundBotMsg: hasBot,
                });
                if (!hasBot) {
                  warn(
                    "suggest: KHÔNG tìm thấy tin nhắn bot để gắn gợi ý (botId =",
                    botId,
                    ")",
                  );
                }
                return cs.map((c) =>
                  c.id === targetConvId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === botId ? { ...m, suggestions: suggs } : m,
                        ),
                      }
                    : c,
                );
              });
            } else {
              warn("suggest: danh sách gợi ý rỗng (xem log ai-service)");
            }
          });

          // Cập nhật Title thật (Polling thay vì setTimeout)
          const targetId = newConvId || activeConvId;
          const pollTitle = async (retries = 5) => {
            if (retries <= 0) {
              warn("title: hết lượt thử, DB vẫn chưa có title thật", targetId);
              return;
            }
            const list = await fetchConversations(userId);
            const found = list.find((x) => x.id === targetId);
            log("title: poll", {
              retriesLeft: retries,
              targetId,
              foundInDb: !!found,
              dbTitle: found?.title,
            });
            if (
              found &&
              found.title &&
              found.title !== "Trò chuyện mới" &&
              found.title !== NEW_TITLE &&
              found.title !== tempTitle
            ) {
              log("title: cập nhật title thật =", found.title);
              setConversations((cs) =>
                cs.map((c) =>
                  c.id === targetId ? { ...c, title: found.title } : c,
                ),
              );
            } else {
              setTimeout(() => pollTitle(retries - 1), 2000); // Thử lại sau 2s
            }
          };
          setTimeout(() => pollTitle(), 3000); // Đợi 3s rồi bắt đầu check
        } else {
          log("send: bỏ qua gợi ý/title vì action =", meta.action);
        }
      } catch (e) {
        console.error("[Chat] send: LỖI", e);
        if (rafId !== null) cancelAnimationFrame(rafId);
        const note = describeChatError(e);
        upsert(acc ? `${acc}\n\n${note}` : note, { error: true });
      } finally {
        setTyping(false);
      }
    },
    [user, studentId, userId],
  );
  // Thích / Chưa tốt (bấm lại để bỏ đánh giá)
  const rate = useCallback(
    (messageId: string, value: "up" | "down") => {
      const convId = activeRef.current;
      if (!convId || convId.startsWith("c-")) return;
      const msg = convRef.current
        .find((c) => c.id === convId)
        ?.messages.find((m) => m.id === messageId);
      if (!msg) return;

      const prev = msg.feedback;
      const next = prev === value ? undefined : value;
      patchMsg(convId, messageId, { feedback: next });

      (async () => {
        try {
          const dbId = await resolveDbId(convId, messageId);
          if (!dbId) throw new Error("Không tìm thấy message_id");
          await sendFeedback({
            userId,
            conversationId: convId,
            messageId: dbId,
            value: next ?? null,
          });
        } catch (e) {
          warn("rate: lỗi, hoàn tác", e);
          patchMsg(convId, messageId, { feedback: prev });
        }
      })();
    },
    [patchMsg, resolveDbId, userId],
  );

  // Chuyển cho cố vấn
  const escalate = useCallback(
    async (messageId: string) => {
      const convId = activeRef.current;
      if (!convId || convId.startsWith("c-")) return;
      patchMsg(convId, messageId, { escalated: true });
      try {
        const dbId = await resolveDbId(convId, messageId);
        await escalateToAdvisor({
          userId,
          conversationId: convId,
          messageId: dbId,
        });
        setHandoffIds((ids) => (ids.includes(convId) ? ids : [...ids, convId]));
        setConversations((cs) =>
          cs.map((c) =>
            c.id !== convId
              ? c
              : {
                  ...c,
                  messages: [
                    ...c.messages,
                    {
                      id: newId(),
                      role: "bot",
                      text: "✅ Mình đã chuyển yêu cầu của bạn cho cố vấn học tập. Cố vấn sẽ trả lời ngay trong cuộc trò chuyện này.",
                      time: timeLabel(),
                    },
                  ],
                },
          ),
        );
      } catch (e) {
        warn("escalate: lỗi, hoàn tác", e);
        patchMsg(convId, messageId, { escalated: false });
        setConversations((cs) =>
          cs.map((c) =>
            c.id !== convId
              ? c
              : {
                  ...c,
                  messages: [
                    ...c.messages,
                    {
                      id: newId(),
                      role: "bot",
                      text: "⚠️ Chưa chuyển được cho cố vấn. Hãy đăng nhập tài khoản sinh viên rồi thử lại.",
                      time: timeLabel(),
                      error: true,
                    },
                  ],
                },
          ),
        );
      }
    },
    [patchMsg, resolveDbId, userId],
  );

  // Nhận câu trả lời của cố vấn: poll hội thoại đã chuyển
  useEffect(() => {
    if (!activeId || !handoffIds.includes(activeId)) return;
    const timer = window.setInterval(async () => {
      const fresh = await fetchChatHistory(activeId);
      setConversations((cs) =>
        cs.map((c) => {
          if (c.id !== activeId) return c;
          const known = new Set(c.messages.map((m) => m.dbId).filter(Boolean));
          const added = fresh.filter((m) => m.dbId && !known.has(m.dbId));
          // chỉ lấy tin của cố vấn (tin user/bot đã có sẵn ở state)
          const advisorNew = added.filter((m) => m.role === "advisor");
          if (advisorNew.length === 0) return c;
          playSound("receive");
          return { ...c, messages: [...c.messages, ...advisorNew] };
        }),
      );
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeId, handoffIds]);

  const renameConversation = useCallback(async (id: string, title: string) => {
    if (id.startsWith("c-")) return; // hội thoại nháp chưa có trên DB
    const prevTitle = convRef.current.find((c) => c.id === id)?.title;
    setConversations((cs) =>
      cs.map((c) => (c.id === id ? { ...c, title } : c)),
    );
    try {
      await apiClient.post("/chatbot/chat/title", {
        conversation_id: id,
        title,
      });
    } catch (e) {
      setConversations((cs) =>
        cs.map((c) =>
          c.id === id ? { ...c, title: prevTitle ?? c.title } : c,
        ),
      );
      throw e;
    }
  }, []);
  const active = useMemo(
    () => conversations.find((c) => c.id === activeId),
    [conversations, activeId],
  );

  return (
    <ChatContext.Provider
      value={{
        conversations,
        active,
        activeId,
        setActiveId,
        messages: active?.messages || [],
        typing,
        loadingSidebar,
        send,
        newChat,
        renameConversation,
        rate,
        escalate,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export const useChatContext = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChatContext must be used within ChatProvider");
  return ctx;
};
