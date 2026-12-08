import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "./stores/auth.js";

const ClientLayout = () => import("./layouts/ClientLayout.vue");
const AdminLayout = () => import("./layouts/AdminLayout.vue");

const routes = [
    {
        path: "/",
        component: ClientLayout,
        children: [
            { path: "", name: "home", component: () => import("./views/Home.vue") },
            { path: "collection", name: "collection", component: () => import("./views/Collection.vue") },
            { path: "collection/:slug", name: "collection-slug", component: () => import("./views/Collection.vue") },
            { path: "product/:id", name: "product-detail", component: () => import("./views/ProductDetail.vue") },
            { path: "search", name: "search", component: () => import("./views/client/SearchView.vue") },
            { path: "cart", name: "cart", component: () => import("./views/client/CartView.vue") },
            { path: "checkout", name: "checkout", component: () => import("./views/client/CheckoutView.vue"), meta: { requiresAuth: true } },
            { path: "order-success/:id", name: "order-success", component: () => import("./views/client/OrderSuccessView.vue") },
            { path: "my-orders", name: "my-orders", component: () => import("./views/client/AccountOrdersView.vue"), meta: { requiresAuth: true } },
            { path: "login", name: "login", component: () => import("./views/client/LoginView.vue") },
            { path: "register", name: "register", component: () => import("./views/client/RegisterView.vue") },
            { path: "forgot-password", name: "forgot-password", component: () => import("./views/client/ForgotPasswordView.vue") },
            { path: "verify-otp", name: "verify-otp", component: () => import("./views/client/VerifyOTPView.vue") },
            { path: "reset-password", name: "reset-password", component: () => import("./views/client/ResetPasswordView.vue") },
            { path: "auth/facebook/callback", name: "facebook-callback", component: () => import("./views/client/FacebookCallbackView.vue") },
            { path: "account", name: "account", component: () => import("./views/client/AccountView.vue"), meta: { requiresAuth: true } },
            { path: "account/orders", name: "account-orders", component: () => import("./views/client/AccountOrdersView.vue") },
            { path: "account/orders/:id", name: "account-order-detail", component: () => import("./views/client/AccountOrderDetailView.vue"), meta: { requiresAuth: true } },
            { path: "wishlist", name: "wishlist", component: () => import("./views/client/WishlistView.vue") },
            { path: "rewards", name: "rewards", component: () => import("./views/client/RewardsView.vue") },
            { path: "blog", name: "blog", component: () => import("./views/client/BlogView.vue") },
            { path: "blog/:slug", name: "blog-detail", component: () => import("./views/client/BlogDetailView.vue") },
            { path: "about", name: "about", component: () => import("./views/client/AboutView.vue") },
            { path: "contact", name: "contact", component: () => import("./views/client/ContactView.vue") },
            { path: "policy", name: "policy", component: () => import("./views/client/PolicyView.vue") },
            { path: ":pathMatch(.*)*", name: "not-found", component: () => import("./views/client/NotFoundView.vue") },
        ],
    },
    {
        path: "/admin/login",
        name: "admin-login",
        component: () => import("./views/admin/AdminLoginView.vue"),
    },
    {
        path: "/admin",
        component: AdminLayout,
        meta: { requiresAuth: true, requiresAdmin: true },
        children: [
            { path: "", name: "admin-dashboard", component: () => import("./views/admin/AdminDashboardView.vue") },
            { path: "statistics", name: "admin-statistics", component: () => import("./views/admin/StatisticsView.vue") },
            { path: "products", name: "admin-products", component: () => import("./views/admin/AdminProductsView.vue") },
            { path: "products/create", name: "admin-product-create", component: () => import("./views/admin/AdminProductFormView.vue") },
            { path: "products/:id/edit", name: "admin-product-edit", component: () => import("./views/admin/AdminProductFormView.vue") },
            { path: "categories", name: "admin-categories", component: () => import("./views/admin/AdminCategoriesView.vue") },
            { path: "orders", name: "admin-orders", component: () => import("./views/admin/AdminOrdersView.vue") },
            { path: "orders/:id", name: "admin-order-detail", component: () => import("./views/admin/AdminOrderDetailView.vue") },
            { path: "customers", name: "admin-customers", component: () => import("./views/admin/AdminCustomersView.vue") },
            { path: "vouchers", name: "admin-vouchers", component: () => import("./views/admin/AdminVouchersView.vue") },
        ],
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior() {
        return { top: 0 };
    },
});

/**
 * Navigation Guard toàn cục: kiểm tra xác thực (đã đăng nhập) và phân quyền (role Admin)
 * trước khi cho phép điều hướng vào /checkout, /my-orders, /account hoặc /admin.
 */
router.beforeEach((to) => {
    const authStore = useAuthStore();
    if (to.meta.requiresAdmin) {
        if (!authStore.isAuthenticated || !authStore.isAdmin) {
            return { path: "/admin/login", query: { redirect: to.fullPath } };
        }
    } else if (to.meta.requiresAuth && !authStore.isAuthenticated) {
        return { path: "/login", query: { redirect: to.fullPath } };
    }
    return true;
});

export default router;
