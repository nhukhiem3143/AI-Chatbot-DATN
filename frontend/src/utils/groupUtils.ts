import { formatValue, isHiddenKey, labelOf } from "./format";

/** Bỏ các trường backend khỏi một object phẳng. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function cleanObject(obj: any): Record<string, any> {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
  return Object.fromEntries(
    Object.entries(obj).filter(([k]) => !isHiddenKey(k)),
  );
}

/** Bỏ trường backend khỏi group { common, items } hoặc mảng thuần. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function cleanGroup(group: any): any {
  if (!group) return group;
  if (Array.isArray(group)) return group.map(cleanObject);
  const out = { ...group };
  if (out.common) out.common = cleanObject(out.common);
  if (Array.isArray(out.items)) out.items = out.items.map(cleanObject);
  return out;
}

/** Làm sạch + lọc theo từ khóa tìm kiếm (không phân biệt hoa thường). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function filterGroup(group: any, query: string): any {
  const g = cleanGroup(group);
  const q = query.trim().toLowerCase();
  if (!g || !q) return g;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const match = (row: any) =>
    Object.entries(row || {}).some(([k, v]) =>
      formatValue(k, v).toLowerCase().includes(q),
    );
  if (Array.isArray(g)) return g.filter(match);
  if (Array.isArray(g.items)) return { ...g, items: g.items.filter(match) };
  return g;
}

/** Lấy danh sách dòng từ group (để xuất CSV). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowsOf(group: any): Record<string, any>[] {
  const g = cleanGroup(group);
  if (Array.isArray(g)) return g;
  return Array.isArray(g?.items) ? g.items : [];
}

/** Xuất CSV (có BOM để Excel đọc đúng tiếng Việt). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function exportCsv(rows: Record<string, any>[], filename: string) {
  if (!rows.length) return;
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [
    cols.map((c) => esc(labelOf(c))).join(","),
    ...rows.map((r) => cols.map((c) => esc(formatValue(c, r[c]))).join(",")),
  ].join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
