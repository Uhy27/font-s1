<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { catalogService, contentService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useAuth } from "@/composables/useAuth.js";
import { useCart } from "@/composables/useCart.js";
import { useWishlist } from "@/composables/useWishlist.js";
import { useToast } from "@/composables/useToast.js";

const router = useRouter();
const { user, isAuthenticated, isAdmin, logout, refreshUser } = useAuth();
const { totalCount, fetchCart } = useCart();
const { wishlistItems, fetchWishlist } = useWishlist();
const toast = useToast();

const categories = ref([]);
const searchQuery = ref("");
const newsletterEmail = ref("");
const newsletterLoading = ref(false);

const loadShellData = async () => {
  try {
    const { data } = await catalogService.getCategories();
    categories.value = data.data || [];
  } catch {
    categories.value = [];
  }
  await Promise.all([
    isAuthenticated.value ? refreshUser() : Promise.resolve(),
    fetchCart(),
    fetchWishlist(),
  ]);
};

onMounted(loadShellData);

const submitSearch = () => {
  const q = searchQuery.value.trim();
  router.push(q ? { path: "/search", query: { q } } : "/search");
};

const handleLogout = async () => {
  await logout();
  fetchCart();
  fetchWishlist();
  toast.info("Bạn đã đăng xuất.");
  router.push("/");
};

const submitNewsletter = async () => {
  const email = newsletterEmail.value.trim();
  if (!email) {
    toast.warning("Vui lòng nhập email của bạn.");
    return;
  }
  newsletterLoading.value = true;
  try {
    const { data } = await contentService.subscribeNewsletter(email);
    toast.success(data.data?.message || "Đăng ký nhận tin thành công!");
    newsletterEmail.value = "";
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    newsletterLoading.value = false;
  }
};
</script>

<template>
  <div class="d-flex flex-column min-vh-100">
    <!-- Topbar -->
    <div class="bg-dark text-white-50 py-1 small">
      <div class="container d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span>Giao nhanh 2h nội thành HN &amp; HCM • Miễn phí ship đơn từ 1.000.000₫</span>
        <div class="d-flex gap-3">
          <router-link to="/policy" class="text-white-50 text-decoration-none">Chính sách</router-link>
          <router-link to="/contact" class="text-white-50 text-decoration-none">Hotline: 1900 6868</router-link>
        </div>
      </div>
    </div>

    <!-- Header -->
    <header class="sticky-top bg-white border-bottom shadow-sm">
      <nav class="navbar navbar-expand-lg py-2">
        <div class="container">
          <router-link class="navbar-brand fw-bold fs-4 text-dark" to="/">
            Desk<span style="color: var(--df-accent)">Flow</span>
          </router-link>

          <button
            class="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#clientNavbar"
            aria-controls="clientNavbar"
            aria-expanded="false"
            aria-label="Mở menu"
          >
            <span class="navbar-toggler-icon"></span>
          </button>

          <div class="collapse navbar-collapse" id="clientNavbar">
            <ul class="navbar-nav me-auto mb-2 mb-lg-0">
              <li class="nav-item">
                <router-link class="nav-link fw-medium" to="/">Trang chủ</router-link>
              </li>
              <li class="nav-item dropdown">
                <a class="nav-link dropdown-toggle fw-medium" href="#" role="button" data-bs-toggle="dropdown">
                  Danh mục
                </a>
                <ul class="dropdown-menu">
                  <li>
                    <router-link class="dropdown-item fw-semibold" to="/collection">Tất cả sản phẩm</router-link>
                  </li>
                  <li><hr class="dropdown-divider" /></li>
                  <li v-for="cat in categories" :key="cat.id">
                    <router-link class="dropdown-item" :to="`/collection/${cat.slug}`">
                      {{ cat.name }} ({{ cat.productCount }})
                    </router-link>
                  </li>
                </ul>
              </li>
              <li class="nav-item">
                <router-link class="nav-link fw-medium" to="/rewards">Tích điểm</router-link>
              </li>
              <li class="nav-item">
                <router-link class="nav-link fw-medium" to="/blog">Blog</router-link>
              </li>
              <li class="nav-item">
                <router-link class="nav-link fw-medium" to="/about">Giới thiệu</router-link>
              </li>
              <li class="nav-item">
                <router-link class="nav-link fw-medium" to="/contact">Liên hệ</router-link>
              </li>
            </ul>

            <!-- Search bar -->
            <form class="d-flex me-lg-3 my-2 my-lg-0" role="search" @submit.prevent="submitSearch">
              <div class="input-group input-group-sm">
                <input
                  v-model="searchQuery"
                  type="search"
                  class="form-control"
                  placeholder="Tìm sản phẩm, mã SKU..."
                  aria-label="Tìm kiếm"
                />
                <button class="btn btn-outline-dark" type="submit">Tìm</button>
              </div>
            </form>

            <!-- Action icons -->
            <div class="d-flex align-items-center gap-2">
              <router-link to="/wishlist" class="btn btn-sm btn-outline-secondary position-relative" title="Yêu thích">
                ♡
                <span
                  v-if="wishlistItems.length > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                >
                  {{ wishlistItems.length }}
                </span>
              </router-link>

              <router-link to="/cart" class="btn btn-sm btn-outline-dark position-relative" title="Giỏ hàng">
                🛒 Giỏ hàng
                <span
                  v-if="totalCount > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill"
                  style="background: var(--df-accent)"
                >
                  {{ totalCount }}
                </span>
              </router-link>

              <div v-if="isAuthenticated" class="dropdown">
                <button class="btn btn-sm btn-dark dropdown-toggle" type="button" data-bs-toggle="dropdown">
                  {{ user?.name || "Tài khoản" }}
                </button>
                <ul class="dropdown-menu dropdown-menu-end">
                  <li><router-link class="dropdown-item" to="/account">Tài khoản của tôi</router-link></li>
                  <li><router-link class="dropdown-item" to="/account/orders">Đơn hàng của tôi</router-link></li>
                  <li><router-link class="dropdown-item" to="/wishlist">Sản phẩm yêu thích</router-link></li>
                  <li><router-link class="dropdown-item" to="/rewards">Điểm thưởng ({{ user?.points || 0 }})</router-link></li>
                  <li v-if="isAdmin"><hr class="dropdown-divider" /></li>
                  <li v-if="isAdmin">
                    <router-link class="dropdown-item fw-bold text-primary" to="/admin">Trang Quản Trị</router-link>
                  </li>
                  <li><hr class="dropdown-divider" /></li>
                  <li><button type="button" class="dropdown-item text-danger" @click="handleLogout">Đăng xuất</button></li>
                </ul>
              </div>
              <router-link v-else to="/login" class="btn btn-sm btn-dark">Đăng nhập</router-link>
            </div>
          </div>
        </div>
      </nav>
    </header>

    <!-- Main view -->
    <main class="flex-grow-1">
      <router-view />
    </main>

    <!-- Footer -->
    <footer class="bg-dark text-light pt-5 pb-4 mt-5">
      <div class="container">
        <div class="row g-4 pb-4 border-bottom border-secondary">
          <div class="col-lg-4">
            <h5 class="fw-bold mb-3">Desk<span style="color: var(--df-accent)">Flow</span></h5>
            <p class="text-white-50 small">
              Giải pháp nội thất &amp; thiết bị công thái học hiện đại giúp nâng cao sức khỏe và hiệu suất làm việc mỗi ngày.
            </p>
          </div>
          <div class="col-6 col-lg-2">
            <h6 class="fw-bold mb-3">Mua sắm</h6>
            <ul class="list-unstyled small d-flex flex-column gap-2">
              <li><router-link to="/collection" class="text-white-50 text-decoration-none">Tất cả sản phẩm</router-link></li>
              <li><router-link to="/search" class="text-white-50 text-decoration-none">Tìm kiếm</router-link></li>
              <li><router-link to="/rewards" class="text-white-50 text-decoration-none">Tích điểm đổi quà</router-link></li>
              <li><router-link to="/account/orders" class="text-white-50 text-decoration-none">Tra cứu đơn hàng</router-link></li>
            </ul>
          </div>
          <div class="col-6 col-lg-2">
            <h6 class="fw-bold mb-3">Thông tin</h6>
            <ul class="list-unstyled small d-flex flex-column gap-2">
              <li><router-link to="/about" class="text-white-50 text-decoration-none">Về DeskFlow</router-link></li>
              <li><router-link to="/blog" class="text-white-50 text-decoration-none">Blog kiến thức</router-link></li>
              <li><router-link to="/contact" class="text-white-50 text-decoration-none">Liên hệ</router-link></li>
              <li><router-link to="/policy" class="text-white-50 text-decoration-none">Chính sách</router-link></li>
            </ul>
          </div>
          <div class="col-lg-4">
            <h6 class="fw-bold mb-2">Nhận bản tin ưu đãi</h6>
            <p class="text-white-50 small mb-3">Cập nhật sản phẩm mới và mã giảm giá độc quyền hàng tuần.</p>
            <form class="input-group" @submit.prevent="submitNewsletter">
              <input
                v-model="newsletterEmail"
                type="email"
                class="form-control form-control-sm"
                placeholder="Nhập email của bạn..."
                required
              />
              <button class="btn btn-sm df-btn-accent" type="submit" :disabled="newsletterLoading">
                {{ newsletterLoading ? "Đang gửi..." : "Đăng ký" }}
              </button>
            </form>
          </div>
        </div>
        <div class="pt-3 d-flex justify-content-between align-items-center flex-wrap gap-2 small text-white-50">
          <span>© 2026 DeskFlow E-Commerce Platform.</span>
          <router-link to="/admin/login" class="text-white-50 text-decoration-none">Cổng Quản Trị Admin</router-link>
        </div>
      </div>
    </footer>
  </div>
</template>
