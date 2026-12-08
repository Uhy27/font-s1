<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { authService, orderService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency } from "@/utils/format.js";
import { useAuth } from "@/composables/useAuth.js";
import { useCart } from "@/composables/useCart.js";
import { useToast } from "@/composables/useToast.js";
import EmptyState from "@/components/common/EmptyState.vue";

const router = useRouter();
const { user, isAuthenticated } = useAuth();
const { selectedItems, selectedSubtotal, appliedVoucher, discountAmount, clearOrderedItems } = useCart();
const toast = useToast();

const step = ref(1); // Bước hiện tại của quy trình checkout (1 -> 2 -> 3)
const isSubmitting = ref(false);
const addresses = ref([]);
// Khóa chống tạo trùng đơn nếu người dùng bấm nút Đặt hàng nhiều lần hoặc mạng chập chờn
const idempotencyKey = ref(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

const form = reactive({
  customerName: user.value?.name || "",
  customerEmail: user.value?.email || "",
  customerPhone: user.value?.phone || "",
  address: "",
  city: "TP. Hồ Chí Minh",
  ward: "",
  note: "",
  shippingMethod: "standard",
  paymentMethod: "cod", // Mặc định "cod", người dùng có thể đổi sang "bank_transfer" (SePay VietQR) ở Bước 2
});

// Phí ship tạm tính hiển thị trên UI (Server sẽ tự tính lại để bảo mật)
const shippingFee = computed(() => {
  if (form.shippingMethod === "express") return 60000;
  return selectedSubtotal.value >= 1000000 ? 0 : 30000;
});

const finalTotal = computed(() => Math.max(0, selectedSubtotal.value - discountAmount.value + shippingFee.value));

// Tự động tải sổ địa chỉ nếu khách hàng đã đăng nhập
onMounted(async () => {
  if (isAuthenticated.value) {
    try {
      const { data } = await authService.getAddresses();
      addresses.value = data.data || [];
      const def = addresses.value.find((a) => a.isDefault) || addresses.value[0];
      if (def) applyAddress(def);
    } catch {
      addresses.value = [];
    }
  }
});

const applyAddress = (addr) => {
  form.customerName = addr.recipientName || form.customerName;
  form.customerPhone = addr.recipientPhone || form.customerPhone;
  form.address = addr.address || "";
  form.city = addr.city || "TP. Hồ Chí Minh";
  form.ward = addr.ward || "";
};

const validateStep1 = () => {
  if (form.customerName.trim().length < 2) {
    toast.warning("Vui lòng nhập họ tên người nhận.");
    return false;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customerEmail.trim())) {
    toast.warning("Email không hợp lệ.");
    return false;
  }
  if (!/^(0|\+84)[0-9]{8,11}$/.test(form.customerPhone.replace(/[\s.-]/g, ""))) {
    toast.warning("Số điện thoại Việt Nam không hợp lệ.");
    return false;
  }
  if (!form.address.trim() || !form.city.trim()) {
    toast.warning("Vui lòng nhập đầy đủ địa chỉ và Tỉnh/Thành phố.");
    return false;
  }
  return true;
};

const nextStep = () => {
  if (step.value === 1 && !validateStep1()) return;
  step.value = Math.min(3, step.value + 1);
};

// Gửi yêu cầu tạo đơn hàng lên backend -> xóa item đã đặt khỏi giỏ -> chuyển sang trang kết quả/thanh toán QR
const submitOrder = async () => {
  if (!validateStep1() || selectedItems.value.length === 0) return;
  isSubmitting.value = true;
  try {
    // Chỉ gửi ID sản phẩm, biến thể, số lượng & mã voucher; giá và tổng tiền do server tự tính
    const payload = {
      ...form,
      voucherCode: appliedVoucher.value?.code || null,
      idempotencyKey: idempotencyKey.value,
      items: selectedItems.value.map((i) => ({
        productId: i.productId,
        variantId: i.variantId || null,
        quantity: i.quantity,
      })),
    };
    const { data } = await orderService.createOrder(payload);
    const createdOrder = data.data;

    // Xóa các sản phẩm vừa đặt khỏi giỏ hàng ở frontend
    const orderedKeys = new Set(selectedItems.value.map((i) => `${i.productId}:${i.variantId || ""}`));
    await clearOrderedItems(orderedKeys);

    toast.success("Đặt hàng thành công!");
    // Chuyển hướng sang trang OrderSuccessView (kèm trackingToken để khách vãng lai xem được QR & trạng thái)
    router.push({ path: `/order-success/${createdOrder.id}`, query: { token: createdOrder.trackingToken } });
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <div class="container py-4">
    <h2 class="fw-bold mb-4">Thanh toán đơn hàng</h2>

    <EmptyState
      v-if="selectedItems.length === 0"
      icon="📦"
      title="Chưa có sản phẩm nào được chọn để thanh toán"
      description="Vui lòng chọn sản phẩm trong giỏ hàng trước khi tiến hành thanh toán."
      action-label="Quay lại giỏ hàng"
      action-to="/cart"
    />

    <div v-else class="row g-4">
      <div class="col-lg-8">
        <!-- Stepper -->
        <div class="d-flex justify-content-between mb-4 p-3 bg-light rounded-3 border">
          <button
            v-for="s in [
              { num: 1, label: '1. Thông tin nhận hàng' },
              { num: 2, label: '2. Giao hàng & Thanh toán' },
              { num: 3, label: '3. Xác nhận đơn' },
            ]"
            :key="s.num"
            type="button"
            class="btn btn-sm"
            :class="step === s.num ? 'btn-dark' : step > s.num ? 'btn-outline-success' : 'btn-outline-secondary'"
            @click="s.num < step ? (step = s.num) : null"
          >
            {{ s.label }}
          </button>
        </div>

        <!-- Step 1 -->
        <div v-if="step === 1" class="df-card p-4">
          <h5 class="fw-bold mb-3">Bước 1: Thông tin khách hàng</h5>

          <div v-if="addresses.length > 0" class="mb-3">
            <label class="form-label small fw-semibold">Chọn nhanh từ sổ địa chỉ:</label>
            <div class="d-flex flex-wrap gap-2">
              <button
                v-for="addr in addresses"
                :key="addr.id"
                type="button"
                class="btn btn-sm btn-outline-dark"
                @click="applyAddress(addr)"
              >
                {{ addr.label }} - {{ addr.recipientName }}
              </button>
            </div>
          </div>

          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label small fw-semibold">Họ tên *</label>
              <input v-model="form.customerName" type="text" class="form-control" required />
            </div>
            <div class="col-md-6">
              <label class="form-label small fw-semibold">Số điện thoại *</label>
              <input v-model="form.customerPhone" type="tel" class="form-control" placeholder="09xxxxxxxx" required />
            </div>
            <div class="col-12">
              <label class="form-label small fw-semibold">Email *</label>
              <input v-model="form.customerEmail" type="email" class="form-control" required />
            </div>
            <div class="col-md-6">
              <label class="form-label small fw-semibold">Tỉnh / Thành phố *</label>
              <select v-model="form.city" class="form-select">
                <option>TP. Hồ Chí Minh</option>
                <option>Hà Nội</option>
                <option>Đà Nẵng</option>
                <option>Cần Thơ</option>
                <option>Hải Phòng</option>
                <option>Tỉnh/Thành khác</option>
              </select>
            </div>
            <div class="col-md-6">
              <label class="form-label small fw-semibold">Phường / Xã</label>
              <input v-model="form.ward" type="text" class="form-control" placeholder="Ví dụ: Phường Bến Nghé" />
            </div>
            <div class="col-12">
              <label class="form-label small fw-semibold">Địa chỉ chi tiết *</label>
              <input v-model="form.address" type="text" class="form-control" placeholder="Số nhà, tên đường..." required />
            </div>
            <div class="col-12">
              <label class="form-label small fw-semibold">Ghi chú đơn hàng</label>
              <textarea v-model="form.note" rows="2" class="form-control" placeholder="Ghi chú cho người giao hàng..."></textarea>
            </div>
          </div>

          <div class="mt-4 d-flex justify-content-end">
            <button type="button" class="btn df-btn-accent px-4" @click="nextStep">Tiếp tục →</button>
          </div>
        </div>

        <!-- Step 2 -->
        <div v-else-if="step === 2" class="df-card p-4">
          <h5 class="fw-bold mb-3">Bước 2: Phương thức giao hàng &amp; thanh toán</h5>

          <div class="mb-4">
            <label class="form-label fw-semibold small">Phương thức giao hàng</label>
            <div class="list-group">
              <label class="list-group-item d-flex justify-content-between align-items-center cursor-pointer">
                <div>
                  <input v-model="form.shippingMethod" type="radio" value="standard" class="form-check-input me-2" />
                  <strong>Giao hàng tiêu chuẩn (2–4 ngày)</strong>
                  <div class="small text-muted ms-4">Miễn phí cho đơn từ 1.000.000₫</div>
                </div>
                <span class="fw-semibold">{{ selectedSubtotal >= 1000000 ? "Miễn phí" : formatCurrency(30000) }}</span>
              </label>
              <label class="list-group-item d-flex justify-content-between align-items-center cursor-pointer">
                <div>
                  <input v-model="form.shippingMethod" type="radio" value="express" class="form-check-input me-2" />
                  <strong>Giao hàng nhanh 2–4 giờ (Nội thành)</strong>
                </div>
                <span class="fw-semibold">{{ formatCurrency(60000) }}</span>
              </label>
            </div>
          </div>

          <div class="mb-4">
            <label class="form-label fw-semibold small">Phương thức thanh toán</label>
            <div class="list-group">
              <label class="list-group-item cursor-pointer">
                <input v-model="form.paymentMethod" type="radio" value="cod" class="form-check-input me-2" />
                <strong>Thanh toán trực tiếp (COD / Tại cửa hàng)</strong>
                <div class="small text-muted ms-4">Thanh toán tiền mặt trực tiếp khi nhận hàng hoặc khi đến nhận tại showroom.</div>
              </label>
              <label class="list-group-item cursor-pointer">
                <input v-model="form.paymentMethod" type="radio" value="bank_transfer" class="form-check-input me-2" />
                <strong>Chuyển khoản ngân hàng (SePay VietQR tự động)</strong>
                <div class="small text-muted ms-4">Quét mã QR ngân hàng, hệ thống SePay tự động đối soát và xác nhận đơn ngay sau khi chuyển khoản.</div>
              </label>
            </div>
          </div>

          <div class="d-flex justify-content-between">
            <button type="button" class="btn btn-outline-dark" @click="step = 1">← Quay lại</button>
            <button type="button" class="btn df-btn-accent px-4" @click="nextStep">Tiếp tục →</button>
          </div>
        </div>

        <!-- Step 3 -->
        <div v-else class="df-card p-4">
          <h5 class="fw-bold mb-3">Bước 3: Xác nhận thông tin đặt hàng</h5>
          <div class="bg-light p-3 rounded-3 mb-3 small">
            <div><strong>Người nhận:</strong> {{ form.customerName }} ({{ form.customerPhone }})</div>
            <div><strong>Email:</strong> {{ form.customerEmail }}</div>
            <div><strong>Địa chỉ:</strong> {{ form.address }}, {{ form.ward ? form.ward + ", " : "" }}{{ form.city }}</div>
            <div><strong>Giao hàng:</strong> {{ form.shippingMethod === "express" ? "Giao nhanh" : "Tiêu chuẩn" }}</div>
            <div><strong>Thanh toán:</strong> {{ form.paymentMethod === "bank_transfer" ? "Chuyển khoản ngân hàng (SePay VietQR)" : "Thanh toán trực tiếp (COD)" }}</div>
            <div v-if="form.note"><strong>Ghi chú:</strong> {{ form.note }}</div>
          </div>

          <div class="d-flex justify-content-between">
            <button type="button" class="btn btn-outline-dark" @click="step = 2">← Quay lại</button>
            <button type="button" class="btn df-btn-accent btn-lg px-4" :disabled="isSubmitting" @click="submitOrder">
              {{ isSubmitting ? "Đang xử lý đơn hàng..." : "Xác nhận đặt hàng" }}
            </button>
          </div>
        </div>
      </div>

      <!-- Summary -->
      <div class="col-lg-4">
        <div class="df-card p-4 sticky-top" style="top: 84px">
          <h6 class="fw-bold mb-3">Sản phẩm thanh toán ({{ selectedItems.length }})</h6>
          <div v-for="item in selectedItems" :key="item.itemId" class="d-flex justify-content-between small mb-2">
            <span>{{ item.ten }} x{{ item.quantity }}</span>
            <span class="fw-semibold">{{ formatCurrency(item.unitPrice * item.quantity) }}</span>
          </div>
          <hr />
          <div class="d-flex justify-content-between small mb-2">
            <span class="text-muted">Tạm tính</span>
            <span>{{ formatCurrency(selectedSubtotal) }}</span>
          </div>
          <div class="d-flex justify-content-between small mb-2">
            <span class="text-muted">Phí vận chuyển</span>
            <span>{{ shippingFee === 0 ? "Miễn phí" : formatCurrency(shippingFee) }}</span>
          </div>
          <div v-if="discountAmount > 0" class="d-flex justify-content-between small mb-2 text-success">
            <span>Voucher ({{ appliedVoucher?.code }})</span>
            <span>-{{ formatCurrency(discountAmount) }}</span>
          </div>
          <div class="d-flex justify-content-between pt-2 border-top fw-bold">
            <span>Tổng thanh toán</span>
            <span class="fs-5" style="color: var(--df-accent)">{{ formatCurrency(finalTotal) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
