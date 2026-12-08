import http from "./http.js";

/**
 * Service lấy số liệu thống kê doanh thu & thống kê sản phẩm/đánh giá cho Admin.
 */
export const statisticsService = {
    getDashboardStats: (params = {}) => http.get("/api/admin/stats", { params }),
    getAllProducts: (params = { page: 1, perPage: 1000 }) => http.get("/api/products", { params }),
    getAllReviews: (params = { page: 1, perPage: 5000 }) => http.get("/api/reviews", { params }),
    getProductById: (id) => http.get(`/api/products/${id}`),
    getReviewsByProduct: (productId, params = { page: 1, perPage: 1000 }) =>
        http.get("/api/reviews", { params: { ...params, productId } }),
    getAllCategories: () => http.get("/api/categories"),
};

export default statisticsService;
