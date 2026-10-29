import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          // Tách thư viện nặng ra chunk riêng cho nhẹ bundle chính
          manualChunks: { recharts: ['recharts'], vendor: ['react', 'react-dom', 'react-router-dom'] },
        },
      },
    },
    server: {
      port: 5173,
      // Chuyển tiếp /api tới ai-service khi chạy `npm run dev`
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
