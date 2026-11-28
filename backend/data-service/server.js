// server.js
// Main server file

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { closePool } = require('./src/config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.options('*', cors());
app.use(express.json());
// Tăng limit để nhận file upload (nếu cần)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Logging middleware
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] REQ: ${req.method} | Base URL: ${req.baseUrl} | Path: ${req.path} | Original URL: ${req.originalUrl}`);
    next();
});

// API Root - Thông tin hệ thống
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'TNUT Smart Mentor API is running',
        version: '1.0.0',
        service: 'Tu Van Hoc Tap API',
        endpoints: {
            health: '/health',
            auth: '/api/auth',
            chatbot: '/api/chatbot',
            advisor: '/api/advisor',
            admin: '/api/admin' // <-- THÊM VÀO MÔ TẢ
        }
    });
});

// ==========================================
// KHAI BÁO CÁC ROUTES
// ==========================================
const chatbotRoutes = require('./src/routes/chatbot');
const authRoutes = require('./src/routes/auth');
const advisorRoutes = require('./src/routes/advisor');
const adminRoutes = require('./src/routes/admin'); // <-- THÊM DÒNG NÀY
const contactRoutes = require('./src/routes/contact');
const advisorChatRoutes = require('./src/routes/advisorChat'); // feedback, escalate, advisor/tickets
// ==========================================
// MOUNT ROUTES VÀO APP
// ==========================================
app.use('/api/chatbot', advisorChatRoutes); // đặt TRƯỚC chatbotRoutes
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/advisor', advisorRoutes);
app.use('/api/admin', adminRoutes); // <-- THÊM DÒNG NÀY
app.use('/api/contact', contactRoutes);

// Middleware bảo vệ riêng cho admin (nếu cần)
const { requireAuth } = require('./src/middleware/authMiddleware');
app.use('/api/chatbot/admin', requireAuth);

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        service: 'Tu Van Hoc Tap API'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.path} not found`
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        error: 'Internal Server Error',
        message: err.message
    });
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\nShutting down gracefully...');
    await closePool();
    process.exit(0);
});

// Start server
app.listen(PORT, () => {
    console.log('====================================');
    console.log('   TƯ VẤN HỌC TẬP API SERVER');
    console.log('====================================');
    console.log("\x1b[32m%s\x1b[0m", `Server running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`Chatbot API:  http://localhost:${PORT}/api/chatbot`);
    console.log(`Advisor API:  http://localhost:${PORT}/api/advisor`);
    console.log(`Admin API:    http://localhost:${PORT}/api/admin`); // Thêm log
    console.log('====================================');
});