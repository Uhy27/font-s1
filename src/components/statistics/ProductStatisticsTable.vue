<script setup>
import { formatCurrency } from "@/utils/format.js";
import PaginationBar from "@/components/common/PaginationBar.vue";
import EmptyState from "@/components/common/EmptyState.vue";

defineProps({
  items: { type: Array, default: () => [] },
  totalItems: { type: Number, default: 0 },
  categories: { type: Array, default: () => [] },
  filters: { type: Object, required: true },
  sortState: { type: Object, required: true },
  page: { type: Number, default: 1 },
  totalPages: { type: Number, default: 1 },
});

const emit = defineEmits(["update-filter", "sort", "change-page"]);

const sortIcon = (sortState, key) => {
  if (sortState.by !== key) return "↕";
  return sortState.order === "asc" ? "↑" : "↓";
};
</script>

<template>
  <div class="df-card p-4">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <div>
        <h6 class="fw-bold mb-0">Bảng thống kê chi tiết sản phẩm</h6>
        <small class="text-muted">Hiển thị {{ items.length }} / {{ totalItems }} sản phẩm</small>
      </div>

      <div class="d-flex flex-wrap gap-2">
        <input
          type="search"
          class="form-control form-control-sm"
          style="width: 210px"
          placeholder="Tìm theo tên hoặc mã SP..."
          :value="filters.search"
          @input="emit('update-filter', { search: $event.target.value })"
        />

        <select
          class="form-select form-select-sm"
          style="width: auto"
          :value="filters.category"
          @change="emit('update-filter', { category: $event.target.value })"
        >
          <option value="all">Tất cả danh mục</option>
          <option v-for="cat in categories" :key="cat.slug" :value="cat.slug">{{ cat.name }}</option>
        </select>

        <select
          class="form-select form-select-sm"
          style="width: auto"
          :value="filters.status"
          @change="emit('update-filter', { status: $event.target.value })"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="discontinued">Ngừng kinh doanh</option>
        </select>
      </div>
    </div>

    <EmptyState
      v-if="items.length === 0"
      title="Không tìm thấy sản phẩm phù hợp"
      description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc danh mục / trạng thái."
    />

    <div v-else class="table-responsive">
      <table class="table table-hover align-middle small mb-0">
        <thead class="table-light">
          <tr>
            <th>Mã SP</th>
            <th>Sản phẩm</th>
            <th>Danh mục</th>
            <th class="text-end sortable" @click="emit('sort', 'price')">
              Giá bán {{ sortIcon(sortState, "price") }}
            </th>
            <th class="text-center sortable" @click="emit('sort', 'reviewCount')">
              Đánh giá {{ sortIcon(sortState, "reviewCount") }}
            </th>
            <th class="text-center sortable" @click="emit('sort', 'averageRating')">
              Điểm TB {{ sortIcon(sortState, "averageRating") }}
            </th>
            <th class="text-center">Cao / Thấp nhất</th>
            <th class="text-center">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td class="fw-semibold text-muted">{{ item.id }}</td>
            <td>
              <div class="d-flex align-items-center gap-2">
                <img
                  v-if="item.image"
                  :src="item.image"
                  :alt="item.name"
                  class="rounded border object-fit-cover"
                  style="width: 40px; height: 40px; flex-shrink: 0"
                />
                <div>
                  <router-link :to="`/admin/products/${item.id}/edit`" class="fw-semibold text-dark text-decoration-none">
                    {{ item.name }}
                  </router-link>
                  <div class="text-muted" style="font-size: 0.75rem">Tồn kho: {{ item.stock }}</div>
                </div>
              </div>
            </td>
            <td>{{ item.categoryName }}</td>
            <td class="text-end fw-semibold">{{ formatCurrency(item.price) }}</td>
            <td class="text-center">
              <span class="badge rounded-pill" :class="item.reviewCount > 0 ? 'text-bg-primary' : 'text-bg-light border text-muted'">
                {{ item.reviewCount }}
              </span>
            </td>
            <td class="text-center">
              <span
                v-if="item.reviewCount > 0"
                class="fw-bold"
                :class="item.averageRating >= 4 ? 'text-success' : item.averageRating >= 3 ? 'text-warning' : 'text-danger'"
              >
                {{ item.averageRating }} ★
              </span>
              <span v-else class="text-muted">Chưa có</span>
            </td>
            <td class="text-center">
              <template v-if="item.reviewCount > 0">
                <span class="text-success fw-semibold">{{ item.maxRating }}★</span>
                <span class="text-muted mx-1">/</span>
                <span class="text-danger fw-semibold">{{ item.minRating }}★</span>
              </template>
              <span v-else class="text-muted">—</span>
            </td>
            <td class="text-center">
              <span class="badge" :class="item.status === 'active' ? 'text-bg-success' : 'text-bg-secondary'">
                {{ item.status === "active" ? "Đang hoạt động" : "Ngừng kinh doanh" }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="totalPages > 1" class="mt-3">
      <PaginationBar :page="page" :total-pages="totalPages" @update:page="emit('change-page', $event)" />
    </div>
  </div>
</template>

<style scoped>
.sortable {
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}
.sortable:hover {
  color: var(--df-accent, #e8590c);
}
</style>
