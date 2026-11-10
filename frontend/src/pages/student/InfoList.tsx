import { formatValue, isHiddenKey, labelOf } from "../../utils/format";
import "./StudentPortal.css";

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: Record<string, any> | null;
  /** Các khóa muốn ẩn thêm (ngoài các trường backend đã ẩn sẵn) */
  hide?: string[];
  empty?: string;
}

/** Danh sách "nhãn — giá trị" dành cho sinh viên; tự ẩn trường backend. */
export default function InfoList({
  data,
  hide = [],
  empty = "Chưa có dữ liệu",
}: Props) {
  const entries = Object.entries(data || {}).filter(
    ([k, v]) =>
      !hide.includes(k) &&
      !isHiddenKey(k) &&
      (typeof v !== "object" || v === null),
  );

  if (entries.length === 0) return <p className="sp-empty">{empty}</p>;

  return (
    <dl className="sp-info">
      {entries.map(([k, v]) => (
        <div className="sp-info-row" key={k}>
          <dt>{labelOf(k)}</dt>
          <dd>{formatValue(k, v)}</dd>
        </div>
      ))}
    </dl>
  );
}
