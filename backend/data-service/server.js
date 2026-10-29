// server.js
// Main server file

const path = require('path'); 
// Load environment variables from .env file ở thư mục backend
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { closePool } = require('./src/config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// chatbot routes
const chatbotRoutes = require('./src/routes/chatbot');
app.use('/api/chatbot', chatbotRoutes);

// Auth routes
const authRoutes = require('./src/routes/auth');
app.use('/api/auth', authRoutes);

const { requireAuth } = require('./src/middleware/authMiddleware');

// Áp dụng middleware cho prefix /admin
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
    console.log(`Environment (Môi trường): ${process.env.NODE_ENV}`);
    console.log('====================================');
});