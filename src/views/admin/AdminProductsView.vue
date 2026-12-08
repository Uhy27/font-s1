<script setup>
import { onMounted, ref } from "vue";
import { adminService, catalogService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, getProductImage } from "@/utils/format.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

const toast = useToast();
const isLoading = ref(true);
const products = ref([]);
const categories = ref([]);
const q = ref("");
const category = ref("all");
const meta = ref({ page: 1, totalPages: 1 });

const loadProducts = async (page = 1) => {
  isLoading.value = true;
  try {
    const { data } = await catalogService.getProducts({
      q: q.value || undefined,
      category: category.value,
      page,
      perPage: 10,
      sort: "newest",
    });
    products.value = data.data || [];
    meta.value = data.meta || { page: 1, totalPages: 1 };
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

onMounted(async () => {
  try {
    const { data } = await catalogService.getCategories();
    categories.value = data.data || [];
  } catch {
    categories.value = [];
  }
  loadProducts(1);
});

const removeProduct = async (p) => {
  if (!confirm(`Xóa sản phẩm "${p.ten}"?`)) return;
  try {
    await adminService.deleteProduct(p.id);
    toast.success("Đã xóa sản phẩm.");
    loadProducts(meta.value.page);
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};
</script>

<template>
  <div>
    <div class="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
      <h3 class="fw-bold mb-0">Quản lý sản phẩm</h3>
      <router-link to="/admin/products/create" class="btn df-btn-accent btn-sm px-3">+ Thêm sản phẩm</router-link>
    </div>

    <div class="df-card p-3 mb-3">
      <div class="row g-2">
        <div class="col-md-5">
          <input v-model="q" type="search" class="form-control form-control-sm" placeholder="Tìm tên hoặc SKU..." @keyup.enter="loadProducts(1)" />
        </div>
        <div class="col-md-4">
          <select v-model="category" class="form-select form-select-sm" @change="loadProducts(1)">
            <option value="all">Tất cả danh mục</option>
            <option v-for="c in categories" :key="c.id" :value="c.slug">{{ c.name }}</option>
          </select>
        </div>
        <div class="col-md-3">
          <button type="button" class="btn btn-dark btn-sm w-100" @click="loadProducts(1)">Lọc</button>
        </div>
      </div>
    </div>

    <LoadingState v-if="isLoading" text="Đang tải danh sách sản phẩm..." />
    <div v-else class="df-card overflow-hidden">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Ảnh</th>
              <th>Sản phẩm</th>
              <th>Danh mục</th>
              <th>Giá bán</th>
              <th>Tồn kho</th>
              <th class="text-end">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in products" :key="p.id">
              <td><img :src="getProductImage(p)" :alt="p.ten" class="rounded" style="width: 48px; height: 48px; object-fit: cover" /></td>
              <td>
                <div class="fw-bold small">{{ p.ten }}</div>
                <small class="text-muted">{{ p.sku || p.id }}</small>
              </td>
              <td class="small">{{ p.categoryName }}</td>
              <td class="small">
                <div class="fw-semibold">{{ formatCurrency(p.salePrice || p.gia) }}</div>
                <small v-if="p.salePrice" class="text-muted text-decoration-line-through">{{ formatCurrency(p.gia) }}</small>
              </td>
              <td>
                <span class="badge" :class="p.ton_kho <= 10 ? 'text-bg-danger' : 'text-bg-success'">{{ p.ton_kho }}</span>
              </td>
              <td class="text-end">
                <router-link :to="`/admin/products/${p.id}/edit`" class="btn btn-sm btn-outline-dark me-1">Sửa</router-link>
                <button type="button" class="btn btn-sm btn-outline-danger" @click="removeProduct(p)">Xóa</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <PaginationBar :page="meta.page" :total-pages="meta.totalPages" @update:page="loadProducts" />
  </div>
</template>
