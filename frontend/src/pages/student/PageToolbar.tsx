import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import "./StudentPortal.css";

interface Props {
  title: string;
  subtitle?: string;
  /** Có truyền vào thì hiện ô tìm kiếm */
  query?: string;
  onQuery?: (q: string) => void;
  placeholder?: string;
  onReload?: () => void;
  loading?: boolean;
  /** Các nút bổ sung (xuất CSV, in...) */
  children?: ReactNode;
}

/** Tiêu đề trang + thanh tìm kiếm + nhóm nút thao tác. */
export default function PageToolbar({
  title,
  subtitle,
  query,
  onQuery,
  placeholder = "Tìm kiếm...",
  // onReload,
  // loading,
  children,
}: Props) {
  return (
    <header className="sp-head">
      <div className="sp-head-text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="sp-actions">
        {onQuery && (
          <label className="sp-search">
            <Search size={16} />
            <input
              value={query ?? ""}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
            />
            {query ? (
              <button
                type="button"
                className="sp-search-clear"
                onClick={() => onQuery("")}
                aria-label="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            ) : null}
          </label>
        )}
        {children}
        {/* {onReload && (
          <button
            type="button"
            className="sp-btn"
            onClick={onReload}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "sp-spin" : undefined} />
            Làm mới
          </button>
        )} */}
      </div>
    </header>
  );
}
