<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { orderService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, formatDate } from "@/utils/format.js";
import { useAuth } from "@/composables/useAuth.js";
import { useCart } from "@/composables/useCart.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

const router = useRouter();
const { isAuthenticated } = useAuth();
const { fetchCart } = useCart();
const toast = useToast();

const isLoading = ref(false);
const reorderingId = ref("");
const orders = ref([]);
const statusFilter = ref("all");
const meta = ref({ page: 1, totalPages: 1 });
const lookup = ref({ code: "", phone: "" });

const loadOrders = async (page = 1) => {
  if (!isAuthenticated.value) return;
  isLoading.value = true;
  try {
    const { data } = await orderService.getMyOrders({ status: statusFilter.value, page, perPage: 8 });
    orders.value = data.data || [];
    meta.value = data.meta || { page: 1, totalPages: 1 };
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => loadOrders(1));

const handleLookup = async () => {
  try {
    const { data } = await orderService.lookupOrder(lookup.value.code, lookup.value.phone);
    const ord = data.data;
    router.push({ path: `/order-success/${ord.id}`, query: { token: ord.trackingToken } });
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const handleReorder = async (order) => {
  reorderingId.value = order.id;
  try {
    const { data } = await orderService.reorder(order.id);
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
    reorderingId.value = "";
  }
};
</script>

<template>
  <div class="container py-4">
    <h2 class="fw-bold mb-4">Đơn hàng &amp; Tra cứu</h2>

    <!-- Guest / Public Lookup -->
    <div class="df-card p-3 mb-4 bg-light">
      <h6 class="fw-bold mb-2">Tra cứu nhanh đơn hàng (dành cho mọi khách hàng)</h6>
      <form class="row g-2 align-items-center" @submit.prevent="handleLookup">
        <div class="col-md-5">
          <input v-model="lookup.code" type="text" class="form-control form-control-sm" placeholder="Mã đơn hàng (VD: DF261201-1234)" required />
        </div>
        <div class="col-md-5">
          <input v-model="lookup.phone" type="tel" class="form-control form-control-sm" placeholder="Số điện thoại đặt hàng" required />
        </div>
        <div class="col-md-2">
          <button type="submit" class="btn btn-dark btn-sm w-100">Tra cứu</button>
        </div>
      </form>
    </div>

    <div v-if="!isAuthenticated" class="alert alert-info">
      Vui lòng <router-link to="/login">đăng nhập</router-link> để xem toàn bộ lịch sử đơn hàng theo tài khoản.
    </div>

    <template v-else>
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div class="d-flex gap-2 flex-wrap">
          <button
            v-for="st in ['all', 'Pending', 'Confirmed', 'Processing', 'Shipping', 'Delivered', 'Cancelled']"
            :key="st"
            type="button"
            class="btn btn-sm"
            :class="statusFilter === st ? 'btn-dark' : 'btn-outline-secondary'"
            @click="statusFilter = st; loadOrders(1)"
          >
            {{ st === "all" ? "Tất cả" : st }}
          </button>
        </div>
      </div>

      <LoadingState v-if="isLoading" text="Đang tải danh sách đơn hàng..." />
      <EmptyState
        v-else-if="orders.length === 0"
        icon="📄"
        title="Chưa có đơn hàng nào"
        description="Các đơn hàng bạn đã đặt sẽ xuất hiện tại đây."
        action-label="Mua sắm ngay"
        action-to="/collection"
      />
      <div v-else class="df-card overflow-hidden">
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th>Mã đơn</th>
                <th>Ngày đặt</th>
                <th>Sản phẩm</th>
                <th>Tổng tiền</th>
                <th>Thanh toán</th>
                <th>Trạng thái</th>
                <th class="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="o in orders" :key="o.id">
                <td class="fw-bold small">{{ o.orderCode }}</td>
                <td class="small text-muted">{{ formatDate(o.createdAt, true) }}</td>
                <td class="small">{{ o.items.length }} sản phẩm</td>
                <td class="fw-semibold small">{{ formatCurrency(o.totalAmount) }}</td>
                <td class="small">
                  {{ o.paymentMethod === "bank_transfer" ? "SePay QR" : "COD" }}
                  <span v-if="o.paymentStatus === 'paid'" class="badge text-bg-success ms-1">Đã TT</span>
                </td>
                <td><span class="badge text-bg-secondary">{{ o.status }}</span></td>
                <td class="text-end text-nowrap">
                  <button
                    type="button"
                    class="btn btn-sm df-btn-accent me-1"
                    :disabled="reorderingId === o.id"
                    @click="handleReorder(o)"
                  >
                    {{ reorderingId === o.id ? "Đang thêm..." : "Mua lại" }}
                  </button>
                  <router-link :to="`/account/orders/${o.id}`" class="btn btn-sm btn-outline-dark">Chi tiết</router-link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <PaginationBar :page="meta.page" :total-pages="meta.totalPages" @update:page="loadOrders" />
    </template>
  </div>
</template>
