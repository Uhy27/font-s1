import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { catalogService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";

function extractList(response) {
    const payload = response?.data;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
}

function extractItem(response) {
    const payload = response?.data;
    if (payload && typeof payload === "object" && "data" in payload) return payload.data;
    return payload;
}

export const useReviewStore = defineStore("reviews", () => {
    const reviews = ref([]);
    const currentProductId = ref("");
    const loading = ref(false);
    const submitting = ref(false);
    const error = ref("");

    const selectedRating = ref(0); // 0 = tất cả, 1..5 = lọc theo sao
    const sortType = ref("newest"); // newest | oldest
    const page = ref(1);
    const perPage = ref(5);

    const fetchReviews = async (productId) => {
        if (!productId) return;
        currentProductId.value = String(productId);
        loading.value = true;
        error.value = "";
        selectedRating.value = 0;
        sortType.value = "newest";
        page.value = 1;

        try {
            const response = await catalogService.getReviews({
                productId: currentProductId.value,
                page: 1,
                perPage: 1000,
            });
            const list = extractList(response);
            // Đảm bảo chỉ giữ đánh giá của đúng sản phẩm hiện tại
            reviews.value = list.filter((r) => String(r.productId) === currentProductId.value);
        } catch (err) {
            reviews.value = [];
            error.value = extractErrorMessage(err, "Không thể tải danh sách đánh giá.");
        } finally {
            loading.value = false;
        }
    };

    const addReview = async (reviewData) => {
        if (submitting.value) return null;
        submitting.value = true;
        error.value = "";
        try {
            const response = await catalogService.createReview({
                productId: String(reviewData.productId),
                userName: String(reviewData.userName || "").trim(),
                rating: Number(reviewData.rating),
                comment: String(reviewData.comment || "").trim(),
            });
            const created = extractItem(response);
            if (created && String(created.productId) === currentProductId.value) {
                const exists = reviews.value.some((r) => String(r.id) === String(created.id));
                if (!exists) {
                    reviews.value = [created, ...reviews.value];
                }
            }
            page.value = 1;
            return created;
        } catch (err) {
            error.value = extractErrorMessage(err, "Không thể gửi đánh giá. Vui lòng thử lại.");
            throw err;
        } finally {
            submitting.value = false;
        }
    };

    const filterReviews = (rating) => {
        selectedRating.value = Number(rating) || 0;
        page.value = 1;
    };

    const sortReviews = (type) => {
        sortType.value = type === "oldest" ? "oldest" : "newest";
        page.value = 1;
    };

    const totalReviews = computed(() => reviews.value.length);

    const averageRating = computed(() => {
        if (reviews.value.length === 0) return 0;
        const sum = reviews.value.reduce((acc, r) => acc + Number(r.rating || 0), 0);
        return Number((sum / reviews.value.length).toFixed(1));
    });

    const ratingDistribution = computed(() => {
        const total = reviews.value.length;
        const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        for (const r of reviews.value) {
            const star = Math.round(Number(r.rating || 0));
            if (star >= 1 && star <= 5) counts[star] += 1;
        }
        return [5, 4, 3, 2, 1].map((star) => ({
            star,
            count: counts[star],
            percentage: total > 0 ? Math.round((counts[star] / total) * 100) : 0,
        }));
    });

    const filteredReviews = computed(() => {
        let list = reviews.value;
        if (selectedRating.value >= 1 && selectedRating.value <= 5) {
            list = list.filter((r) => Math.round(Number(r.rating || 0)) === selectedRating.value);
        }
        return [...list].sort((a, b) => {
            const timeA = new Date(a.createdAt || 0).getTime();
            const timeB = new Date(b.createdAt || 0).getTime();
            return sortType.value === "oldest" ? timeA - timeB : timeB - timeA;
        });
    });

    const totalPages = computed(() =>
        Math.max(1, Math.ceil(filteredReviews.value.length / perPage.value)),
    );

    const paginatedReviews = computed(() => {
        const safePage = Math.min(Math.max(1, page.value), totalPages.value);
        const start = (safePage - 1) * perPage.value;
        return filteredReviews.value.slice(start, start + perPage.value);
    });

    return {
        reviews,
        currentProductId,
        loading,
        submitting,
        error,
        selectedRating,
        sortType,
        page,
        perPage,
        totalReviews,
        averageRating,
        ratingDistribution,
        filteredReviews,
        paginatedReviews,
        totalPages,
        fetchReviews,
        addReview,
        filterReviews,
        sortReviews,
    };
});
