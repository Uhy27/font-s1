<script setup>
import { onMounted, ref } from "vue";
import { catalogService, contentService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatDate } from "@/utils/format.js";
import ProductCard from "@/components/common/ProductCard.vue";
import LoadingState from "@/components/common/LoadingState.vue";

const isLoading = ref(true);
const errorMsg = ref("");
const categories = ref([]);
const featuredProducts = ref([]);
const newProducts = ref([]);
const bestsellerProducts = ref([]);
const saleProducts = ref([]);
const blogs = ref([]);

const loadHome = async () => {
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const [catRes, featRes, newRes, bestRes, saleRes, blogRes] = await Promise.all([
      catalogService.getCategories(),
      catalogService.getProducts({ featured: "true", perPage: 4 }),
      catalogService.getProducts({ isNew: "true", sort: "newest", perPage: 4 }),
      catalogService.getProducts({ bestseller: "true", sort: "bestseller", perPage: 4 }),
      catalogService.getProducts({ onSale: "true", perPage: 4 }),
      contentService.getBlogs(),
    ]);
    categories.value = catRes.data.data || [];
    featuredProducts.value = featRes.data.data || [];
    newProducts.value = newRes.data.data || [];
    bestsellerProducts.value = bestRes.data.data || [];
    saleProducts.value = saleRes.data.data || [];
    blogs.value = (blogRes.data.data || []).slice(0, 3);
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadHome);
</script>

<template>
  <div>
    <!-- Hero Banner -->
    <section class="py-5 border-bottom" style="background: linear-gradient(135deg, #f8f7f4 0%, #efece6 100%)">
      <div class="container py-lg-4">
        <div class="row align-items-center g-4">
          <div class="col-lg-6">
            <span class="badge text-bg-dark mb-3 px-3 py-2">BỘ SƯU TẬP CÔNG THÁI HỌC 2026</span>
            <h1 class="display-5 fw-bold mb-3">
              Nâng tầm góc làm việc <span style="color: var(--df-accent)">chuẩn Ergonomic</span>
            </h1>
            <p class="lead text-muted mb-4">
              Bàn nâng hạ điện, ghế lưới thoáng khí và thiết bị công nghệ tối giản giúp bạn làm việc tập trung, bảo vệ cột sống mỗi ngày.
            </p>
            <div class="d-flex flex-wrap gap-3">
              <router-link to="/collection" class="btn df-btn-accent btn-lg px-4">Khám phá sản phẩm</router-link>
              <router-link to="/collection/ban-lam-viec" class="btn btn-outline-dark btn-lg px-4">Bàn nâng hạ</router-link>
            </div>
          </div>
          <div class="col-lg-6">
            <img
              src="https://picsum.photos/seed/deskflow-hero/900/560"
              alt="DeskFlow Setup"
              class="img-fluid rounded-4 shadow-lg w-100 object-fit-cover"
              style="max-height: 400px"
            />
          </div>
        </div>
      </div>
    </section>

    <div class="container py-5">
      <LoadingState v-if="isLoading" text="Đang tải dữ liệu trang chủ..." />

      <div v-else-if="errorMsg" class="alert alert-danger d-flex justify-content-between align-items-center">
        <span>{{ errorMsg }}</span>
        <button type="button" class="btn btn-sm btn-outline-danger" @click="loadHome">Thử lại</button>
      </div>

      <template v-else>
        <!-- Featured Categories -->
        <section class="mb-5">
          <div class="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 class="fw-bold mb-1">Danh mục nổi bật</h2>
              <p class="text-muted mb-0">Chọn nhanh giải pháp phù hợp cho góc làm việc của bạn</p>
            </div>
            <router-link to="/collection" class="btn btn-outline-dark btn-sm">Xem tất cả →</router-link>
          </div>
          <div class="row g-3">
            <div v-for="cat in categories" :key="cat.id" class="col-6 col-md-4 col-lg-2">
              <router-link
                :to="`/collection/${cat.slug}`"
                class="df-card df-card-hover p-3 text-center text-decoration-none text-dark d-block h-100"
              >
                <img
                  :src="cat.image"
                  :alt="cat.name"
                  class="rounded-3 mb-2 w-100 object-fit-cover"
                  style="height: 100px"
                  loading="lazy"
                />
                <div class="fw-bold small">{{ cat.name }}</div>
                <small class="text-muted">{{ cat.productCount }} sản phẩm</small>
              </router-link>
            </div>
          </div>
        </section>

        <!-- Sale Products -->
        <section v-if="saleProducts.length > 0" class="mb-5">
          <div class="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 class="fw-bold mb-1">Ưu đãi nổi bật</h2>
              <p class="text-muted mb-0">Sản phẩm đang có chương trình khuyến mãi hấp dẫn</p>
            </div>
            <router-link to="/collection?onSale=true" class="btn btn-outline-dark btn-sm">Xem thêm →</router-link>
          </div>
          <div class="row g-4">
            <div v-for="p in saleProducts" :key="p.id" class="col-12 col-sm-6 col-lg-3">
              <ProductCard :product="p" />
            </div>
          </div>
        </section>

        <!-- Bestsellers -->
        <section v-if="bestsellerProducts.length > 0" class="mb-5">
          <div class="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 class="fw-bold mb-1">Sản phẩm bán chạy</h2>
              <p class="text-muted mb-0">Được khách hàng lựa chọn nhiều nhất tại DeskFlow</p>
            </div>
            <router-link to="/collection?sort=bestseller" class="btn btn-outline-dark btn-sm">Xem tất cả →</router-link>
          </div>
          <div class="row g-4">
            <div v-for="p in bestsellerProducts" :key="p.id" class="col-12 col-sm-6 col-lg-3">
              <ProductCard :product="p" />
            </div>
          </div>
        </section>

        <!-- New Arrivals -->
        <section v-if="newProducts.length > 0" class="mb-5">
          <div class="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 class="fw-bold mb-1">Sản phẩm mới</h2>
              <p class="text-muted mb-0">Các thiết kế mới nhất vừa cập bến</p>
            </div>
            <router-link to="/collection?sort=newest" class="btn btn-outline-dark btn-sm">Xem thêm →</router-link>
          </div>
          <div class="row g-4">
            <div v-for="p in newProducts" :key="p.id" class="col-12 col-sm-6 col-lg-3">
              <ProductCard :product="p" />
            </div>
          </div>
        </section>

        <!-- Recommended / Featured -->
        <section v-if="featuredProducts.length > 0" class="mb-5">
          <div class="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 class="fw-bold mb-1">Đề xuất cho bạn</h2>
              <p class="text-muted mb-0">Lựa chọn tối ưu từ chuyên gia công thái học</p>
            </div>
            <router-link to="/collection" class="btn btn-outline-dark btn-sm">Khám phá →</router-link>
          </div>
          <div class="row g-4">
            <div v-for="p in featuredProducts" :key="p.id" class="col-12 col-sm-6 col-lg-3">
              <ProductCard :product="p" />
            </div>
          </div>
        </section>

        <!-- Featured Blogs -->
        <section v-if="blogs.length > 0" class="pt-3">
          <div class="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 class="fw-bold mb-1">Blog &amp; Cảm hứng Setup</h2>
              <p class="text-muted mb-0">Kinh nghiệm bố trí không gian làm việc khoa học</p>
            </div>
            <router-link to="/blog" class="btn btn-outline-dark btn-sm">Đọc thêm →</router-link>
          </div>
          <div class="row g-4">
            <div v-for="post in blogs" :key="post.id" class="col-md-4">
              <router-link :to="`/blog/${post.slug}`" class="df-card df-card-hover text-decoration-none text-dark d-flex flex-column h-100 overflow-hidden">
                <img :src="post.coverImage" :alt="post.title" class="w-100 object-fit-cover" style="height: 190px" loading="lazy" />
                <div class="p-3 d-flex flex-column flex-grow-1">
                  <small class="text-muted mb-1">{{ post.category }} • {{ formatDate(post.publishedAt) }}</small>
                  <h6 class="fw-bold mb-2">{{ post.title }}</h6>
                  <p class="text-muted small mb-0 df-line-clamp-2">{{ post.excerpt }}</p>
                </div>
              </router-link>
            </div>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>
