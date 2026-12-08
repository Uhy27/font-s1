import { computed, reactive, ref } from "vue";
import { defineStore } from "pinia";
import statisticsService from "@/services/statisticsService.js";
import { extractErrorMessage } from "@/services/http.js";

function extractList(response) {
    const payload = response?.data;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
}

function getEffectivePrice(product) {
    const sale = Number(product?.salePrice || 0);
    const base = Number(product?.gia || 0);
    return sale > 0 && sale < base ? sale : base;
}

function getProductStatus(product) {
    const raw = String(product?.status || "").toLowerCase();
    if (raw === "discontinued" || raw === "inactive" || raw === "stopped") return "discontinued";
    if (raw === "active") return "active";
    return Number(product?.ton_kho || 0) > 0 ? "active" : "discontinued";
}

function isNewProduct(product, now) {
    if (product?.isNew) return true;
    if (!product?.createdAt) return false;
    const created = new Date(product.createdAt);
    if (Number.isNaN(created.getTime())) return false;
    const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 30;
}

function formatDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export const useStatisticsStore = defineStore("statistics", () => {
    const products = ref([]);
    const reviews = ref([]);
    const categories = ref([]);
    const loading = ref(false);
    const error = ref("");
    const lastUpdated = ref(null);

    const filters = reactive({
        search: "",
        category: "all",
        status: "all",
        timeRange: "30d", // all | today | 7d | 30d | custom
        fromDate: "",
        toDate: "",
    });

    const sortState = reactive({
        by: "reviewCount", // price | reviewCount | averageRating | name
        order: "desc", // asc | desc
    });

    const pagination = reactive({
        page: 1,
        perPage: 10,
    });

    const fetchStatistics = async () => {
        loading.value = true;
        error.value = "";
        try {
            const [prodRes, revRes, catRes] = await Promise.all([
                statisticsService.getAllProducts({ page: 1, perPage: 1000 }),
                statisticsService.getAllReviews({ page: 1, perPage: 5000 }),
                statisticsService.getAllCategories(),
            ]);
            products.value = extractList(prodRes);
            reviews.value = extractList(revRes);
            categories.value = extractList(catRes);
            lastUpdated.value = new Date().toISOString();
        } catch (err) {
            error.value = extractErrorMessage(err, "Không thể tải dữ liệu thống kê sản phẩm.");
        } finally {
            loading.value = false;
        }
    };

    // Lọc reviews theo khoảng thời gian đang chọn
    const filteredReviewsByTime = computed(() => {
        const list = reviews.value;
        if (filters.timeRange === "all") return list;

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        if (filters.timeRange === "today") {
            return list.filter((r) => {
                const d = new Date(r.createdAt);
                return !Number.isNaN(d.getTime()) && d >= startOfToday;
            });
        }

        if (filters.timeRange === "7d" || filters.timeRange === "30d") {
            const days = filters.timeRange === "7d" ? 7 : 30;
            const cutoff = new Date(startOfToday);
            cutoff.setDate(cutoff.getDate() - (days - 1));
            return list.filter((r) => {
                const d = new Date(r.createdAt);
                return !Number.isNaN(d.getTime()) && d >= cutoff;
            });
        }

        if (filters.timeRange === "custom") {
            const from = filters.fromDate ? new Date(`${filters.fromDate}T00:00:00`) : null;
            const to = filters.toDate ? new Date(`${filters.toDate}T23:59:59.999`) : null;
            return list.filter((r) => {
                const d = new Date(r.createdAt);
                if (Number.isNaN(d.getTime())) return false;
                if (from && d < from) return false;
                if (to && d > to) return false;
                return true;
            });
        }

        return list;
    });

    // A. Tổng quan sản phẩm
    const totalProducts = computed(() => products.value.length);

    const activeProductsCount = computed(
        () => products.value.filter((p) => getProductStatus(p) === "active").length,
    );

    const discontinuedProductsCount = computed(
        () => products.value.filter((p) => getProductStatus(p) === "discontinued").length,
    );

    const newProductsCount = computed(() => {
        const now = new Date();
        return products.value.filter((p) => isNewProduct(p, now)).length;
    });

    const totalReviews = computed(() => filteredReviewsByTime.value.length);

    const averageRating = computed(() => {
        const list = filteredReviewsByTime.value;
        if (list.length === 0) return 0;
        const sum = list.reduce((acc, r) => acc + Number(r.rating || 0), 0);
        return Number((sum / list.length).toFixed(2));
    });

    // B. Tính toán thống kê theo từng sản phẩm
    const calculateProductStatistics = () => {
        const reviewsByProduct = new Map();
        for (const r of filteredReviewsByTime.value) {
            const pid = String(r.productId || "");
            if (!pid) continue;
            if (!reviewsByProduct.has(pid)) reviewsByProduct.set(pid, []);
            reviewsByProduct.get(pid).push(r);
        }

        return products.value.map((p) => {
            const pid = String(p.id);
            const pReviews = reviewsByProduct.get(pid) || [];
            const reviewCount = pReviews.length;
            const ratings = pReviews.map((r) => Number(r.rating || 0)).filter((n) => n >= 1 && n <= 5);
            const sum = ratings.reduce((acc, n) => acc + n, 0);
            const avg = reviewCount > 0 ? Number((sum / reviewCount).toFixed(2)) : 0;
            const maxRating = ratings.length > 0 ? Math.max(...ratings) : null;
            const minRating = ratings.length > 0 ? Math.min(...ratings) : null;

            return {
                id: p.id,
                sku: p.sku || p.id,
                name: p.ten || p.name || "Không tên",
                image: p.hinh_anh || p.images?.[0] || "",
                categorySlug: p.categorySlug || "khac",
                categoryName: p.categoryName || "Chưa phân loại",
                price: getEffectivePrice(p),
                originalPrice: Number(p.gia || 0),
                stock: Number(p.ton_kho || 0),
                status: getProductStatus(p),
                reviewCount,
                averageRating: avg,
                maxRating,
                minRating,
                createdAt: p.createdAt || null,
            };
        });
    };

    const productStatistics = computed(() => calculateProductStatistics());

    // C. Tính toán phân bố đánh giá 1–5 sao & xếp hạng sản phẩm
    const calculateRatingStatistics = () => {
        const list = filteredReviewsByTime.value;
        const total = list.length;
        const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

        for (const r of list) {
            const star = Math.round(Number(r.rating || 0));
            if (star >= 1 && star <= 5) counts[star] += 1;
        }

        const distribution = [5, 4, 3, 2, 1].map((star) => ({
            star,
            count: counts[star],
            percentage: total > 0 ? Number(((counts[star] / total) * 100).toFixed(1)) : 0,
        }));

        const ratedProducts = productStatistics.value.filter((p) => p.reviewCount > 0);
        const unratedProducts = productStatistics.value.filter((p) => p.reviewCount === 0);

        const bestRatedProduct =
            ratedProducts.length > 0
                ? [...ratedProducts].sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount)[0]
                : null;

        const lowestRatedProduct =
            ratedProducts.length > 0
                ? [...ratedProducts].sort((a, b) => a.averageRating - b.averageRating || b.reviewCount - a.reviewCount)[0]
                : null;

        const mostReviewedProduct =
            ratedProducts.length > 0
                ? [...ratedProducts].sort((a, b) => b.reviewCount - a.reviewCount || b.averageRating - a.averageRating)[0]
                : null;

        return {
            counts,
            distribution,
            bestRatedProduct,
            lowestRatedProduct,
            mostReviewedProduct,
            unratedProducts,
            unratedCount: unratedProducts.length,
        };
    };

    const ratingDistribution = computed(() => calculateRatingStatistics());

    // D. Tính toán thống kê theo thời gian
    const calculateTimeStatistics = () => {
        const allReviews = reviews.value;
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        const start7d = new Date(startOfToday);
        start7d.setDate(start7d.getDate() - 6);

        const prev7dStart = new Date(start7d);
        prev7dStart.setDate(prev7dStart.getDate() - 7);

        const start30d = new Date(startOfToday);
        start30d.setDate(start30d.getDate() - 29);

        const prev30dStart = new Date(start30d);
        prev30dStart.setDate(prev30dStart.getDate() - 30);

        let todayCount = 0;
        let last7DaysCount = 0;
        let prev7DaysCount = 0;
        let last30DaysCount = 0;
        let prev30DaysCount = 0;

        for (const r of allReviews) {
            const d = new Date(r.createdAt);
            if (Number.isNaN(d.getTime())) continue;
            if (d >= startOfToday) todayCount += 1;
            if (d >= start7d) last7DaysCount += 1;
            else if (d >= prev7dStart && d < start7d) prev7DaysCount += 1;

            if (d >= start30d) last30DaysCount += 1;
            else if (d >= prev30dStart && d < start30d) prev30DaysCount += 1;
        }

        // So sánh % tăng trưởng 7 ngày gần nhất so với 7 ngày trước đó
        const growth7d =
            prev7DaysCount > 0
                ? Number((((last7DaysCount - prev7DaysCount) / prev7DaysCount) * 100).toFixed(1))
                : last7DaysCount > 0
                  ? 100
                  : 0;

        const growth30d =
            prev30DaysCount > 0
                ? Number((((last30DaysCount - prev30DaysCount) / prev30DaysCount) * 100).toFixed(1))
                : last30DaysCount > 0
                  ? 100
                  : 0;

        // Chuỗi số lượng đánh giá theo ngày (dựa trên bộ lọc thời gian hiện tại)
        const daysCount = filters.timeRange === "today" ? 1 : filters.timeRange === "7d" ? 7 : 30;
        const dailyMap = new Map();

        if (filters.timeRange === "custom" && filters.fromDate && filters.toDate) {
            const cur = new Date(`${filters.fromDate}T00:00:00`);
            const end = new Date(`${filters.toDate}T00:00:00`);
            let guard = 0;
            while (cur <= end && guard < 366) {
                dailyMap.set(formatDateKey(cur), 0);
                cur.setDate(cur.getDate() + 1);
                guard += 1;
            }
        } else {
            for (let i = daysCount - 1; i >= 0; i -= 1) {
                const d = new Date(startOfToday);
                d.setDate(d.getDate() - i);
                dailyMap.set(formatDateKey(d), 0);
            }
        }

        for (const r of filteredReviewsByTime.value) {
            const d = new Date(r.createdAt);
            if (Number.isNaN(d.getTime())) continue;
            const key = formatDateKey(d);
            if (dailyMap.has(key) || filters.timeRange === "all") {
                dailyMap.set(key, (dailyMap.get(key) || 0) + 1);
            }
        }

        const dailySeries = Array.from(dailyMap.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, count]) => ({ date, label: date.slice(5), count }));

        return {
            todayCount,
            last7DaysCount,
            prev7DaysCount,
            growth7d,
            last30DaysCount,
            prev30DaysCount,
            growth30d,
            dailySeries,
        };
    };

    const timeStatistics = computed(() => calculateTimeStatistics());

    // Thống kê số lượng sản phẩm theo danh mục
    const categoryStatistics = computed(() => {
        const map = new Map();
        for (const p of productStatistics.value) {
            const key = p.categoryName || "Chưa phân loại";
            map.set(key, (map.get(key) || 0) + 1);
        }
        return Array.from(map.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
    });

    // Danh sách danh mục phục vụ dropdown lọc
    const availableCategories = computed(() => {
        const map = new Map();
        for (const c of categories.value) {
            if (c.slug) map.set(c.slug, c.name || c.slug);
        }
        for (const p of products.value) {
            if (p.categorySlug && !map.has(p.categorySlug)) {
                map.set(p.categorySlug, p.categoryName || p.categorySlug);
            }
        }
        return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }));
    });

    // Lọc & Sắp xếp bảng thống kê sản phẩm
    const filterStatistics = (patch = {}) => {
        Object.assign(filters, patch);
        pagination.page = 1;
    };

    const sortStatistics = (by, order) => {
        if (order) {
            sortState.by = by;
            sortState.order = order;
        } else if (sortState.by === by) {
            sortState.order = sortState.order === "asc" ? "desc" : "asc";
        } else {
            sortState.by = by;
            sortState.order = "desc";
        }
        pagination.page = 1;
    };

    const filteredAndSortedProducts = computed(() => {
        const kw = filters.search.trim().toLowerCase();
        const filtered = productStatistics.value.filter((item) => {
            if (filters.category !== "all" && item.categorySlug !== filters.category) return false;
            if (filters.status !== "all" && item.status !== filters.status) return false;
            if (kw) {
                const text = `${item.name} ${item.sku} ${item.id} ${item.categoryName}`.toLowerCase();
                if (!text.includes(kw)) return false;
            }
            return true;
        });

        const dir = sortState.order === "asc" ? 1 : -1;
        return [...filtered].sort((a, b) => {
            if (sortState.by === "price") return (a.price - b.price) * dir;
            if (sortState.by === "averageRating") return (a.averageRating - b.averageRating) * dir;
            if (sortState.by === "name") return a.name.localeCompare(b.name, "vi") * dir;
            return (a.reviewCount - b.reviewCount) * dir;
        });
    });

    const totalPages = computed(() =>
        Math.max(1, Math.ceil(filteredAndSortedProducts.value.length / pagination.perPage)),
    );

    const paginatedProducts = computed(() => {
        const safePage = Math.min(Math.max(1, pagination.page), totalPages.value);
        const start = (safePage - 1) * pagination.perPage;
        return filteredAndSortedProducts.value.slice(start, start + pagination.perPage);
    });

    return {
        products,
        reviews,
        categories,
        loading,
        error,
        lastUpdated,
        filters,
        sortState,
        pagination,
        totalProducts,
        activeProductsCount,
        discontinuedProductsCount,
        newProductsCount,
        totalReviews,
        averageRating,
        ratingDistribution,
        productStatistics,
        timeStatistics,
        categoryStatistics,
        availableCategories,
        filteredAndSortedProducts,
        paginatedProducts,
        totalPages,
        fetchStatistics,
        calculateProductStatistics,
        calculateRatingStatistics,
        calculateTimeStatistics,
        filterStatistics,
        sortStatistics,
    };
});
