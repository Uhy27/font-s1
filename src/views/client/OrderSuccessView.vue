<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { orderService, paymentService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, formatDate } from "@/utils/format.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const route = useRoute();
const toast = useToast();

const isLoading = ref(true);
const errorMsg = ref("");
const order = ref(null);
const sepayInfo = ref(null); // Lưu thông tin TK ngân hàng, nội dung CK & link ảnh QR SePay
const checkingStatus = ref(false);
let pollTimer = null; // Bộ đếm interval dùng để polling trạng thái thanh toán mỗi 4 giây

// Sao chép nhanh số tài khoản / số tiền / nội dung chuyển khoản vào clipboard
const copyText = async (text, label) => {
  try {
    await navigator.clipboard.writeText(String(text));
    toast.success(`Đã sao chép ${label}`);
  } catch {
    toast.warning("Không thể sao chép tự động, vui lòng copy thủ công.");
  }
};

// Gọi API /api/payments/status/:orderId để kiểm tra xem SePay đã nhận được tiền chưa
const checkPaymentStatus = async (silent = false) => {
  if (!order.value) return;
  if (!silent) checkingStatus.value = true;
  try {
    const { data } = await paymentService.getStatus(order.value.id, route.query.token);
    const st = data.data;
    // Khi webhook SePay đã cập nhật paymentStatus = "paid" -> cập nhật UI & dừng polling
    if (st.paymentStatus === "paid") {
      order.value.paymentStatus = "paid";
      order.value.status = st.orderStatus;
      order.value.paidAt = st.paidAt;
      if (sepayInfo.value) sepayInfo.value.paymentStatus = "paid";
      stopPolling();
      toast.success("SePay đã xác nhận thanh toán thành công!");
    } else if (!silent) {
      toast.info("Chưa nhận được giao dịch chuyển khoản. Hệ thống vẫn đang tự động kiểm tra.");
    }
  } catch {
    // Bỏ qua lỗi khi đang polling ngầm để tránh làm phiền người dùng
  } finally {
    if (!silent) checkingStatus.value = false;
  }
};

// Hủy vòng lặp polling khi đã thanh toán xong hoặc khi rời khỏi trang
const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};

// Khi vào trang: tải thông tin đơn -> nếu là chuyển khoản SePay thì lấy QR và bật polling 4s/lần
onMounted(async () => {
  try {
    const { data } = await orderService.getOrder(route.params.id, route.query.token);
    order.value = data.data;
    if (order.value.paymentMethod === "bank_transfer") {
      const sepayRes = await paymentService.getSepayInfo(order.value.id, route.query.token);
      sepayInfo.value = sepayRes.data.data;
      if (order.value.paymentStatus !== "paid") {
        pollTimer = setInterval(() => checkPaymentStatus(true), 4000);
      }
    }
  } catch (err) {
    errorMsg.value = extractErrorMessage(err, "Không thể tải thông tin đơn hàng.");
  } finally {
    isLoading.value = false;
  }
});

// Dọn dẹp timer tránh rò rỉ bộ nhớ khi người dùng chuyển trang
onBeforeUnmount(stopPolling);
</script>

<template>
  <div class="container py-5">
    <LoadingState v-if="isLoading" text="Đang tải thông tin đơn hàng..." />
    <div v-else-if="errorMsg" class="alert alert-danger">{{ errorMsg }}</div>
    <div v-else-if="order" class="mx-auto df-card p-4 p-md-5" style="max-width: 820px">
      <div class="text-center mb-4">
        <div class="display-4 text-success mb-2">✓</div>
        <h2 class="fw-bold mb-1">Đặt hàng thành công!</h2>
        <p class="text-muted">
          Mã đơn hàng: <strong class="text-dark">{{ order.orderCode }}</strong> • {{ formatDate(order.createdAt, true) }}
        </p>
      </div>

      <!-- SePay Bank Transfer Box -->
      <div v-if="order.paymentMethod === 'bank_transfer'" class="mb-4 p-4 rounded-4 border bg-light">
        <div v-if="order.paymentStatus === 'paid'" class="text-center py-3">
          <span class="badge text-bg-success fs-6 mb-2">Đã thanh toán qua SePay</span>
          <p class="mb-0 small text-muted">
            Hệ thống đã xác nhận thanh toán tự động lúc {{ formatDate(order.paidAt, true) }}. Đơn hàng của bạn đã được xác nhận!
          </p>
        </div>

        <template v-else-if="sepayInfo">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <h5 class="fw-bold mb-0">Thanh toán chuyển khoản SePay VietQR</h5>
            <span class="badge text-bg-warning">Đang chờ thanh toán</span>
          </div>

          <div v-if="!sepayInfo.sepayConfigured" class="alert alert-warning small mb-3">
            Cửa hàng chưa cấu hình <code>SEPAY_ACCOUNT_NO</code> và <code>SEPAY_API_KEY</code> trong <code>server/.env</code>.
            Vui lòng điền thông tin tài khoản SePay để hiển thị mã QR và nhận webhook tự động.
          </div>

          <div class="row g-4 align-items-center">
            <div v-if="sepayInfo.qrUrl" class="col-md-5 text-center">
              <div class="bg-white p-3 rounded-3 border d-inline-block">
                <img :src="sepayInfo.qrUrl" alt="SePay VietQR" class="img-fluid" style="max-width: 220px" />
              </div>
              <div class="small text-muted mt-2">Mở App Ngân hàng để quét mã QR</div>
            </div>

            <div :class="sepayInfo.qrUrl ? 'col-md-7' : 'col-12'">
              <div class="df-card p-3 small d-flex flex-column gap-2">
                <div class="d-flex justify-content-between">
                  <span class="text-muted">Ngân hàng:</span>
                  <strong>{{ sepayInfo.bankName }} ({{ sepayInfo.bankCode }})</strong>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                  <span class="text-muted">Số tài khoản:</span>
                  <div>
                    <strong class="me-2">{{ sepayInfo.accountNo || "Chưa cấu hình" }}</strong>
                    <button v-if="sepayInfo.accountNo" type="button" class="btn btn-outline-dark btn-sm py-0 px-2" @click="copyText(sepayInfo.accountNo, 'số tài khoản')">
                      Copy
                    </button>
                  </div>
                </div>
                <div class="d-flex justify-content-between">
                  <span class="text-muted">Chủ tài khoản:</span>
                  <strong>{{ sepayInfo.accountName }}</strong>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                  <span class="text-muted">Số tiền:</span>
                  <div>
                    <strong class="text-danger me-2">{{ formatCurrency(sepayInfo.amount) }}</strong>
                    <button type="button" class="btn btn-outline-dark btn-sm py-0 px-2" @click="copyText(sepayInfo.amount, 'số tiền')">
                      Copy
                    </button>
                  </div>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                  <span class="text-muted">Nội dung CK:</span>
                  <div>
                    <strong class="text-primary me-2">{{ sepayInfo.paymentContent }}</strong>
                    <button type="button" class="btn btn-outline-dark btn-sm py-0 px-2" @click="copyText(sepayInfo.paymentContent, 'nội dung chuyển khoản')">
                      Copy
                    </button>
                  </div>
                </div>
              </div>

              <div class="d-flex align-items-center justify-content-between mt-3 flex-wrap gap-2">
                <small class="text-muted">Hệ thống tự động kiểm tra mỗi 4 giây...</small>
                <button type="button" class="btn btn-sm btn-dark" :disabled="checkingStatus" @click="checkPaymentStatus(false)">
                  {{ checkingStatus ? "Đang kiểm tra..." : "Kiểm tra thanh toán ngay" }}
                </button>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- Order Summary -->
      <div class="row g-3 bg-light p-3 rounded-3 mb-4 small">
        <div class="col-md-6">
          <div><strong>Người nhận:</strong> {{ order.customerName }}</div>
          <div><strong>Điện thoại:</strong> {{ order.customerPhone }}</div>
          <div><strong>Địa chỉ:</strong> {{ order.address }}, {{ order.city }}</div>
        </div>
        <div class="col-md-6">
          <div><strong>Trạng thái đơn:</strong> <span class="badge text-bg-warning">{{ order.status }}</span></div>
          <div>
            <strong>Phương thức:</strong>
            {{ order.paymentMethod === "bank_transfer" ? "Chuyển khoản ngân hàng (SePay)" : "Thanh toán trực tiếp (COD)" }}
            ({{ order.paymentStatus === "paid" ? "Đã thanh toán" : "Chưa thanh toán" }})
          </div>
          <div><strong>Tổng thanh toán:</strong> <strong class="text-danger">{{ formatCurrency(order.totalAmount) }}</strong></div>
        </div>
      </div>

      <h6 class="fw-bold mb-3">Danh sách sản phẩm</h6>
      <div class="table-responsive mb-4">
        <table class="table table-sm align-middle">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th class="text-center">SL</th>
              <th class="text-end">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in order.items" :key="`${item.productId}-${item.variantId}`">
              <td>{{ item.ten }} <small v-if="item.variantName" class="text-muted">({{ item.variantName }})</small></td>
              <td class="text-center">{{ item.quantity }}</td>
              <td class="text-end">{{ formatCurrency(item.lineTotal) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="d-flex justify-content-center gap-3 flex-wrap">
        <router-link to="/account/orders" class="btn btn-dark">Quản lý đơn hàng</router-link>
        <router-link to="/collection" class="btn btn-outline-dark">Tiếp tục mua sắm</router-link>
      </div>
    </div>
  </div>
</template>
