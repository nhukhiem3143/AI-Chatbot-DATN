import { formatValue, isHiddenKey, labelOf } from "../../utils/format";

interface Props {
  data: Record<string, unknown> | null | undefined;
  hide?: string[];
}

/** Hiển thị object dạng lưới "nhãn: giá trị". */
export default function KeyValueList({ data, hide = [] }: Props) {
  const entries = Object.entries(data || {}).filter(
    ([k]) => !hide.includes(k) && !isHiddenKey(k),
  );
  if (!entries.length) return <p className="sp-empty">Không có dữ liệu</p>;
  return (
    <dl className="sp-kv">
      {entries.map(([k, v]) => (
        <div key={k}>
          <dt>{labelOf(k)}</dt>
          <dd>{formatValue(k, v)}</dd>
        </div>
      ))}
    </dl>
  );
}
