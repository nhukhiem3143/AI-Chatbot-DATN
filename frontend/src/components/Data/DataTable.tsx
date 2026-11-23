import { useState } from "react";
import { formatValue, isHiddenKey, labelOf } from "../../utils/format";
import KeyValueList from "./KeyValueList";

interface Props {
  rows: Record<string, unknown>[];
  /** Thứ tự cột; bỏ trống = tự lấy mọi cột có trong dữ liệu */
  columns?: string[];
  pageSize?: number;
  empty?: string;
}

/** Bảng tự dựng cột từ dữ liệu, có nút "Xem thêm". */
export default function DataTable({
  rows,
  columns,
  pageSize = 10,
  empty = "Không có dữ liệu",
}: Props) {
  const [showAll, setShowAll] = useState(false);
  if (!rows?.length) return <p className="sp-empty">{empty}</p>;
  const cols = (
    columns ?? Array.from(new Set(rows.flatMap((r) => Object.keys(r))))
  ).filter((k) => !isHiddenKey(k));
  const shown = showAll ? rows : rows.slice(0, pageSize);
  return (
    <div>
      <div className="sp-table-wrap">
        <table className="sp-table">
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c}>{labelOf(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c} data-label={labelOf(c)}>
                    {formatValue(c, r[c])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > pageSize && (
        <button
          type="button"
          className="btn btn-outline sp-more"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? "Thu gọn" : `Xem thêm (${rows.length - pageSize})`}
        </button>
      )}
    </div>
  );
}

/** Hiển thị kết quả dạng { common, items } của API nhóm: phần chung ở trên, bảng ở dưới. */
export function GroupTable({
  group,
  ...rest
}: { group: unknown } & Omit<Props, "rows">) {
  if (Array.isArray(group)) return <DataTable rows={group} {...rest} />;
  const g = (group || {}) as {
    common?: Record<string, unknown>;
    items?: Record<string, unknown>[];
  };
  const hasCommon = g.common && Object.keys(g.common).length > 0;
  return (
    <div className="sp-stack-sm">
      {hasCommon && <KeyValueList data={g.common} />}
      <DataTable rows={g.items || []} {...rest} />
    </div>
  );
}
