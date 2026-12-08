<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { catalogService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { calcDiscountPercent, formatCurrency } from "@/utils/format.js";
import { useCart } from "@/composables/useCart.js";
import { useWishlist } from "@/composables/useWishlist.js";
import { useToast } from "@/composables/useToast.js";
import { useReviewStore } from "@/stores/reviewStore.js";
import LoadingState from "@/components/common/LoadingState.vue";
import ProductCard from "@/components/common/ProductCard.vue";
import ProductReviewsSection from "@/components/reviews/ProductReviewsSection.vue";

const route = useRoute();
const router = useRouter();
const { addToCart } = useCart();
const { isInWishlist, toggleWishlist } = useWishlist();
const toast = useToast();
const reviewStore = useReviewStore();

const isLoading = ref(true);
const errorMsg = ref("");
const product = ref(null);
const activeImage = ref("");
const zoomOpen = ref(false);
const selectedVariant = ref(null);
const quantity = ref(1);

const galleryImages = computed(() => {
  if (!product.value) return [];
  const imgs = Array.isArray(product.value.images) && product.value.images.length > 0
    ? product.value.images
    : [product.value.hinh_anh].filter(Boolean);
  return imgs;
});

const maxStock = computed(() => {
  if (selectedVariant.value) return Number(selectedVariant.value.stock ?? product.value?.ton_kho ?? 0);
  return Number(product.value?.ton_kho || 0);
});

const currentPrice = computed(() => {
  if (selectedVariant.value) return Number(selectedVariant.value.price);
  const sale = Number(product.value?.salePrice || 0);
  const base = Number(product.value?.gia || 0);
  return sale > 0 && sale < base ? sale : base;
});

const discount = computed(() => {
  if (selectedVariant.value) return 0;
  return calcDiscountPercent(product.value?.gia, product.value?.salePrice);
});

const loadProduct = async (id) => {
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const { data } = await catalogService.getProduct(id);
    product.value = data.data;
    activeImage.value = galleryImages.value[0] || "";
    selectedVariant.value = Array.isArray(product.value.variants) && product.value.variants.length > 0
      ? product.value.variants[0]
      : null;
    quantity.value = 1;
  } catch (err) {
    errorMsg.value = extractErrorMessage(err, "Không tìm thấy sản phẩm.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => loadProduct(route.params.id));
watch(() => route.params.id, (newId) => {
  if (newId) loadProduct(newId);
});

const changeQty = (delta) => {
  const next = quantity.value + delta;
  if (next < 1) return;
  if (next > maxStock.value) {
    toast.warning(`Chỉ còn ${maxStock.value} sản phẩm trong kho.`);
    return;
  }
  quantity.value = next;
};

const handleBuyNow = async () => {
  const ok = await addToCart(product.value, quantity.value, selectedVariant.value);
  if (ok) router.push("/checkout");
};
</script>

<template>
  <div class="container py-4">
    <LoadingState v-if="isLoading" text="Đang tải thông tin sản phẩm..." />

    <div v-else-if="errorMsg" class="alert alert-danger d-flex justify-content-between align-items-center">
      <span>{{ errorMsg }}</span>
      <router-link to="/collection" class="btn btn-sm btn-outline-danger">Về danh sách sản phẩm</router-link>
    </div>

    <template v-else-if="product">
      <nav aria-label="breadcrumb" class="mb-4">
        <ol class="breadcrumb small">
          <li class="breadcrumb-item"><router-link to="/">Trang chủ</router-link></li>
          <li class="breadcrumb-item">
            <router-link :to="`/collection/${product.categorySlug}`">{{ product.categoryName }}</router-link>
          </li>
          <li class="breadcrumb-item active">{{ product.ten }}</li>
        </ol>
      </nav>

      <div class="row g-5">
        <!-- Gallery -->
        <div class="col-lg-6">
          <div class="df-card overflow-hidden position-relative mb-3 bg-light">
            <img
              :src="activeImage"
              :alt="product.ten"
              class="w-100 object-fit-cover cursor-pointer"
              style="height: 440px"
              @click="zoomOpen = true"
            />
            <button
              type="button"
              class="btn btn-sm btn-light position-absolute bottom-0 end-0 m-3 shadow-sm"
              @click="zoomOpen = true"
            >
              🔍 Phóng to
            </button>
          </div>
          <div v-if="galleryImages.length > 1" class="d-flex gap-2 flex-wrap">
            <button
              v-for="(img, idx) in galleryImages"
              :key="idx"
              type="button"
              class="p-0 border rounded-3 overflow-hidden"
              :class="activeImage === img ? 'border-dark border-2' : 'opacity-75'"
              style="width: 78px; height: 78px"
              @click="activeImage = img"
            >
              <img :src="img" :alt="`${product.ten} ${idx + 1}`" class="w-100 h-100 object-fit-cover" />
            </button>
          </div>
        </div>

        <!-- Product Info -->
        <div class="col-lg-6">
          <div class="d-flex align-items-center gap-2 mb-2">
            <span class="badge text-bg-light border text-dark">{{ product.categoryName }}</span>
            <span class="text-muted small">SKU: {{ product.sku || product.id }}</span>
          </div>

          <h1 class="h2 fw-bold mb-2">{{ product.ten }}</h1>
          <div class="d-flex align-items-center gap-3 mb-3">
            <span class="text-warning fw-semibold">
              ★ {{ reviewStore.totalReviews > 0 ? reviewStore.averageRating.toFixed(1) : "0.0" }}
            </span>
            <span class="text-muted small">({{ reviewStore.totalReviews }} đánh giá)</span>
            <span class="small fw-semibold" :class="maxStock > 0 ? 'text-success' : 'text-danger'">
              {{ maxStock > 0 ? `Còn ${maxStock} sản phẩm` : "Hết hàng" }}
            </span>
          </div>

          <div class="d-flex align-items-baseline gap-3 mb-3 p-3 bg-light rounded-3">
            <span class="fs-3 fw-bold" style="color: var(--df-accent)">{{ formatCurrency(currentPrice) }}</span>
            <span v-if="discount > 0" class="df-price-old fs-5">{{ formatCurrency(product.gia) }}</span>
            <span v-if="discount > 0" class="df-badge-sale">-{{ discount }}%</span>
          </div>

          <p class="text-secondary mb-4">{{ product.mo_ta }}</p>

          <!-- Variants -->
          <div v-if="product.variants && product.variants.length > 0" class="mb-4">
            <label class="form-label fw-semibold small">Phiên bản:</label>
            <div class="d-flex flex-wrap gap-2">
              <button
                v-for="v in product.variants"
                :key="v.id"
                type="button"
                class="btn btn-sm"
                :class="selectedVariant?.id === v.id ? 'btn-dark' : 'btn-outline-secondary'"
                @click="selectedVariant = v; quantity = 1"
              >
                {{ v.name }} ({{ formatCurrency(v.price) }})
              </button>
            </div>
          </div>

          <!-- Quantity & Actions -->
          <div class="d-flex align-items-center gap-3 mb-4 flex-wrap">
            <div class="input-group" style="width: 140px">
              <button class="btn btn-outline-secondary" type="button" @click="changeQty(-1)">-</button>
              <input v-model.number="quantity" type="number" min="1" :max="maxStock" class="form-control text-center" />
              <button class="btn btn-outline-secondary" type="button" @click="changeQty(1)">+</button>
            </div>

            <button
              type="button"
              class="btn df-btn-accent px-4"
              :disabled="maxStock <= 0"
              @click="addToCart(product, quantity, selectedVariant)"
            >
              Thêm vào giỏ hàng
            </button>
            <button
              type="button"
              class="btn btn-dark px-4"
              :disabled="maxStock <= 0"
              @click="handleBuyNow"
            >
              Mua ngay
            </button>
            <button
              type="button"
              class="btn"
              :class="isInWishlist(product.id) ? 'btn-danger' : 'btn-outline-danger'"
              @click="toggleWishlist(product)"
            >
              {{ isInWishlist(product.id) ? "♥ Đã thích" : "♡ Yêu thích" }}
            </button>
          </div>

          <!-- Specs -->
          <div v-if="product.specs && Object.keys(product.specs).length > 0" class="df-card p-3">
            <h6 class="fw-bold mb-3">Thông số sản phẩm</h6>
            <table class="table table-sm mb-0">
              <tbody>
                <tr v-for="(val, key) in product.specs" :key="key">
                  <th class="text-muted fw-normal" style="width: 40%">{{ key }}</th>
                  <td class="fw-medium">{{ val }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Reviews -->
      <ProductReviewsSection :product-id="product.id" />

      <!-- Related Products -->
      <section v-if="product.related && product.related.length > 0" class="mt-5 pt-4 border-top">
        <h4 class="fw-bold mb-4">Sản phẩm liên quan</h4>
        <div class="row g-4">
          <div v-for="rel in product.related" :key="rel.id" class="col-12 col-sm-6 col-lg-3">
            <ProductCard :product="rel" />
          </div>
        </div>
      </section>

      <!-- Zoom Modal -->
      <div
        v-if="zoomOpen"
        class="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
        style="background: rgba(0, 0, 0, 0.8); z-index: 1080"
        @click.self="zoomOpen = false"
      >
        <div class="position-relative" style="max-width: 820px; width: 100%">
          <button type="button" class="btn btn-light btn-sm position-absolute top-0 end-0 m-2" @click="zoomOpen = false">
            ✕ Đóng
          </button>
          <img :src="activeImage" :alt="product.ten" class="img-fluid rounded-3 w-100" />
        </div>
      </div>
    </template>
  </div>
</template>
