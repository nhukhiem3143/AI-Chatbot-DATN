import { Loader2 } from "lucide-react";
import { COLORS } from "../Charts/chartTheme";

interface Props {
  loading: boolean;
  error: string;
  hasData: boolean;
  label?: string;
  onRetry: () => void;
}

/** Hiện spinner khi đang tải, hoặc thông báo lỗi + nút "Thử lại". Có dữ liệu thì không hiện gì. */
export default function StatusBox({
  loading,
  error,
  hasData,
  label = "dữ liệu",
  onRetry,
}: Props) {
  if (error) {
    return (
      <div className="sp-alert">
        <span>
          Không tải được {label}: {error}
        </span>
        <button type="button" className="btn btn-outline" onClick={onRetry}>
          Thử lại
        </button>
      </div>
    );
  }
  if (loading && !hasData) {
    return (
      <div className="sp-loading">
        <Loader2 className="animate-spin" size={22} color={COLORS.primary} />
        Đang tải {label}...
      </div>
    );
  }
  return null;
}
