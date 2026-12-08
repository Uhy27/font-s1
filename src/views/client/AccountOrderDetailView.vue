<script setup>
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { orderService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, formatDate } from "@/utils/format.js";
import { useCart } from "@/composables/useCart.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const route = useRoute();
const router = useRouter();
const { fetchCart } = useCart();
const toast = useToast();

const isLoading = ref(true);
const errorMsg = ref("");
const order = ref(null);
const cancelling = ref(false);
const showCancelBox = ref(false);
const cancelReason = ref("");
const reordering = ref(false);

const loadOrder = async () => {
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const { data } = await orderService.getOrder(route.params.id);
    order.value = data.data;
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadOrder);

const confirmCancelOrder = async () => {
  if (!confirm("Bạn chắc chắn muốn hủy đơn hàng này? Tồn kho sẽ được hoàn lại tự động.")) return;
  cancelling.value = true;
  try {
    const { data } = await orderService.cancelOrder(order.value.id, cancelReason.value.trim() || "Khách hàng yêu cầu hủy đơn");
    order.value = { ...data.data, paymentTransactions: order.value.paymentTransactions || [] };
    showCancelBox.value = false;
    cancelReason.value = "";
    toast.success("Đã hủy đơn hàng và hoàn tồn kho.");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    cancelling.value = false;
  }
};

const handleReorder = async () => {
  reordering.value = true;
  try {
    const { data } = await orderService.reorder(order.value.id);
    const { addedItems = [], skippedItems = [] } = data.data || {};
    await fetchCart();

    if (addedItems.length === 0) {
      const reasons = skippedItems.map((s) => `${s.ten}: ${s.reason}`).join("; ");
      toast.warning(reasons || "Không có sản phẩm nào còn hàng để mua lại.");
      return;
    }
    if (skippedItems.length > 0) {
      toast.warning(`Đã thêm ${addedItems.length} SP vào giỏ. Bỏ qua ${skippedItems.length} SP hết hàng/ngừng bán.`);
    } else {
      toast.success(`Đã thêm ${addedItems.length} sản phẩm vào giỏ hàng theo giá hiện tại.`);
    }
    router.push("/cart");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    reordering.value = false;
  }
};
</script>

<template>
  <div class="container py-4">
    <router-link to="/account/orders" class="btn btn-sm btn-outline-secondary mb-3">← Quay lại danh sách đơn</router-link>

    <LoadingState v-if="isLoading" text="Đang tải chi tiết đơn hàng..." />
    <div v-else-if="errorMsg" class="alert alert-danger">{{ errorMsg }}</div>
    <div v-else-if="order" class="row g-4">
      <div class="col-lg-8">
        <div class="df-card p-4 mb-4">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h4 class="fw-bold mb-0">Đơn hàng {{ order.orderCode }}</h4>
              <small class="text-muted">Đặt lúc: {{ formatDate(order.createdAt, true) }}</small>
            </div>
            <div class="d-flex gap-2 align-items-center flex-wrap">
              <span class="badge text-bg-dark fs-6">{{ order.status }}</span>
              <button type="button" class="btn btn-sm df-btn-accent" :disabled="reordering" @click="handleReorder">
                {{ reordering ? "Đang thêm vào giỏ..." : "Mua lại" }}
              </button>
              <button
                v-if="['Pending', 'Confirmed'].includes(order.status)"
                type="button"
                class="btn btn-sm btn-outline-danger"
                @click="showCancelBox = !showCancelBox"
              >
                Hủy đơn hàng
              </button>
            </div>
          </div>

          <!-- Cancel reason box -->
          <div v-if="showCancelBox" class="p-3 mb-3 rounded-3 bg-danger-subtle border border-danger-subtle">
            <label class="form-label small fw-semibold">Lý do hủy đơn hàng</label>
            <div class="input-group input-group-sm">
              <input v-model="cancelReason" type="text" class="form-control" placeholder="Nhập lý do hủy (VD: Đổi địa chỉ nhận hàng)..." />
              <button type="button" class="btn btn-danger" :disabled="cancelling" @click="confirmCancelOrder">
                {{ cancelling ? "Đang hủy..." : "Xác nhận hủy" }}
              </button>
              <button type="button" class="btn btn-outline-secondary" @click="showCancelBox = false">Đóng</button>
            </div>
          </div>

          <div v-if="order.refundStatus === 'pending_refund'" class="alert alert-warning small py-2">
            Đơn hàng đã thanh toán và đang ở trạng thái <strong>Chờ xử lý hoàn tiền</strong>. Bộ phận CSKH sẽ liên hệ hoàn tiền cho bạn.
          </div>

          <h6 class="fw-bold mt-3 mb-2">Sản phẩm</h6>
          <div v-for="item in order.items" :key="`${item.productId}-${item.variantId}`" class="d-flex justify-content-between py-2 border-bottom small">
            <div>
              <strong>{{ item.ten }}</strong>
              <span v-if="item.variantName" class="text-muted"> ({{ item.variantName }})</span>
              <div class="text-muted">SL: {{ item.quantity }} × {{ formatCurrency(item.unitPrice) }}</div>
            </div>
            <strong class="align-self-center">{{ formatCurrency(item.lineTotal) }}</strong>
          </div>
        </div>

        <div class="df-card p-4">
          <h6 class="fw-bold mb-3">Lịch sử trạng thái</h6>
          <ul class="list-unstyled mb-0">
            <li v-for="(h, idx) in order.statusHistory" :key="idx" class="mb-2 pb-2 border-bottom small">
              <span class="badge text-bg-secondary me-2">{{ h.status }}</span>
              <strong>{{ h.note }}</strong>
              <div class="text-muted">{{ formatDate(h.at, true) }}</div>
            </li>
          </ul>
        </div>
      </div>

      <div class="col-lg-4">
        <div class="df-card p-4">
          <h6 class="fw-bold mb-3">Thông tin nhận hàng &amp; thanh toán</h6>
          <div class="small mb-3">
            <div><strong>Người nhận:</strong> {{ order.customerName }}</div>
            <div><strong>SĐT:</strong> {{ order.customerPhone }}</div>
            <div><strong>Địa chỉ:</strong> {{ order.address }}, {{ order.city }}</div>
            <div><strong>Vận chuyển:</strong> {{ order.shippingMethod === "express" ? "Giao nhanh" : "Tiêu chuẩn" }}</div>
            <div>
              <strong>Thanh toán:</strong>
              {{ order.paymentMethod === "bank_transfer" ? "SePay VietQR" : "COD" }} ({{ order.paymentStatus }})
            </div>
            <div v-if="order.voucherCode"><strong>Voucher:</strong> {{ order.voucherCode }}</div>
          </div>
          <hr />
          <div class="d-flex justify-content-between small mb-1">
            <span>Tạm tính</span>
            <span>{{ formatCurrency(order.subtotal) }}</span>
          </div>
          <div class="d-flex justify-content-between small mb-1">
            <span>Phí vận chuyển</span>
            <span>{{ formatCurrency(order.shippingFee) }}</span>
          </div>
          <div v-if="order.discountAmount > 0" class="d-flex justify-content-between small mb-1 text-success">
            <span>Giảm giá</span>
            <span>-{{ formatCurrency(order.discountAmount) }}</span>
          </div>
          <div class="d-flex justify-content-between fw-bold pt-2 border-top">
            <span>Tổng cộng</span>
            <span style="color: var(--df-accent)">{{ formatCurrency(order.totalAmount) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
