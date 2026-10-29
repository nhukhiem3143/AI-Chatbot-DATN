// scripts/create-admin.js
require('dotenv').config();
const bcrypt = require('bcrypt');
const { getPool, sql } = require('../config/database');

async function createAdmin(username, password) {
    const hash = await bcrypt.hash(password, 12);
    const pool = await getPool();
    await pool.request()
        .input('username', sql.NVarChar(50), username)
        .input('password_hash', sql.NVarChar(255), hash)
        .query(`
            INSERT INTO admin_users (username, password_hash)
            VALUES (@username, @password_hash)
        `);
    console.log(`Tạo admin "${username}" thành công.`);
    process.exit(0);
}

createAdmin('admin', '#Nhukhiem31');