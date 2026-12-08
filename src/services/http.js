import axios from "axios";

const TOKEN_KEY = "ff_auth_token";
const USER_KEY = "ff_auth_user";

export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:3005";

/**
 * Lấy token xác thực từ localStorage (ghi nhớ đăng nhập) hoặc sessionStorage (phiên hiện tại).
 */
export function getStoredToken() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || "";
}

const http = axios.create({
    baseURL: apiBaseUrl,
    timeout: 12000,
    headers: {
        "Content-Type": "application/json",
    },
});

// Request Interceptor: tự động lấy JWT token và gắn vào header Authorization: Bearer <token>
http.interceptors.request.use(
    (config) => {
        const token = getStoredToken();
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error),
);

// Response Interceptor: xử lý tập trung các mã lỗi HTTP (401, 403, 404, 500)
http.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;

        // 401 Unauthorized: token hết hạn hoặc không hợp lệ -> xóa phiên cục bộ và phát sự kiện để Auth Store xử lý, không lặp request
        if (status === 401) {
            const hadToken = Boolean(getStoredToken());
            if (hadToken) {
                localStorage.removeItem(TOKEN_KEY);
                localStorage.removeItem(USER_KEY);
                sessionStorage.removeItem(TOKEN_KEY);
                sessionStorage.removeItem(USER_KEY);
                window.dispatchEvent(new CustomEvent("auth:expired"));
            }
        } else if (status === 403) {
            error.friendlyMessage = error.response?.data?.error || "Bạn không có quyền truy cập chức năng này (403).";
        } else if (status === 404) {
            error.friendlyMessage = error.response?.data?.error || "Không tìm thấy dữ liệu hoặc API yêu cầu (404).";
        } else if (status >= 500) {
            error.friendlyMessage = "Máy chủ đang gặp sự cố (500). Vui lòng thử lại sau.";
        }

        return Promise.reject(error);
    },
);

/**
 * Trích xuất thông báo lỗi thân thiện từ AxiosError để hiển thị lên UI/Toast.
 */
export function extractErrorMessage(error, fallback = "Đã có lỗi xảy ra, vui lòng thử lại.") {
    if (!error) return fallback;
    if (error.response?.data?.error) return error.response.data.error;
    if (error.response?.data?.message) return error.response.data.message;
    if (error.friendlyMessage) return error.friendlyMessage;
    if (error.code === "ECONNABORTED") return "Kết nối máy chủ quá thời gian chờ.";
    if (!error.response) return "Không thể kết nối đến máy chủ API. Vui lòng kiểm tra server.";
    return fallback;
}

export { TOKEN_KEY, USER_KEY };
export default http;
