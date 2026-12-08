<script setup>
import { onMounted } from "vue";
import { useStatisticsStore } from "@/stores/statisticsStore.js";
import StatisticsCard from "@/components/statistics/StatisticsCard.vue";
import RatingChart from "@/components/statistics/RatingChart.vue";
import TimeChart from "@/components/statistics/TimeChart.vue";
import ProductChart from "@/components/statistics/ProductChart.vue";
import CategoryChart from "@/components/statistics/CategoryChart.vue";
import ProductStatisticsTable from "@/components/statistics/ProductStatisticsTable.vue";

const store = useStatisticsStore();

onMounted(() => {
  store.fetchStatistics();
});

const setTimeRange = (range) => {
  store.filterStatistics({ timeRange: range });
};
</script>

<template>
  <div>
    <!-- 1. Header -->
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
      <div>
        <h3 class="fw-bold mb-1">Thống kê sản phẩm &amp; Đánh giá</h3>
        <small class="text-muted">Dữ liệu được tính toán trực tiếp từ hệ thống API</small>
      </div>
      <button type="button" class="btn btn-sm btn-outline-dark" :disabled="store.loading" @click="store.fetchStatistics">
        {{ store.loading ? "Đang tải..." : "Làm mới dữ liệu" }}
      </button>
    </div>

    <!-- 2. Bộ lọc thời gian -->
    <div class="df-card p-3 mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
      <div class="btn-group btn-group-sm" role="group" aria-label="Bộ lọc thời gian">
        <button
          type="button"
          class="btn"
          :class="store.filters.timeRange === 'today' ? 'btn-dark' : 'btn-outline-dark'"
          @click="setTimeRange('today')"
        >
          Hôm nay
        </button>
        <button
          type="button"
          class="btn"
          :class="store.filters.timeRange === '7d' ? 'btn-dark' : 'btn-outline-dark'"
          @click="setTimeRange('7d')"
        >
          7 ngày
        </button>
        <button
          type="button"
          class="btn"
          :class="store.filters.timeRange === '30d' ? 'btn-dark' : 'btn-outline-dark'"
          @click="setTimeRange('30d')"
        >
          30 ngày
        </button>
        <button
          type="button"
          class="btn"
          :class="store.filters.timeRange === 'all' ? 'btn-dark' : 'btn-outline-dark'"
          @click="setTimeRange('all')"
        >
          Tất cả
        </button>
        <button
          type="button"
          class="btn"
          :class="store.filters.timeRange === 'custom' ? 'btn-dark' : 'btn-outline-dark'"
          @click="setTimeRange('custom')"
        >
          Tùy chọn
        </button>
      </div>

      <div v-if="store.filters.timeRange === 'custom'" class="d-flex align-items-center gap-2 flex-wrap">
        <input
          type="date"
          class="form-control form-control-sm"
          style="width: auto"
          :value="store.filters.fromDate"
          @input="store.filterStatistics({ fromDate: $event.target.value })"
        />
        <span class="small text-muted">đến</span>
        <input
          type="date"
          class="form-control form-control-sm"
          style="width: auto"
          :value="store.filters.toDate"
          @input="store.filterStatistics({ toDate: $event.target.value })"
        />
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="store.loading" class="row g-3 mb-4">
      <div v-for="n in 6" :key="n" class="col-6 col-md-4 col-xl-2">
        <div class="df-card p-3 placeholder-glow">
          <span class="placeholder col-8 mb-2" />
          <span class="placeholder col-5 placeholder-lg" />
        </div>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="store.error" class="alert alert-danger d-flex justify-content-between align-items-center">
      <span>{{ store.error }}</span>
      <button type="button" class="btn btn-sm btn-outline-danger" @click="store.fetchStatistics">Thử lại</button>
    </div>

    <template v-else>
      <!-- 3. Các thẻ tổng quan -->
      <div class="row g-3 mb-3">
        <div class="col-6 col-md-4 col-xl-2">
          <StatisticsCard title="Tổng sản phẩm" :value="store.totalProducts" icon="📦" tone="dark" />
        </div>
        <div class="col-6 col-md-4 col-xl-2">
          <StatisticsCard title="Đang hoạt động" :value="store.activeProductsCount" icon="✅" tone="success" />
        </div>
        <div class="col-6 col-md-4 col-xl-2">
          <StatisticsCard title="Ngừng kinh doanh" :value="store.discontinuedProductsCount" icon="⛔" tone="danger" />
        </div>
        <div class="col-6 col-md-4 col-xl-2">
          <StatisticsCard title="Sản phẩm mới" :value="store.newProductsCount" subtitle="Trong 30 ngày" icon="✨" tone="primary" />
        </div>
        <div class="col-6 col-md-4 col-xl-2">
          <StatisticsCard title="Tổng đánh giá" :value="store.totalReviews" icon="💬" tone="accent" />
        </div>
        <div class="col-6 col-md-4 col-xl-2">
          <StatisticsCard
            title="Điểm TB hệ thống"
            :value="store.totalReviews > 0 ? `${store.averageRating} ★` : 'Chưa có'"
            icon="⭐"
            :tone="store.averageRating >= 4 ? 'success' : store.averageRating >= 3 ? 'warning' : 'dark'"
          />
        </div>
      </div>

      <!-- Thống kê đánh giá theo thời gian -->
      <div class="row g-3 mb-4">
        <div class="col-md-4">
          <StatisticsCard
            title="Đánh giá hôm nay"
            :value="store.timeStatistics.todayCount"
            subtitle="Tính từ 00:00 hôm nay"
            icon="📅"
            tone="primary"
          />
        </div>
        <div class="col-md-4">
          <StatisticsCard
            title="Đánh giá 7 ngày gần nhất"
            :value="store.timeStatistics.last7DaysCount"
            :subtitle="`7 ngày trước: ${store.timeStatistics.prev7DaysCount}`"
            :trend="store.timeStatistics.growth7d"
            icon="📈"
            tone="accent"
          />
        </div>
        <div class="col-md-4">
          <StatisticsCard
            title="Đánh giá 30 ngày gần nhất"
            :value="store.timeStatistics.last30DaysCount"
            :subtitle="`30 ngày trước: ${store.timeStatistics.prev30DaysCount}`"
            :trend="store.timeStatistics.growth30d"
            icon="🗓️"
            tone="success"
          />
        </div>
      </div>

      <!-- 4. Biểu đồ đánh giá -->
      <div class="row g-4 mb-4">
        <div class="col-lg-7">
          <TimeChart :daily-series="store.timeStatistics.dailySeries" />
        </div>
        <div class="col-lg-5">
          <RatingChart :distribution="store.ratingDistribution.distribution" :total-reviews="store.totalReviews" />
        </div>
      </div>

      <!-- 5. Biểu đồ sản phẩm & danh mục -->
      <div class="row g-4 mb-4">
        <div class="col-lg-7">
          <ProductChart :products="store.productStatistics" />
        </div>
        <div class="col-lg-5">
          <CategoryChart :categories="store.categoryStatistics" />
        </div>
      </div>

      <!-- 6. Bảng thống kê chi tiết sản phẩm -->
      <div class="mb-4">
        <ProductStatisticsTable
          :items="store.paginatedProducts"
          :total-items="store.filteredAndSortedProducts.length"
          :categories="store.availableCategories"
          :filters="store.filters"
          :sort-state="store.sortState"
          :page="store.pagination.page"
          :total-pages="store.totalPages"
          @update-filter="store.filterStatistics"
          @sort="store.sortStatistics"
          @change-page="store.pagination.page = $event"
        />
      </div>

      <!-- 7. Khu vực sản phẩm nổi bật & cần cải thiện -->
      <div class="row g-4">
        <div class="col-lg-6">
          <div class="df-card p-4 h-100">
            <h6 class="fw-bold mb-3 text-success">Sản phẩm nổi bật</h6>

            <div class="mb-3 pb-3 border-bottom">
              <div class="small text-muted mb-1">Đánh giá tốt nhất</div>
              <div v-if="store.ratingDistribution.bestRatedProduct" class="d-flex justify-content-between align-items-center">
                <router-link
                  :to="`/admin/products/${store.ratingDistribution.bestRatedProduct.id}/edit`"
                  class="fw-semibold text-dark text-decoration-none"
                >
                  {{ store.ratingDistribution.bestRatedProduct.name }}
                </router-link>
                <span class="badge text-bg-success">
                  {{ store.ratingDistribution.bestRatedProduct.averageRating }} ★ ({{ store.ratingDistribution.bestRatedProduct.reviewCount }} lượt)
                </span>
              </div>
              <div v-else class="small text-muted">Chưa có sản phẩm nào được đánh giá.</div>
            </div>

            <div>
              <div class="small text-muted mb-1">Được đánh giá nhiều nhất</div>
              <div v-if="store.ratingDistribution.mostReviewedProduct" class="d-flex justify-content-between align-items-center">
                <router-link
                  :to="`/admin/products/${store.ratingDistribution.mostReviewedProduct.id}/edit`"
                  class="fw-semibold text-dark text-decoration-none"
                >
                  {{ store.ratingDistribution.mostReviewedProduct.name }}
                </router-link>
                <span class="badge text-bg-primary">
                  {{ store.ratingDistribution.mostReviewedProduct.reviewCount }} lượt ({{ store.ratingDistribution.mostReviewedProduct.averageRating }} ★)
                </span>
              </div>
              <div v-else class="small text-muted">Chưa có sản phẩm nào được đánh giá.</div>
            </div>
          </div>
        </div>

        <div class="col-lg-6">
          <div class="df-card p-4 h-100">
            <h6 class="fw-bold mb-3 text-danger">Sản phẩm cần cải thiện</h6>

            <div class="mb-3 pb-3 border-bottom">
              <div class="small text-muted mb-1">Đánh giá thấp nhất</div>
              <div v-if="store.ratingDistribution.lowestRatedProduct" class="d-flex justify-content-between align-items-center">
                <router-link
                  :to="`/admin/products/${store.ratingDistribution.lowestRatedProduct.id}/edit`"
                  class="fw-semibold text-dark text-decoration-none"
                >
                  {{ store.ratingDistribution.lowestRatedProduct.name }}
                </router-link>
                <span class="badge text-bg-danger">
                  {{ store.ratingDistribution.lowestRatedProduct.averageRating }} ★ ({{ store.ratingDistribution.lowestRatedProduct.reviewCount }} lượt)
                </span>
              </div>
              <div v-else class="small text-muted">Chưa có sản phẩm nào được đánh giá.</div>
            </div>

            <div>
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="small text-muted">Sản phẩm chưa có đánh giá</span>
                <span class="badge text-bg-secondary">{{ store.ratingDistribution.unratedCount }}</span>
              </div>
              <div v-if="store.ratingDistribution.unratedProducts.length === 0" class="small text-success">
                Tất cả sản phẩm đều đã có đánh giá.
              </div>
              <ul v-else class="list-group list-group-flush small">
                <li
                  v-for="p in store.ratingDistribution.unratedProducts.slice(0, 5)"
                  :key="p.id"
                  class="list-group-item d-flex justify-content-between px-0 py-1"
                >
                  <router-link :to="`/admin/products/${p.id}/edit`" class="text-dark text-decoration-none">
                    {{ p.name }}
                  </router-link>
                  <span class="text-muted">{{ p.categoryName }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
