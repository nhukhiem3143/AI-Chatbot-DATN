const mysql = require("mysql2/promise"); // Sử dụng bản promise để dùng được async/await

const config = {
  host: process.env.DB_SERVER || "mysql", // Sửa "localhost" thành "mysql"
  user: process.env.DB_USER || "khiem",
  password: process.env.DB_PASSWORD || "khiem123",
  database: process.env.DB_NAME || "tuvanhoctap",
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

async function checkConnection() {
  let connection;
  try {
    // 1. Khởi tạo kết nối
    connection = await mysql.createConnection(config);
    console.log("\x1b[32m%s\x1b[0m", "✅ Kết nối MySQL thành công!");

    // 2. Test query: Đếm số lượng sinh viên
    // Lưu ý: MySQL trả về mảng [rows, fields]
    const [countRows] = await connection.execute("SELECT COUNT(*) AS count FROM sinh_vien");
    console.log("\x1b[31m%s\x1b[0m", `Số sinh viên: ${countRows[0].count}`);

    console.log("-------------------------");

    // 3. Lấy danh sách họ tên sinh viên
    const [nameRows] = await connection.execute("SELECT ho_ten FROM sinh_vien");

    console.log("Họ tên sinh viên:");
    nameRows.forEach(row => {
      console.log("\x1b[36m%s\x1b[0m", row.ho_ten);
    });

  } catch (err) {
    console.error("\x1b[31m%s\x1b[0m", "❌ Lỗi kết nối hoặc truy vấn:");
    console.error(err.message);
  } finally {
    // 4. Đóng kết nối
    if (connection) await connection.end();
  }
}

checkConnection();