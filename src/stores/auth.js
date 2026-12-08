import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { getStoredToken, TOKEN_KEY, USER_KEY } from "../services/http.js";
import { authService } from "../services/apiServices.js";

function readStoredUser() {
    try {
        const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

/**
 * Pinia Auth Store: quản lý phiên đăng nhập, JWT token, vai trò (role) và thông tin người dùng.
 */
export const useAuthStore = defineStore("auth", () => {
    const token = ref(getStoredToken());
    const user = ref(readStoredUser());
    const isChecking = ref(false);

    const isAuthenticated = computed(() => Boolean(token.value && user.value));
    const isAdmin = computed(() => user.value?.role === "admin");

    /** Lưu token và thông tin user vào state + storage (localStorage hoặc sessionStorage). */
    function setSession(newToken, newUser, rememberMe = true) {
        token.value = newToken;
        user.value = newUser;
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);

        const storage = rememberMe ? localStorage : sessionStorage;
        storage.setItem(TOKEN_KEY, newToken);
        if (newUser) {
            storage.setItem(USER_KEY, JSON.stringify(newUser));
        }
    }

    /** Xóa sạch dữ liệu xác thực phía client. */
    function clearSession() {
        token.value = "";
        user.value = null;
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
    }

    async function login(credentials) {
        const { data } = await authService.login(credentials);
        setSession(data.data.token, data.data.user, Boolean(credentials.rememberMe));
        return data.data.user;
    }

    async function register(payload) {
        const { data } = await authService.register(payload);
        return data.data;
    }

    async function logout() {
        try {
            if (token.value) await authService.logout();
        } catch {
            // Bỏ qua lỗi mạng khi đăng xuất để vẫn dọn sạch phiên client
        } finally {
            clearSession();
        }
    }

    async function refreshUser() {
        if (!token.value) return null;
        isChecking.value = true;
        try {
            const { data } = await authService.me();
            user.value = data.data.user;
            const storage = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
            storage.setItem(USER_KEY, JSON.stringify(user.value));
            return user.value;
        } catch {
            clearSession();
            return null;
        } finally {
            isChecking.value = false;
        }
    }

    return {
        token,
        user,
        isChecking,
        isAuthenticated,
        isAdmin,
        setSession,
        clearSession,
        login,
        register,
        logout,
        refreshUser,
    };
});
