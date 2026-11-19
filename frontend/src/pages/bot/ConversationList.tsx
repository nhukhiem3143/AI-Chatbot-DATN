import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { useChatContext } from "../../context/ChatContext";
import { useAuth } from "../../context/AuthContext";
import "./ConversationList.css";

/**
 * Danh sách hội thoại kiểu ChatGPT:
 *  - Nút Ghim + nút "..." hiện khi rê chuột vào, có tooltip mô tả
 *  - Đổi tên: lưu lên DB (qua renameConversation trong ChatContext)
 *  - Xóa: chỉ ẩn ở FE (localStorage), KHÔNG xóa DB
 *  - Ghim: lưu localStorage theo từng user
 */

const MAX_TITLE = 60;
const MENU_W = 188;
const MENU_H = 140;

const DEBUG = true;
const log = (...a: unknown[]) => {
  if (DEBUG) console.log("%c[Sidebar]", "color:#7c3aed;font-weight:bold", ...a);
};

interface Prefs {
  pinned: string[]; // mới ghim nằm đầu
  hidden: string[]; // đã "xóa" ở FE
}

const EMPTY: Prefs = { pinned: [], hidden: [] };
const prefsKey = (uid: string) => `chat_sidebar_prefs_${uid}`;

function loadPrefs(uid: string): Prefs {
  try {
    const raw = localStorage.getItem(prefsKey(uid));
    if (!raw) return EMPTY;
    const p = JSON.parse(raw);
    return {
      pinned: Array.isArray(p.pinned) ? p.pinned : [],
      hidden: Array.isArray(p.hidden) ? p.hidden : [],
    };
  } catch {
    return EMPTY;
  }
}

function savePrefs(uid: string, prefs: Prefs) {
  try {
    localStorage.setItem(prefsKey(uid), JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

// Hội thoại nháp (chưa có trên DB) có id "c-..." và đổi id khi gửi tin đầu tiên
const isDraft = (id: string) => id.startsWith("c-");

type MenuState = { id: string; x: number; y: number } | null;
type TipState = { text: string; x: number; y: number } | null;

export default function ConversationList({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const {
    conversations,
    activeId,
    setActiveId,
    newChat,
    loadingSidebar,
    renameConversation,
  } = useChatContext();
  const { user } = useAuth();
  const uid = user?.id || localStorage.getItem("chat_guest_id") || "guest";

  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs(uid));
  const [menu, setMenu] = useState<MenuState>(null);
  const [tip, setTip] = useState<TipState>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    setPrefs(loadPrefs(uid));
  }, [uid]);

  const update = useCallback(
    (fn: (p: Prefs) => Prefs) => {
      setPrefs((prev) => {
        const next = fn(prev);
        savePrefs(uid, next);
        return next;
      });
    },
    [uid],
  );

  // ===== Tooltip (portal + position: fixed nên không bị sidebar cắt) =====
  const showTip = (e: SyntheticEvent<HTMLElement>, text: string) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ text, x: r.left + r.width / 2, y: r.bottom + 6 });
  };
  const hideTip = () => setTip(null);

  useEffect(() => {
    if (!tip) return;
    window.addEventListener("scroll", hideTip, true);
    window.addEventListener("resize", hideTip);
    return () => {
      window.removeEventListener("scroll", hideTip, true);
      window.removeEventListener("resize", hideTip);
    };
  }, [tip]);

  // ===== Dữ liệu hiển thị =====
  const hiddenSet = useMemo(() => new Set(prefs.hidden), [prefs.hidden]);

  const visible = useMemo(
    () => conversations.filter((c) => !hiddenSet.has(c.id)),
    [conversations, hiddenSet],
  );

  const { pinnedList, groups, flat } = useMemo(() => {
    const byId = new Map(visible.map((c) => [c.id, c]));
    const pinnedList = prefs.pinned
      .map((id) => byId.get(id))
      .filter(Boolean) as typeof visible;
    const pinnedSet = new Set(pinnedList.map((c) => c.id));

    // Kiểu ChatGPT: tất cả hội thoại không ghim nằm chung một nhóm "Gần đây"
    const rest = visible.filter((c) => !pinnedSet.has(c.id));
    const groups: { label: string; items: typeof visible }[] =
      rest.length > 0 ? [{ label: "Gần đây", items: rest }] : [];
    const flat = [...pinnedList, ...groups.flatMap((g) => g.items)];
    return { pinnedList, groups, flat };
  }, [visible, prefs.pinned]);

  // Hội thoại đang mở mà đã bị ẩn (vd: F5 sau khi xóa) -> chuyển sang hội thoại khác
  useEffect(() => {
    if (loadingSidebar || !activeId) return;
    if (hiddenSet.has(activeId)) {
      log("activeId đang bị ẩn -> chuyển hội thoại", activeId);
      if (flat.length > 0) setActiveId(flat[0].id);
      else newChat();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingSidebar, activeId, hiddenSet]);

  // ===== Menu: đóng khi click ngoài / Esc / scroll / resize =====
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (menuRef.current?.contains(t)) return;
      if (t.closest?.(".cl-more")) return; // để nút "..." tự toggle
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  // Focus + bôi đen khi vào chế độ đổi tên
  useEffect(() => {
    if (editingId && inputRef.current) {
      cancelRef.current = false;
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  // ===== Hành động =====
  const openMenuAt = (id: string, x: number, y: number) => {
    const left = Math.max(8, Math.min(x, window.innerWidth - MENU_W - 8));
    const top = y + MENU_H > window.innerHeight ? Math.max(8, y - MENU_H) : y;
    setMenu({ id, x: left, y: top });
  };

  const toggleMenu = (id: string, btn: HTMLElement) => {
    hideTip();
    if (menu?.id === id) {
      setMenu(null);
      return;
    }
    const r = btn.getBoundingClientRect();
    openMenuAt(id, r.right - MENU_W, r.bottom + 4);
  };

  const titleOf = (id: string) => visible.find((c) => c.id === id)?.title ?? "";

  const startRename = (id: string) => {
    setMenu(null);
    setEditingId(id);
  };

  const commitRename = async (id: string, value: string) => {
    setEditingId(null);
    if (cancelRef.current) return;
    const t = value.trim().slice(0, MAX_TITLE);
    if (!t || t === titleOf(id)) return;
    log("đổi tên (lưu DB)", id, "->", t);
    try {
      await renameConversation(id, t);
    } catch (e) {
      log("lưu tên lên server lỗi:", e);
      window.alert("Không lưu được tên hội thoại. Vui lòng thử lại.");
    }
  };

  const togglePin = (id: string) => {
    setMenu(null);
    hideTip();
    update((p) => {
      const was = p.pinned.includes(id);
      log(was ? "bỏ ghim" : "ghim", id);
      return {
        ...p,
        pinned: was ? p.pinned.filter((x) => x !== id) : [id, ...p.pinned],
      };
    });
  };

  const removeConv = (id: string) => {
    setMenu(null);
    const ok = window.confirm(
      `Xóa "${titleOf(id)}" khỏi danh sách?\n\nChỉ xóa trên giao diện này, dữ liệu trên máy chủ vẫn được giữ.`,
    );
    if (!ok) return;
    log("xóa (FE)", id);
    update((p) => ({
      ...p,
      hidden: p.hidden.includes(id) ? p.hidden : [...p.hidden, id],
      pinned: p.pinned.filter((x) => x !== id),
    }));
    if (id === activeId) {
      const next = flat.find((c) => c.id !== id);
      if (next) setActiveId(next.id);
      else newChat();
    }
  };

  // ===== Render =====
  const renderItem = (c: (typeof visible)[number]) => {
    const active = c.id === activeId;
    const editing = editingId === c.id;
    const hasMenu = !isDraft(c.id);
    const menuOpen = menu?.id === c.id;
    const pinned = prefs.pinned.includes(c.id);
    const pinLabel = pinned ? "Bỏ ghim" : "Ghim";

    return (
      <div
        key={c.id}
        className={`cl-item${active ? " is-active" : ""}${menuOpen ? " menu-open" : ""}`}
        onContextMenu={(e) => {
          if (!hasMenu) return;
          e.preventDefault();
          openMenuAt(c.id, e.clientX, e.clientY);
        }}
      >
        {editing ? (
          <input
            ref={inputRef}
            className="cl-input"
            defaultValue={c.title}
            maxLength={MAX_TITLE}
            onBlur={(e) => commitRename(c.id, e.currentTarget.value)}
            onKeyDown={(e) => {
              // isComposing: tránh Enter của bộ gõ tiếng Việt (Telex/VNI) bị tính là lưu
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                cancelRef.current = true;
                setEditingId(null);
              }
            }}
          />
        ) : (
          <button
            type="button"
            className="cl-main"
            onClick={() => {
              setActiveId(c.id);
              onNavigate?.();
            }}
          >
            {c.title}
          </button>
        )}

        {hasMenu && !editing && (
          <>
            <button
              type="button"
              className={`cl-act cl-pin${pinned ? " is-pinned" : ""}`}
              aria-label={pinLabel}
              onMouseEnter={(e) => showTip(e, pinLabel)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(e, pinLabel)}
              onBlur={hideTip}
              onClick={() => togglePin(c.id)}
            >
              {pinned ? <PinOff size={15} /> : <Pin size={15} />}
            </button>
            <button
              type="button"
              className="cl-act cl-more"
              aria-label="Tùy chọn hội thoại"
              onMouseEnter={(e) => showTip(e, "Tùy chọn")}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(e, "Tùy chọn")}
              onBlur={hideTip}
              onClick={(e) => toggleMenu(c.id, e.currentTarget)}
            >
              <MoreHorizontal size={16} />
            </button>
          </>
        )}
      </div>
    );
  };

  const menuConv = menu ? visible.find((c) => c.id === menu.id) : null;
  const menuPinned = menu ? prefs.pinned.includes(menu.id) : false;

  return (
    <div className="cl-root">
      {pinnedList.length > 0 && (
        <div className="cl-group">
          <div className="cl-label">
            <Pin size={11} /> Đã ghim
          </div>
          {pinnedList.map(renderItem)}
        </div>
      )}

      {groups.map((g) => (
        <div className="cl-group" key={g.label}>
          <div className="cl-label">{g.label}</div>
          {g.items.map(renderItem)}
        </div>
      ))}

      {tip &&
        !menu &&
        createPortal(
          <div
            className="cl-tip"
            style={{ left: tip.x, top: tip.y }}
            role="tooltip"
          >
            {tip.text}
          </div>,
          document.body,
        )}

      {menu &&
        menuConv &&
        createPortal(
          <div
            ref={menuRef}
            className="cl-menu"
            style={{ left: menu.x, top: menu.y }}
            role="menu"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => startRename(menu.id)}
            >
              <Pencil size={15} /> Đổi tên
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => togglePin(menu.id)}
            >
              {menuPinned ? <PinOff size={15} /> : <Pin size={15} />}
              {menuPinned ? "Bỏ ghim" : "Ghim"}
            </button>
            <div className="cl-sep" />
            <button
              type="button"
              role="menuitem"
              className="danger"
              onClick={() => removeConv(menu.id)}
            >
              <Trash2 size={15} /> Xóa
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}
