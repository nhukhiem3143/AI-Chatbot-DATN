import axios from 'axios';

const axiosClient = axios.create({
    baseURL: 'http://192.168.100.50:3000/api', // IP Backend
    headers: { 'Content-Type': 'application/json' },
});

// Tự động gắn Token vào mọi request
axiosClient.interceptors.request.use((config) => {
    const token = localStorage.getItem('tnut_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Xử lý khi Token hết hạn (lỗi 401)
axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.clear();
            window.location.href = '/login'; // Đá về trang đăng nhập
        }
        return Promise.reject(error);
    }
);

export default axiosClient;