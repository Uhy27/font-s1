<script setup>
import { onMounted } from "vue";
import { useWishlist } from "@/composables/useWishlist.js";
import { useCart } from "@/composables/useCart.js";
import { useAuth } from "@/composables/useAuth.js";
import { formatCurrency, getEffectivePrice, getProductImage } from "@/utils/format.js";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";

const { isAuthenticated } = useAuth();
const { wishlistItems, isLoading, fetchWishlist, toggleWishlist } = useWishlist();
const { addToCart } = useCart();

onMounted(fetchWishlist);
</script>

<template>
  <div class="container py-4">
    <h2 class="fw-bold mb-4">Sản phẩm yêu thích</h2>

    <EmptyState
      v-if="!isAuthenticated"
      icon="🔐"
      title="Đăng nhập để xem danh sách yêu thích"
      description="Sản phẩm yêu thích được đồng bộ trực tiếp theo tài khoản của bạn."
      action-label="Đăng nhập ngay"
      action-to="/login"
    />
    <LoadingState v-else-if="isLoading" text="Đang tải danh sách yêu thích..." />
    <EmptyState
      v-else-if="wishlistItems.length === 0"
      icon="♡"
      title="Chưa có sản phẩm yêu thích"
      description="Nhấn biểu tượng trái tim trên bất kỳ sản phẩm nào để lưu lại."
      action-label="Khám phá sản phẩm"
      action-to="/collection"
    />

    <div v-else class="row g-4">
      <div v-for="p in wishlistItems" :key="p.id" class="col-12 col-sm-6 col-lg-3">
        <div class="df-card h-100 d-flex flex-column overflow-hidden">
          <router-link :to="`/product/${p.id}`">
            <img :src="getProductImage(p)" :alt="p.ten" class="w-100 object-fit-cover" style="height: 210px" />
          </router-link>
          <div class="p-3 d-flex flex-column flex-grow-1">
            <router-link :to="`/product/${p.id}`" class="fw-bold text-dark text-decoration-none mb-2">
              {{ p.ten }}
            </router-link>
            <div class="df-price-current mb-2">{{ formatCurrency(getEffectivePrice(p)) }}</div>
            <div class="mt-auto d-flex gap-2">
              <button
                type="button"
                class="btn btn-sm df-btn-accent flex-grow-1"
                :disabled="Number(p.ton_kho || 0) <= 0"
                @click="addToCart(p, 1)"
              >
                {{ Number(p.ton_kho || 0) > 0 ? "+ Giỏ hàng" : "Hết hàng" }}
              </button>
              <button type="button" class="btn btn-sm btn-outline-danger" @click="toggleWishlist(p)">Xóa</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
