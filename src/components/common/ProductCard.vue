<script setup>
import { computed } from "vue";
import { calcDiscountPercent, formatCurrency, getEffectivePrice, getProductImage } from "@/utils/format.js";
import { useCart } from "@/composables/useCart.js";
import { useWishlist } from "@/composables/useWishlist.js";

const props = defineProps({
  product: { type: Object, required: true },
  mode: { type: String, default: "grid" },
});

const { addToCart } = useCart();
const { isInWishlist, toggleWishlist } = useWishlist();

const discount = computed(() => calcDiscountPercent(props.product.gia, props.product.salePrice));
const finalPrice = computed(() => getEffectivePrice(props.product));
const inStock = computed(() => Number(props.product.ton_kho || 0) > 0);
const imageSrc = computed(() => getProductImage(props.product));
const liked = computed(() => isInWishlist(props.product.id));
</script>

<template>
  <div class="df-card df-card-hover h-100 overflow-hidden" :class="mode === 'list' ? 'd-md-flex' : 'd-flex flex-column'">
    <div class="position-relative bg-light" :style="mode === 'list' ? 'min-width: 240px; max-width: 260px;' : ''">
      <router-link :to="`/product/${product.id}`" class="d-block">
        <img
          :src="imageSrc"
          :alt="product.ten"
          class="w-100 object-fit-cover"
          :style="mode === 'list' ? 'height: 220px;' : 'height: 230px;'"
          loading="lazy"
        />
      </router-link>

      <div class="position-absolute top-0 start-0 p-2 d-flex flex-column gap-1">
        <span v-if="discount > 0" class="df-badge-sale">-{{ discount }}%</span>
        <span v-if="!inStock" class="badge text-bg-secondary">Hết hàng</span>
      </div>

      <button
        type="button"
        class="btn btn-sm position-absolute top-0 end-0 m-2 rounded-circle shadow-sm"
        :class="liked ? 'btn-danger' : 'btn-light'"
        :title="liked ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'"
        @click="toggleWishlist(product)"
      >
        {{ liked ? "♥" : "♡" }}
      </button>
    </div>

    <div class="p-3 d-flex flex-column flex-grow-1">
      <div class="d-flex justify-content-between align-items-center mb-1">
        <small class="text-muted text-uppercase fw-semibold" style="font-size: 0.72rem">
          {{ product.categoryName || "Sản phẩm" }}
        </small>
        <small v-if="product.rating" class="text-warning fw-semibold">★ {{ product.rating }}</small>
      </div>

      <router-link :to="`/product/${product.id}`" class="text-decoration-none text-dark">
        <h6 class="fw-bold mb-2 df-line-clamp-2">{{ product.ten }}</h6>
      </router-link>

      <p v-if="mode === 'list'" class="text-muted small mb-3 df-line-clamp-2">{{ product.mo_ta }}</p>

      <div class="mt-auto">
        <div class="d-flex align-items-baseline gap-2 mb-2">
          <span class="df-price-current fs-6">{{ formatCurrency(finalPrice) }}</span>
          <span v-if="discount > 0" class="df-price-old">{{ formatCurrency(product.gia) }}</span>
        </div>

        <div class="d-flex align-items-center justify-content-between gap-2">
          <small :class="inStock ? 'text-success' : 'text-danger'" class="fw-medium">
            {{ inStock ? `Còn ${product.ton_kho}` : "Hết hàng" }}
          </small>
          <button
            type="button"
            class="btn btn-sm df-btn-accent px-3"
            :disabled="!inStock"
            @click="addToCart(product, 1)"
          >
            {{ inStock ? "+ Giỏ hàng" : "Hết hàng" }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
