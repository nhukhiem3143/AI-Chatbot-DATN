// src/services/ragService.js
const axios = require('axios');
const FormData = require('form-data');

// Địa chỉ của container Python trong mạng Docker (thường là tên service)
// Dựa vào docker ps của bạn, service đó tên là 'ai-service' hoặc 'rag-service' và chạy cổng 8000
const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || 'http://ai-service:8000/api/admin';

class RagService {
    // Lấy danh sách tài liệu
    async getDocuments() {
        const response = await axios.get(`${RAG_SERVICE_URL}/documents`);
        return response.data;
    }

    // Upload tài liệu (Chuyển file từ RAM sang Python)
    async uploadDocument(fileBuffer, originalName, category = 'Khác') {
        const formData = new FormData();
        formData.append('file', fileBuffer, originalName);
        formData.append('category', category);

        const response = await axios.post(`${RAG_SERVICE_URL}/documents`, formData, {
            headers: { ...formData.getHeaders() },
            maxBodyLength: Infinity, // Tránh lỗi giới hạn dung lượng file
        });
        return response.data;
    }

    // Xóa tài liệu
    async deleteDocument(docId) {
        const response = await axios.delete(`${RAG_SERVICE_URL}/documents/${encodeURIComponent(docId)}`);
        return response.data;
    }

    // Index lại tài liệu
    async reindexDocument(docId) {
        const response = await axios.post(`${RAG_SERVICE_URL}/documents/${encodeURIComponent(docId)}/reindex`);
        return response.data;
    }

    // Lấy cấu hình Bot
    async getBotConfig() {
        const response = await axios.get(`${RAG_SERVICE_URL}/bot/config`);
        return response.data;
    }

    // Cập nhật cấu hình Bot
    async updateBotConfig(payload) {
        const response = await axios.post(`${RAG_SERVICE_URL}/bot/config`, payload);
        return response.data;
    }
}

module.exports = new RagService();