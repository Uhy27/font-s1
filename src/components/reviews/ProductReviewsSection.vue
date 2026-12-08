<script setup>
import { onMounted, watch } from "vue";
import { useReviewStore } from "@/stores/reviewStore.js";
import { useAuth } from "@/composables/useAuth.js";
import { useToast } from "@/composables/useToast.js";
import { extractErrorMessage } from "@/services/http.js";
import ReviewSummary from "./ReviewSummary.vue";
import ReviewForm from "./ReviewForm.vue";
import ReviewList from "./ReviewList.vue";

const props = defineProps({
  productId: { type: [String, Number], required: true },
});

const reviewStore = useReviewStore();
const { user } = useAuth();
const toast = useToast();

const load = () => {
  if (props.productId) {
    reviewStore.fetchReviews(props.productId);
  }
};

onMounted(load);
watch(() => props.productId, load);

const handleSubmitReview = async ({ userName, rating, comment, resetForm }) => {
  try {
    await reviewStore.addReview({
      productId: props.productId,
      userName,
      rating,
      comment,
    });
    toast.success("Cảm ơn bạn đã gửi đánh giá sản phẩm!");
    resetForm();
  } catch (err) {
    toast.error(extractErrorMessage(err, "Gửi đánh giá thất bại. Vui lòng thử lại."));
  }
};
</script>

<template>
  <section class="mt-5 pt-4 border-top">
    <h4 class="fw-bold mb-3">Đánh giá sản phẩm</h4>

    <!-- Tổng quan điểm TB & phân bố sao -->
    <ReviewSummary
      :average-rating="reviewStore.averageRating"
      :total-reviews="reviewStore.totalReviews"
      :distribution="reviewStore.ratingDistribution"
    />

    <!-- Form gửi đánh giá + Danh sách nhận xét -->
    <div class="row g-4">
      <div class="col-lg-5">
        <ReviewForm
          :submitting="reviewStore.submitting"
          :default-user-name="user?.name || ''"
          @submit="handleSubmitReview"
        />
      </div>

      <div class="col-lg-7">
        <ReviewList
          :reviews="reviewStore.paginatedReviews"
          :total-filtered="reviewStore.filteredReviews.length"
          :loading="reviewStore.loading"
          :error="reviewStore.error"
          :selected-rating="reviewStore.selectedRating"
          :sort-type="reviewStore.sortType"
          :page="reviewStore.page"
          :total-pages="reviewStore.totalPages"
          @filter="reviewStore.filterReviews"
          @sort="reviewStore.sortReviews"
          @change-page="reviewStore.page = $event"
          @retry="load"
        />
      </div>
    </div>
  </section>
</template>
