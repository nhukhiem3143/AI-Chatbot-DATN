// const sql = require("mssql");

// const config = {
//   user: "chatbot",           
//   password: "chatbot123",        
//   server: "localhost",    
//   database: "TuVanHocTap", 
//   port: 1433,          
//   options: {
//     encrypt: false,     
//     trustServerCertificate: true 
//   }
// };

// async function checkConnection() {
//   try {
//     // Kết nối
//     let pool = await sql.connect(config);
//     console.log("\x1b[32m%s\x1b[0m","Kết nối SQL Server thành công!");

//     // Test query
//     let so_luong_sv = await pool.request()
//       .query("SELECT COUNT(*) AS count FROM sinh_vien");

//     console.log("\x1b[31m%s\x1b[0m", `Số sinh viên: ${so_luong_sv.recordset[0].count}`);
//     console.log("-------------------------");
//     // Lấy danh sách mã sinh viên
//     let ma_sv_list = await pool.request()
//       .query("SELECT ho_ten FROM sinh_vien");
   
//     console.log("Họ tên sinh viên:");
//     ma_sv_list.recordset.forEach(row => {console.log("\x1b[36m%s\x1b[0m",row.ho_ten);});
//     // Đóng kết nối
//     sql.close();
//   } catch (err) {
//     console.error("Lỗi kết nối:", err.message);
//   }
// }

// checkConnection();
const mysql = require("mysql2/promise"); // Sử dụng bản promise để dùng được async/await

const config = {
  host: "localhost",
  user: "khiem",          // Đảm bảo user này đã được tạo trong MySQL
  password: "khiem123",    // Đảm bảo password đúng
  database: "tuvanhoctap",  // MySQL phân biệt hoa thường, nên để đúng 'tuvanhoctap'
  port: 3306,               // Cổng mặc định của MySQL là 3306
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