<script setup>
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { adminService, orderService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, formatDate } from "@/utils/format.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const ALLOWED_TRANSITIONS = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Shipping", "Cancelled"],
  Shipping: ["Delivered", "Cancelled"],
  Delivered: [],
  Cancelled: [],
};

const route = useRoute();
const toast = useToast();

const isLoading = ref(true);
const order = ref(null);
const nextStatus = ref("");
const note = ref("");
const updating = ref(false);

const availableStatuses = computed(() => {
  if (!order.value) return [];
  return ALLOWED_TRANSITIONS[order.value.status] || [];
});

const loadOrder = async () => {
  isLoading.value = true;
  try {
    const { data } = await orderService.getOrder(route.params.id);
    order.value = data.data;
    const allowed = ALLOWED_TRANSITIONS[order.value.status] || [];
    nextStatus.value = allowed[0] || "";
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadOrder);

const updateStatus = async () => {
  if (!nextStatus.value) return;
  if (!confirm(`Xác nhận chuyển trạng thái đơn ${order.value.orderCode} từ "${order.value.status}" sang "${nextStatus.value}"?`)) {
    return;
  }
  updating.value = true;
  try {
    const { data } = await adminService.updateOrderStatus(order.value.id, nextStatus.value, note.value);
    const txns = order.value.paymentTransactions || [];
    order.value = { ...data.data, paymentTransactions: txns };
    note.value = "";
    const allowed = ALLOWED_TRANSITIONS[order.value.status] || [];
    nextStatus.value = allowed[0] || "";
    toast.success(`Đã cập nhật trạng thái sang ${order.value.status}`);
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    updating.value = false;
  }
};
</script>

<template>
  <div>
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h3 class="fw-bold mb-0">Chi tiết đơn hàng {{ order?.orderCode }}</h3>
      <router-link to="/admin/orders" class="btn btn-sm btn-outline-secondary">← Quay lại</router-link>
    </div>

    <LoadingState v-if="isLoading" text="Đang tải đơn hàng..." />
    <div v-else-if="order" class="row g-4">
      <div class="col-lg-8">
        <div class="df-card p-4 mb-4">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h6 class="fw-bold mb-0">Danh sách sản phẩm</h6>
            <span class="badge text-bg-dark">{{ order.status }}</span>
          </div>
          <table class="table table-sm align-middle">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th class="text-center">SL</th>
                <th class="text-end">Đơn giá</th>
                <th class="text-end">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="i in order.items" :key="`${i.productId}-${i.variantId}`">
                <td>{{ i.ten }} <small v-if="i.variantName" class="text-muted">({{ i.variantName }})</small></td>
                <td class="text-center">{{ i.quantity }}</td>
                <td class="text-end">{{ formatCurrency(i.unitPrice) }}</td>
                <td class="text-end fw-semibold">{{ formatCurrency(i.lineTotal) }}</td>
              </tr>
            </tbody>
          </table>
          <div class="text-end small">
            <div>Tạm tính: {{ formatCurrency(order.subtotal) }}</div>
            <div>Phí vận chuyển: {{ formatCurrency(order.shippingFee) }}</div>
            <div v-if="order.discountAmount > 0" class="text-success">
              Giảm giá ({{ order.voucherCode || "Voucher" }}): -{{ formatCurrency(order.discountAmount) }}
            </div>
            <div class="fs-5 fw-bold mt-1" style="color: var(--df-accent)">Tổng: {{ formatCurrency(order.totalAmount) }}</div>
          </div>
        </div>

        <div class="df-card p-4 mb-4">
          <h6 class="fw-bold mb-3">Lịch sử cập nhật trạng thái</h6>
          <ul class="list-unstyled small mb-0">
            <li v-for="(h, idx) in order.statusHistory" :key="idx" class="py-2 border-bottom">
              <span class="badge text-bg-dark me-2">{{ h.status }}</span>
              <strong>{{ h.note }}</strong>
              <span class="text-muted ms-2">({{ formatDate(h.at, true) }})</span>
            </li>
          </ul>
        </div>

        <div class="df-card p-4">
          <h6 class="fw-bold mb-3">Lịch sử giao dịch thanh toán</h6>
          <div v-if="!order.paymentTransactions || order.paymentTransactions.length === 0" class="small text-muted">
            Chưa ghi nhận giao dịch thanh toán tự động nào.
          </div>
          <ul v-else class="list-unstyled small mb-0">
            <li v-for="t in order.paymentTransactions" :key="t.id" class="py-2 border-bottom">
              <strong>{{ t.gateway }}</strong> • Mã GD: <code>{{ t.referenceCode || t.id }}</code> •
              <span class="text-success fw-semibold">{{ formatCurrency(t.amount) }}</span>
              <div class="text-muted">{{ t.content }} ({{ formatDate(t.createdAt, true) }})</div>
            </li>
          </ul>
        </div>
      </div>

      <div class="col-lg-4">
        <div class="df-card p-4 mb-4">
          <h6 class="fw-bold mb-3">Cập nhật trạng thái</h6>
          <div v-if="availableStatuses.length === 0" class="small text-muted">
            Đơn hàng đang ở trạng thái cuối (<strong>{{ order.status }}</strong>), không thể chuyển tiếp.
          </div>
          <template v-else>
            <div class="mb-2">
              <label class="form-label small text-muted">Trạng thái tiếp theo hợp lệ</label>
              <select v-model="nextStatus" class="form-select form-select-sm">
                <option v-for="st in availableStatuses" :key="st" :value="st">{{ st }}</option>
              </select>
            </div>
            <div class="mb-3">
              <input v-model="note" type="text" class="form-control form-control-sm" placeholder="Ghi chú cập nhật..." />
            </div>
            <button type="button" class="btn df-btn-accent btn-sm w-100" :disabled="updating" @click="updateStatus">
              {{ updating ? "Đang cập nhật..." : "Lưu trạng thái" }}
            </button>
          </template>
        </div>

        <div class="df-card p-4 small">
          <h6 class="fw-bold mb-3">Thông tin khách hàng</h6>
          <div><strong>Tên:</strong> {{ order.customerName }}</div>
          <div><strong>Email:</strong> {{ order.customerEmail }}</div>
          <div><strong>SĐT:</strong> {{ order.customerPhone }}</div>
          <div><strong>Địa chỉ:</strong> {{ order.address }}, {{ order.ward ? order.ward + ", " : "" }}{{ order.city }}</div>
          <div class="mt-2">
            <strong>Thanh toán:</strong>
            {{ order.paymentMethod === "bank_transfer" ? "SePay VietQR" : "COD" }} —
            <span :class="order.paymentStatus === 'paid' ? 'text-success fw-bold' : 'text-muted'">
              {{ order.paymentStatus === "paid" ? "Đã thanh toán" : "Chưa thanh toán" }}
            </span>
          </div>
          <div v-if="order.refundStatus === 'pending_refund'" class="mt-2 alert alert-warning py-1 px-2 mb-0">
            Đơn đã thanh toán bị hủy — <strong>Cần xử lý hoàn tiền</strong>.
          </div>
          <div v-if="order.note" class="mt-2"><strong>Ghi chú:</strong> {{ order.note }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
