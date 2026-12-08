import { storeToRefs } from "pinia";
import { useAuthStore } from "../stores/auth.js";

/**
 * Composable bọc Pinia Auth Store để tái sử dụng gọn nhẹ trong các component.
 */
export function useAuth() {
    const store = useAuthStore();
    const { token, user, isChecking, isAuthenticated, isAdmin } = storeToRefs(store);

    return {
        token,
        user,
        isChecking,
        isAuthenticated,
        isAdmin,
        setSession: store.setSession,
        clearSession: store.clearSession,
        login: store.login,
        register: store.register,
        logout: store.logout,
        refreshUser: store.refreshUser,
    };
}
