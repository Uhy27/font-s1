<script setup>
import { formatDate } from "@/utils/format.js";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

defineProps({
  reviews: { type: Array, default: () => [] },
  totalFiltered: { type: Number, default: 0 },
  loading: { type: Boolean, default: false },
  error: { type: String, default: "" },
  selectedRating: { type: Number, default: 0 },
  sortType: { type: String, default: "newest" },
  page: { type: Number, default: 1 },
  totalPages: { type: Number, default: 1 },
});

const emit = defineEmits(["filter", "sort", "change-page", "retry"]);

const getInitials = (name) => {
  const parts = String(name || "KH").trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "KH";
};
</script>

<template>
  <div>
    <!-- Bộ lọc và sắp xếp -->
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <div class="d-flex flex-wrap gap-1">
        <button
          type="button"
          class="btn btn-sm"
          :class="selectedRating === 0 ? 'btn-dark' : 'btn-outline-secondary'"
          @click="emit('filter', 0)"
        >
          Tất cả
        </button>
        <button
          v-for="star in [5, 4, 3, 2, 1]"
          :key="star"
          type="button"
          class="btn btn-sm"
          :class="selectedRating === star ? 'btn-warning text-dark fw-semibold' : 'btn-outline-secondary'"
          @click="emit('filter', star)"
        >
          {{ star }} ★
        </button>
      </div>

      <div class="d-flex align-items-center gap-2">
        <small class="text-muted">{{ totalFiltered }} nhận xét</small>
        <select
          class="form-select form-select-sm"
          style="width: auto"
          :value="sortType"
          aria-label="Sắp xếp đánh giá"
          @change="emit('sort', $event.target.value)"
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
        </select>
      </div>
    </div>

    <!-- Loading -->
    <LoadingState v-if="loading" text="Đang tải đánh giá sản phẩm..." />

    <!-- Error -->
    <div v-else-if="error" class="alert alert-danger d-flex justify-content-between align-items-center">
      <span class="small">{{ error }}</span>
      <button type="button" class="btn btn-sm btn-outline-danger" @click="emit('retry')">Thử lại</button>
    </div>

    <!-- Empty -->
    <EmptyState
      v-else-if="reviews.length === 0"
      :title="selectedRating > 0 ? `Chưa có đánh giá ${selectedRating} sao` : 'Chưa có đánh giá nào'"
      description="Hãy là người đầu tiên chia sẻ cảm nhận về sản phẩm này."
    />

    <!-- Danh sách đánh giá -->
    <div v-else class="d-flex flex-column gap-3">
      <article v-for="rev in reviews" :key="rev.id" class="df-card p-3">
        <div class="d-flex align-items-start gap-3">
          <img
            v-if="rev.avatar"
            :src="rev.avatar"
            :alt="rev.userName || rev.authorName"
            class="rounded-circle object-fit-cover border"
            style="width: 40px; height: 40px; flex-shrink: 0"
          />
          <div v-else class="review-avatar" aria-hidden="true">
            {{ getInitials(rev.userName || rev.authorName) }}
          </div>

          <div class="flex-grow-1">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-1">
              <strong class="small">{{ rev.userName || rev.authorName || "Khách hàng" }}</strong>
              <small class="text-muted">{{ formatDate(rev.createdAt, true) }}</small>
            </div>
            <div class="text-warning small my-1" :aria-label="`${rev.rating} trên 5 sao`">
              {{ "★".repeat(Math.round(rev.rating || 0)) }}{{ "☆".repeat(5 - Math.round(rev.rating || 0)) }}
            </div>
            <p class="mb-0 small text-secondary">{{ rev.comment }}</p>
          </div>
        </div>
      </article>
    </div>

    <PaginationBar
      v-if="totalPages > 1"
      :page="page"
      :total-pages="totalPages"
      @update:page="emit('change-page', $event)"
    />
  </div>
</template>

<style scoped>
.review-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #18181b;
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
</style>
