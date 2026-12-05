import { useCallback, useEffect, useState } from "react";
import { adminService, type AiStats } from "../services/adminService";
import type {
  DashboardData,
  DocActionResult,
  DocCategory,
  DocItem,
  StudentGrade,
  FeedbackItem,
  Ticket,
} from "../types";

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    adminService
      .getDashboard()
      .then((d) => alive && setData(d))
      .catch(
        (e) =>
          alive &&
          setError(e instanceof Error ? e.message : "Lỗi không xác định"),
      );
    return () => {
      alive = false;
    };
  }, []);
  return { data, loading: data === null && error === null, error };
}

/** Thống kê từ ai-service; tải lại khi đổi khoảng ngày. Lỗi không chặn cả trang. */
export function useAiStats(days: number) {
  const [stats, setStats] = useState<AiStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setStats(null);
    setError(null);
    adminService
      .getAiStats(days)
      .then((s) => alive && setStats(s))
      .catch(
        (e) =>
          alive &&
          setError(e instanceof Error ? e.message : "Lỗi không xác định"),
      );
    return () => {
      alive = false;
    };
  }, [days]);
  return { stats, error, loading: stats === null && error === null };
}

/**
 * Tài liệu RAG: dữ liệu luôn lấy từ backend.
 * upload / reindex / remove trả về DocActionResult để trang hiển thị thông báo;
 * danh sách chỉ đổi khi tải lại từ backend (không tự giả lập trạng thái "đã index").
 */
export function useDocs() {
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setDocs(await adminService.listDocs());
      setError(null);
    } catch (e) {
      // Giữ nguyên danh sách hiện tại, chỉ báo lỗi tải
      setError(
        e instanceof Error ? e.message : "Không tải được danh sách tài liệu",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const upload = useCallback(
    async (
      files: File[],
      category: DocCategory,
    ): Promise<DocActionResult[]> => {
      const results: DocActionResult[] = [];
      // Tuần tự vì backend xử lý từng file một (có lock)
      for (const f of files)
        results.push(await adminService.uploadDoc(f, category));
      await refresh(); // luôn đồng bộ với backend (file lỗi cũng hiện ở trạng thái "Lỗi")
      return results;
    },
    [refresh],
  );

  const reindex = useCallback(
    async (id: string): Promise<DocActionResult> => {
      setDocs((ds) =>
        ds.map((d) => (d.id === id ? { ...d, status: "processing" } : d)),
      );
      const r = await adminService.reindexDoc(id);
      await refresh(); // backend đã xóa đoạn cũ trước khi index lại nên luôn tải lại
      return r;
    },
    [refresh],
  );

  const remove = useCallback(
    async (id: string): Promise<DocActionResult> => {
      const r = await adminService.deleteDoc(id);
      if (r.success) await refresh();
      return r;
    },
    [refresh],
  );

  return { docs, loading, error, upload, reindex, remove, refresh };
}

export function useGrades() {
  const [rows, setRows] = useState<StudentGrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    adminService
      .listGrades()
      .then((d) => alive && setRows(d))
      .catch(
        (e) =>
          alive &&
          setError(e instanceof Error ? e.message : "Không tải được điểm"),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  // Không cập nhật trước: điểm tổng do database tính nên chờ kết quả trả về
  const update = useCallback(
    async (data: Parameters<typeof adminService.updateGrade>[0]) => {
      const { grade } = await adminService.updateGrade(data);
      setRows((rs) => rs.map((r) => (r.id === grade.id ? grade : r)));
      return grade;
    },
    [],
  );

  return { rows, loading, error, update };
}

export function useTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    adminService.listTickets().then((d) => {
      if (!alive) return;
      setTickets(d);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  const patch = useCallback((id: string, fn: (t: Ticket) => Ticket) => {
    setTickets((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));
  }, []);

  return { tickets, loading, patch };
}
export function useFeedbacks() {
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    adminService.getBadFeedbacks().then((d) => {
      if (!alive) return
      setFeedbacks(d)
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  return { feedbacks, loading }
}