<script setup>
import { onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { catalogService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import ProductCard from "@/components/common/ProductCard.vue";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

const route = useRoute();
const router = useRouter();

const isLoading = ref(false);
const errorMsg = ref("");
const products = ref([]);
const categories = ref([]);
const brands = ref([]);
const meta = ref({ page: 1, perPage: 9, total: 0, totalPages: 1 });
const viewMode = ref("grid");

const filters = reactive({
  category: route.params.slug || route.query.category || "all",
  q: route.query.q || "",
  brand: route.query.brand || "",
  minPrice: route.query.minPrice || "",
  maxPrice: route.query.maxPrice || "",
  inStock: route.query.inStock === "true",
  onSale: route.query.onSale === "true",
  sort: route.query.sort || "featured",
  page: Number(route.query.page || 1),
});

const syncUrl = () => {
  const query = {};
  if (filters.q) query.q = filters.q;
  if (filters.brand) query.brand = filters.brand;
  if (filters.minPrice) query.minPrice = filters.minPrice;
  if (filters.maxPrice) query.maxPrice = filters.maxPrice;
  if (filters.inStock) query.inStock = "true";
  if (filters.onSale) query.onSale = "true";
  if (filters.sort && filters.sort !== "featured") query.sort = filters.sort;
  if (filters.page > 1) query.page = String(filters.page);

  const targetPath = filters.category && filters.category !== "all" ? `/collection/${filters.category}` : "/collection";
  router.replace({ path: targetPath, query });
};

const fetchProducts = async () => {
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const params = {
      category: filters.category,
      q: filters.q || undefined,
      brand: filters.brand || undefined,
      minPrice: filters.minPrice || undefined,
      maxPrice: filters.maxPrice || undefined,
      inStock: filters.inStock ? "true" : undefined,
      onSale: filters.onSale ? "true" : undefined,
      sort: filters.sort,
      page: filters.page,
      perPage: 9,
    };
    const { data } = await catalogService.getProducts(params);
    products.value = data.data || [];
    meta.value = data.meta || { page: 1, perPage: 9, total: products.value.length, totalPages: 1 };
    brands.value = data.meta?.brands || [];
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    isLoading.value = false;
  }
};

const applyFilters = (resetPage = true) => {
  if (resetPage) filters.page = 1;
  syncUrl();
  fetchProducts();
};

const clearFilters = () => {
  filters.category = "all";
  filters.q = "";
  filters.brand = "";
  filters.minPrice = "";
  filters.maxPrice = "";
  filters.inStock = false;
  filters.onSale = false;
  filters.sort = "featured";
  filters.page = 1;
  syncUrl();
  fetchProducts();
};

const changePage = (newPage) => {
  filters.page = newPage;
  syncUrl();
  fetchProducts();
  window.scrollTo({ top: 0, behavior: "smooth" });
};

onMounted(async () => {
  try {
    const { data } = await catalogService.getCategories();
    categories.value = data.data || [];
  } catch {
    categories.value = [];
  }
  fetchProducts();
});

watch(
  () => route.params.slug,
  (newSlug) => {
    const nextCat = newSlug || "all";
    if (filters.category !== nextCat) {
      filters.category = nextCat;
      filters.page = 1;
      fetchProducts();
    }
  },
);
</script>

<template>
  <div class="container py-4">
    <nav aria-label="breadcrumb" class="mb-3">
      <ol class="breadcrumb small">
        <li class="breadcrumb-item"><router-link to="/">Trang chủ</router-link></li>
        <li class="breadcrumb-item active">Bộ sưu tập sản phẩm</li>
      </ol>
    </nav>

    <div class="row g-4">
      <!-- Sidebar Filters -->
      <aside class="col-lg-3">
        <div class="df-card p-3 sticky-top" style="top: 84px">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h6 class="fw-bold mb-0">Bộ lọc sản phẩm</h6>
            <button type="button" class="btn btn-link btn-sm text-decoration-none p-0" @click="clearFilters">
              Xóa bộ lọc
            </button>
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold">Tìm theo tên</label>
            <div class="input-group input-group-sm">
              <input
                v-model="filters.q"
                type="text"
                class="form-control"
                placeholder="Nhập tên sản phẩm..."
                @keyup.enter="applyFilters(true)"
              />
              <button
                v-if="filters.q"
                type="button"
                class="btn btn-outline-secondary"
                title="Xóa từ khóa"
                @click="filters.q = ''; applyFilters(true)"
              >
                ✕
              </button>
            </div>
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold">Danh mục</label>
            <select v-model="filters.category" class="form-select form-select-sm" @change="applyFilters(true)">
              <option value="all">Tất cả danh mục</option>
              <option v-for="c in categories" :key="c.id" :value="c.slug">
                {{ c.name }} ({{ c.productCount }})
              </option>
            </select>
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold">Thương hiệu</label>
            <select v-model="filters.brand" class="form-select form-select-sm" @change="applyFilters(true)">
              <option value="">Tất cả thương hiệu</option>
              <option v-for="b in brands" :key="b" :value="b">{{ b }}</option>
            </select>
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold">Khoảng giá (VNĐ)</label>
            <div class="row g-2">
              <div class="col-6">
                <input v-model="filters.minPrice" type="number" min="0" step="50000" class="form-control form-control-sm" placeholder="Từ" />
              </div>
              <div class="col-6">
                <input v-model="filters.maxPrice" type="number" min="0" step="50000" class="form-control form-control-sm" placeholder="Đến" />
              </div>
            </div>
          </div>

          <div class="form-check mb-2">
            <input id="filterInStock" v-model="filters.inStock" class="form-check-input" type="checkbox" @change="applyFilters(true)" />
            <label class="form-check-label small" for="filterInStock">Chỉ hiển thị còn hàng</label>
          </div>

          <div class="form-check mb-3">
            <input id="filterOnSale" v-model="filters.onSale" class="form-check-input" type="checkbox" @change="applyFilters(true)" />
            <label class="form-check-label small" for="filterOnSale">Đang khuyến mãi</label>
          </div>

          <button type="button" class="btn btn-dark btn-sm w-100" @click="applyFilters(true)">Áp dụng bộ lọc</button>
        </div>
      </aside>

      <!-- Main Catalog -->
      <div class="col-lg-9">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 p-3 bg-light rounded-3 border">
          <div class="small text-muted">
            Tìm thấy <strong class="text-dark">{{ meta.total }}</strong> sản phẩm
          </div>
          <div class="d-flex align-items-center gap-2">
            <select v-model="filters.sort" class="form-select form-select-sm" style="width: auto" @change="applyFilters(true)">
              <option value="featured">Nổi bật nhất</option>
              <option value="newest">Mới nhất</option>
              <option value="bestseller">Bán chạy</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
            </select>
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn" :class="viewMode === 'grid' ? 'btn-dark' : 'btn-outline-dark'" @click="viewMode = 'grid'">
                Lưới
              </button>
              <button type="button" class="btn" :class="viewMode === 'list' ? 'btn-dark' : 'btn-outline-dark'" @click="viewMode = 'list'">
                Danh sách
              </button>
            </div>
          </div>
        </div>

        <LoadingState v-if="isLoading" text="Đang tải danh sách sản phẩm..." />
        <div v-else-if="errorMsg" class="alert alert-danger">{{ errorMsg }}</div>
        <EmptyState
          v-else-if="products.length === 0"
          icon="🔍"
          title="Không tìm thấy sản phẩm phù hợp"
          description="Hãy thử thay đổi hoặc xóa bớt bộ lọc để xem thêm nhiều lựa chọn khác."
          action-label="Xóa bộ lọc"
          @action="clearFilters"
        />

        <template v-else>
          <div class="row g-4">
            <div
              v-for="p in products"
              :key="p.id"
              :class="viewMode === 'list' ? 'col-12' : 'col-12 col-sm-6 col-xl-4'"
            >
              <ProductCard :product="p" :mode="viewMode" />
            </div>
          </div>
          <PaginationBar :page="meta.page" :total-pages="meta.totalPages" @update:page="changePage" />
        </template>
      </div>
    </div>
  </div>
</template>
