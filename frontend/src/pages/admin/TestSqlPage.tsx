// import { useState } from "react";
// import { Search, Loader2, Database, Code2 } from "lucide-react";
// import { adminService } from "../../services/adminService";
// import type { SqlTestResponse } from "../../types";
// import "./AdminPage.css";

// export default function TestSqlPage() {
//   const [query, setQuery] = useState("");
//   const [loading, setLoading] = useState(false);
//   const [result, setResult] = useState<SqlTestResponse | null>(null);
//   const [error, setError] = useState<string | null>(null);

//   const handleSearch = async (e: React.FormEvent) => {
//     e.preventDefault();
//     if (!query.trim()) return;

//     setLoading(true);
//     setError(null);
//     setResult(null);
//     try {
//       const res = await adminService.testSql(query);
//       setResult(res);
//     } catch (err: any) {
//       setError(err?.message || "Có lỗi xảy ra khi gọi API SQL");
//     } finally {
//       setLoading(false);
//     }
//   };

//   // Lấy danh sách cột từ data trả về (nếu có)
//   const columns =
//     result?.raw_data && result.raw_data.length > 0
//       ? Object.keys(result.raw_data[0])
//       : [];

//   return (
//     <div className="page">
//       <div className="page-head">
//         <div>
//           <h1>Kiểm thử SQL</h1>
//           <p>
//             Kiểm tra xem câu hỏi có được route sang API Database không và dữ
//             liệu trả về là gì
//           </p>
//         </div>
//       </div>

//       <div className="card" style={{ padding: 20, marginBottom: 20 }}>
//         <form onSubmit={handleSearch} style={{ display: "flex", gap: 12 }}>
//           <input
//             type="text"
//             className="form-control flex-1"
//             placeholder="Nhập câu hỏi (VD: Điểm môn Giải tích của Nguyễn Văn A)..."
//             value={query}
//             onChange={(e) => setQuery(e.target.value)}
//           />
//           <button
//             type="submit"
//             className="btn btn-primary"
//             disabled={loading || !query.trim()}
//           >
//             {loading ? (
//               <Loader2 size={16} className="spin" />
//             ) : (
//               <Search size={16} />
//             )}
//             {loading ? "Đang xử lý..." : "Kiểm tra"}
//           </button>
//         </form>
//         {error && (
//           <div className="alert alert-error" style={{ marginTop: 16 }}>
//             {error}
//           </div>
//         )}
//       </div>

//       {result && (
//         <div className="grid grid-main">
//           {/* Cột trái: Thông tin xử lý */}
//           <div className="card" style={{ padding: 20 }}>
//             <h3 className="tab-title">
//               <Database size={18} /> Thông tin xử lý
//             </h3>

//             <div style={{ marginTop: 16, marginBottom: 16 }}>
//               <label
//                 style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}
//               >
//                 Intent nhận diện được:
//               </label>
//               <div style={{ marginTop: 4 }}>
//                 <span className="badge badge-violet" style={{ fontSize: 14 }}>
//                   {result.intent}
//                 </span>
//               </div>
//             </div>

//             <div>
//               <label
//                 style={{
//                   fontSize: 13,
//                   fontWeight: 600,
//                   color: "var(--muted)",
//                   display: "flex",
//                   alignItems: "center",
//                   gap: 6,
//                 }}
//               >
//                 <Code2 size={14} /> Câu lệnh SQL sinh ra:
//               </label>
//               <pre
//                 style={{
//                   marginTop: 8,
//                   padding: 12,
//                   background: "#0f172a",
//                   color: "#e2e8f0",
//                   borderRadius: 8,
//                   overflowX: "auto",
//                   fontSize: 13,
//                   fontFamily: "monospace",
//                 }}
//               >
//                 {result.generated_sql ||
//                   "Không có câu lệnh SQL nào được sinh ra."}
//               </pre>
//             </div>

//             <div style={{ marginTop: 16, textAlign: "right" }}>
//               <span className="badge badge-blue">
//                 Thời gian: {result.execution_time_ms} ms
//               </span>
//             </div>
//           </div>

//           {/* Cột phải: Data trả về */}
//           <div
//             className="card"
//             style={{ padding: 0, display: "flex", flexDirection: "column" }}
//           >
//             <div
//               style={{
//                 padding: "16px 20px",
//                 borderBottom: "1px solid var(--border)",
//               }}
//             >
//               <h3 className="tab-title" style={{ margin: 0 }}>
//                 Dữ liệu trả về ({result.raw_data?.length || 0} dòng)
//               </h3>
//             </div>

//             <div className="table-scroll" style={{ flex: 1, maxHeight: 400 }}>
//               {result.raw_data && result.raw_data.length > 0 ? (
//                 <table className="table">
//                   <thead>
//                     <tr>
//                       {columns.map((col) => (
//                         <th key={col}>{col}</th>
//                       ))}
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {result.raw_data.map((row, idx) => (
//                       <tr key={idx}>
//                         {columns.map((col) => (
//                           <td key={col}>{String(row[col] ?? "")}</td>
//                         ))}
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               ) : (
//                 <div
//                   className="empty"
//                   style={{ padding: 40, textAlign: "center" }}
//                 >
//                   Không có dữ liệu trả về (Mảng rỗng).
//                 </div>
//               )}
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
