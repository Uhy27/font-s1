import http, { apiBaseUrl } from "./http.js";

export const authService = {
    login: (payload) => http.post("/api/auth/login", payload),
    register: (payload) => http.post("/api/auth/register", payload),
    logout: () => http.post("/api/auth/logout"),
    me: () => http.get("/api/auth/me"),
    updateProfile: (payload) => http.put("/api/auth/profile", payload),
    changePassword: (payload) => http.put("/api/auth/change-password", payload),
    forgotPassword: (payload) => http.post("/api/auth/forgot-password", payload),
    verifyOtp: (payload) => http.post("/api/auth/verify-otp", payload),
    resetPassword: (payload) => http.post("/api/auth/reset-password", payload),
    facebookLoginUrl: () => `${apiBaseUrl}/api/auth/facebook`,
    getAddresses: () => http.get("/api/auth/addresses"),
    addAddress: (payload) => http.post("/api/auth/addresses", payload),
    updateAddress: (id, payload) => http.put(`/api/auth/addresses/${id}`, payload),
    setDefaultAddress: (id) => http.patch(`/api/auth/addresses/${id}/default`),
    deleteAddress: (id) => http.delete(`/api/auth/addresses/${id}`),
};

export const catalogService = {
    getCategories: () => http.get("/api/categories"),
    getCategory: (slug) => http.get(`/api/categories/${slug}`),
    getProducts: (params) => http.get("/api/products", { params }),
    getProduct: (id) => http.get(`/api/products/${id}`),
    getReviews: (params) => http.get("/api/reviews", { params }),
    getReview: (id) => http.get(`/api/reviews/${id}`),
    createReview: (payload) => http.post("/api/reviews", payload),
};

export const cartService = {
    getCart: () => http.get("/api/cart"),
    addItem: (payload) => http.post("/api/cart/items", payload),
    updateItem: (itemId, payload) => http.patch(`/api/cart/items/${itemId}`, payload),
    removeItem: (itemId) => http.delete(`/api/cart/items/${itemId}`),
    syncGuestCart: (items) => http.post("/api/cart/sync", { items }),
    clearCart: () => http.delete("/api/cart"),
};

export const wishlistService = {
    getWishlist: () => http.get("/api/wishlist"),
    add: (productId) => http.post("/api/wishlist", { productId }),
    remove: (productId) => http.delete(`/api/wishlist/${productId}`),
};

export const voucherService = {
    getPublicVouchers: () => http.get("/api/vouchers"),
    validate: (code, subtotal) => http.post("/api/vouchers/validate", { code, subtotal }),
};

// API quản lý đơn hàng (tạo đơn, xem lịch sử, tra cứu, hủy đơn)
export const orderService = {
    createOrder: (payload) => http.post("/api/orders", payload), // Gửi đơn hàng mới lên server
    getMyOrders: (params) => http.get("/api/orders", { params }),
    getOrder: (id, token) => http.get(`/api/orders/${id}`, { params: token ? { token } : undefined }), // Kèm trackingToken nếu là khách vãng lai
    lookupOrder: (code, phone) => http.get("/api/orders/lookup", { params: { code, phone } }),
    cancelOrder: (id, reason) => http.post(`/api/orders/${id}/cancel`, { reason }),
    reorder: (id) => http.post(`/api/orders/${id}/reorder`),
};

// API thanh toán (cấu hình cổng thanh toán, lấy QR SePay & polling kiểm tra trạng thái)
export const paymentService = {
    getConfig: () => http.get("/api/payments/config"),
    getSepayInfo: (orderId, token) => http.get(`/api/payments/sepay/info/${orderId}`, { params: token ? { token } : undefined }), // Lấy thông tin TK & link QR VietQR
    getStatus: (orderId, token) => http.get(`/api/payments/status/${orderId}`, { params: token ? { token } : undefined }), // Polling mỗi 4s để kiểm tra đã nhận tiền chưa
};

export const rewardsService = {
    getRewards: () => http.get("/api/rewards"),
    redeem: (rewardId) => http.post("/api/rewards/redeem", { rewardId }),
};

export const contentService = {
    getBlogs: (params) => http.get("/api/blog", { params }),
    getBlogDetail: (slug) => http.get(`/api/blog/${slug}`),
    addBlogComment: (slug, content) => http.post(`/api/blog/${slug}/comments`, { content }),
    getAbout: () => http.get("/api/content/about"),
    getPolicies: () => http.get("/api/content/policies"),
    sendContact: (payload) => http.post("/api/content/contact", payload),
    subscribeNewsletter: (email) => http.post("/api/content/newsletter", { email }),
};

export const adminService = {
    getStats: () => http.get("/api/admin/stats"),
    createProduct: (payload) => http.post("/api/products", payload),
    updateProduct: (id, payload) => http.put(`/api/products/${id}`, payload),
    deleteProduct: (id) => http.delete(`/api/products/${id}`),
    createCategory: (payload) => http.post("/api/categories", payload),
    updateCategory: (id, payload) => http.put(`/api/categories/${id}`, payload),
    deleteCategory: (id) => http.delete(`/api/categories/${id}`),
    getOrders: (params) => http.get("/api/admin/orders", { params }),
    updateOrderStatus: (id, status, note) => http.patch(`/api/orders/${id}/status`, { status, note }),
    getCustomers: (params) => http.get("/api/customers", { params }),
    getCustomerDetail: (id) => http.get(`/api/customers/${id}`),
    updateCustomerStatus: (id, status) => http.patch(`/api/customers/${id}/status`, { status }),
    getAllVouchers: (params) => http.get("/api/vouchers/admin/all", { params }),
    createVoucher: (payload) => http.post("/api/vouchers", payload),
    updateVoucher: (id, payload) => http.put(`/api/vouchers/${id}`, payload),
    toggleVoucher: (id) => http.patch(`/api/vouchers/${id}/toggle`),
    deleteVoucher: (id) => http.delete(`/api/vouchers/${id}`),
};
