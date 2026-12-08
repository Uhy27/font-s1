<script setup>
defineProps({
  averageRating: { type: Number, default: 0 },
  totalReviews: { type: Number, default: 0 },
  distribution: { type: Array, default: () => [] },
});
</script>

<template>
  <div class="df-card p-4 mb-4">
    <div class="row g-4 align-items-center">
      <!-- Điểm trung bình nổi bật -->
      <div class="col-md-4 text-center border-end-md">
        <div class="display-5 fw-bold text-warning">
          {{ totalReviews > 0 ? averageRating.toFixed(1) : "0.0" }}
        </div>
        <div class="fs-5 text-warning my-1" aria-label="Điểm đánh giá trung bình">
          <span v-for="star in 5" :key="star">
            {{ star <= Math.round(averageRating) ? "★" : "☆" }}
          </span>
        </div>
        <div class="small text-muted">
          <template v-if="totalReviews > 0">{{ totalReviews }} lượt đánh giá</template>
          <template v-else>Chưa có đánh giá nào</template>
        </div>
      </div>

      <!-- Phân bố 1–5 sao -->
      <div class="col-md-8">
        <div class="d-flex flex-column gap-2 small">
          <div v-for="item in distribution" :key="item.star" class="d-flex align-items-center gap-2">
            <span class="fw-semibold text-nowrap" style="width: 48px">{{ item.star }} ★</span>
            <div class="progress flex-grow-1" style="height: 10px">
              <div
                class="progress-bar bg-warning"
                role="progressbar"
                :style="{ width: `${item.percentage}%` }"
                :aria-valuenow="item.percentage"
                aria-valuemin="0"
                aria-valuemax="100"
              />
            </div>
            <span class="text-muted text-end text-nowrap" style="width: 84px">
              {{ item.count }} ({{ item.percentage }}%)
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@media (min-width: 768px) {
  .border-end-md {
    border-right: 1px solid #e4e4e7;
  }
}
</style>
