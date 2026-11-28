import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          // Tách thư viện nặng ra chunk riêng cho nhẹ bundle chính
          manualChunks: {
            recharts: ["recharts"],
            vendor: ["react", "react-dom", "react-router-dom"],
          },
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        // API dữ liệu học vụ (data-service, Node/Express) — PHẢI đặt trước '/api'
        "/api/chatbot": {
          target: env.VITE_DATA_PROXY_TARGET || "http://192.168.100.50:3000",
          changeOrigin: true,
        },
        // THÊM CÁC RULE NÀY ĐỂ TRỎ VỀ NODE.JS
        "/api/admin": {
          target: env.VITE_DATA_PROXY_TARGET || "http://192.168.100.50:3000",
          changeOrigin: true,
        },
        "/api/auth": {
          target: env.VITE_DATA_PROXY_TARGET || "http://192.168.100.50:3000",
          changeOrigin: true,
        },
        "/api/advisor": {
          target: env.VITE_DATA_PROXY_TARGET || "http://192.168.100.50:3000",
          changeOrigin: true,
        },
        // Các API còn lại (chỉ dùng cho AI) mới chuyển tới ai-service
        "/api": {
          target: env.VITE_PROXY_TARGET || "http://localhost:8000",
          changeOrigin: true,
        },
      },
    },
  };
});
