<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { formatCurrency } from "@/utils/format.js";
import { useCart } from "@/composables/useCart.js";
import { voucherService } from "@/services/apiServices.js";
import EmptyState from "@/components/common/EmptyState.vue";

const router = useRouter();
const {
  items,
  selectedItems,
  selectedSubtotal,
  allSelected,
  appliedVoucher,
  discountAmount,
  fetchCart,
  updateQuantity,
  toggleSelect,
  toggleSelectAll,
  removeItem,
  clearAllCart,
  applyVoucher,
  clearVoucher,
} = useCart();

const handleClearAll = () => {
  if (!confirm("Bạn có chắc chắn muốn xóa toàn bộ giỏ hàng?")) return;
  clearAllCart();
};

const voucherInput = ref("");
const publicVouchers = ref([]);

onMounted(async () => {
  await fetchCart();
  try {
    const { data } = await voucherService.getPublicVouchers();
    publicVouchers.value = data.data || [];
  } catch {
    publicVouchers.value = [];
  }
});

const handleApplyVoucher = async () => {
  if (!voucherInput.value.trim()) return;
  await applyVoucher(voucherInput.value.trim());
};

const pickVoucher = async (code) => {
  voucherInput.value = code;
  await applyVoucher(code);
};

const goCheckout = () => {
  if (selectedItems.value.length === 0) return;
  router.push("/checkout");
};
</script>

<template>
  <div class="container py-4">
    <h2 class="fw-bold mb-4">Giỏ hàng của bạn</h2>

    <EmptyState
      v-if="items.length === 0"
      icon="🛒"
      title="Giỏ hàng đang trống"
      description="Hãy khám phá các sản phẩm công thái học và phụ kiện tuyệt vời tại DeskFlow."
      action-label="Tiếp tục mua sắm"
      action-to="/collection"
    />

    <div v-else class="row g-4">
      <div class="col-lg-8">
        <div class="df-card p-3">
          <div class="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom">
            <div class="form-check">
              <input
                id="selectAllCart"
                type="checkbox"
                class="form-check-input"
                :checked="allSelected"
                @change="toggleSelectAll($event.target.checked)"
              />
              <label for="selectAllCart" class="form-check-label fw-semibold">
                Chọn tất cả ({{ items.length }} sản phẩm)
              </label>
            </div>
            <div class="d-flex align-items-center gap-3">
              <span class="small text-muted">Đã chọn: {{ selectedItems.length }}</span>
              <button type="button" class="btn btn-sm btn-outline-danger" @click="handleClearAll">
                Xóa tất cả
              </button>
            </div>
          </div>

          <div
            v-for="item in items"
            :key="item.itemId"
            class="d-flex gap-3 py-3 border-bottom align-items-center flex-wrap flex-sm-nowrap"
          >
            <input
              type="checkbox"
              class="form-check-input"
              :checked="item.selected"
              :disabled="item.ton_kho <= 0"
              @change="toggleSelect(item, $event.target.checked)"
            />

            <img
              :src="item.hinh_anh"
              :alt="item.ten"
              class="rounded-3 object-fit-cover bg-light"
              style="width: 84px; height: 84px"
            />

            <div class="flex-grow-1">
              <router-link :to="`/product/${item.productId}`" class="fw-bold text-dark text-decoration-none">
                {{ item.ten }}
              </router-link>
              <div v-if="item.variantName" class="small text-muted">Phân loại: {{ item.variantName }}</div>
              <div class="df-price-current mt-1">{{ formatCurrency(item.unitPrice) }}</div>
              <small class="text-muted">Tồn kho: {{ item.ton_kho }}</small>
            </div>

            <div class="input-group input-group-sm" style="width: 115px">
              <button class="btn btn-outline-secondary" type="button" @click="updateQuantity(item, item.quantity - 1)">-</button>
              <input
                type="number"
                class="form-control text-center"
                :value="item.quantity"
                min="1"
                :max="item.ton_kho"
                @change="updateQuantity(item, Number($event.target.value))"
              />
              <button class="btn btn-outline-secondary" type="button" @click="updateQuantity(item, item.quantity + 1)">+</button>
            </div>

            <div class="text-end" style="min-width: 110px">
              <div class="fw-bold">{{ formatCurrency(item.unitPrice * item.quantity) }}</div>
              <button type="button" class="btn btn-link btn-sm text-danger p-0 text-decoration-none" @click="removeItem(item.itemId)">
                Xóa
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="col-lg-4">
        <div class="df-card p-4 sticky-top" style="top: 84px">
          <h5 class="fw-bold mb-3">Tóm tắt đơn hàng</h5>

          <!-- Voucher -->
          <div class="mb-3">
            <label class="form-label small fw-semibold">Mã giảm giá</label>
            <div class="input-group input-group-sm">
              <input v-model="voucherInput" type="text" class="form-control" placeholder="Nhập mã voucher..." />
              <button class="btn btn-dark" type="button" @click="handleApplyVoucher">Áp dụng</button>
            </div>
            <div v-if="appliedVoucher" class="d-flex justify-content-between align-items-center mt-2 p-2 bg-success-subtle rounded-2 small">
              <span class="text-success fw-semibold">Mã: {{ appliedVoucher.code }} (-{{ formatCurrency(discountAmount) }})</span>
              <button type="button" class="btn btn-link btn-sm text-danger p-0" @click="clearVoucher">Hủy</button>
            </div>
            <div v-if="publicVouchers.length > 0" class="mt-2 d-flex flex-wrap gap-1">
              <button
                v-for="v in publicVouchers"
                :key="v.id"
                type="button"
                class="btn btn-outline-secondary btn-sm py-0 px-2"
                style="font-size: 0.72rem"
                @click="pickVoucher(v.code)"
              >
                {{ v.code }}
              </button>
            </div>
          </div>

          <hr />

          <div class="d-flex justify-content-between mb-2 small">
            <span class="text-muted">Tạm tính ({{ selectedItems.length }} SP)</span>
            <span class="fw-semibold">{{ formatCurrency(selectedSubtotal) }}</span>
          </div>
          <div class="d-flex justify-content-between mb-2 small">
            <span class="text-muted">Giảm giá voucher</span>
            <span class="text-success fw-semibold">-{{ formatCurrency(discountAmount) }}</span>
          </div>
          <div class="d-flex justify-content-between mb-3 pt-2 border-top">
            <span class="fw-bold">Ước tính thanh toán</span>
            <span class="fw-bold fs-5" style="color: var(--df-accent)">
              {{ formatCurrency(Math.max(0, selectedSubtotal - discountAmount)) }}
            </span>
          </div>

          <button
            type="button"
            class="btn df-btn-accent w-100 py-2 fw-semibold"
            :disabled="selectedItems.length === 0"
            @click="goCheckout"
          >
            Tiến hành đặt hàng →
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
