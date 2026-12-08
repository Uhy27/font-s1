<script setup>
import { onMounted, ref } from "vue";
import { adminService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, formatDate } from "@/utils/format.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

const toast = useToast();
const isLoading = ref(true);
const orders = ref([]);
const q = ref("");
const status = ref("all");
const paymentMethod = ref("all");
const fromDate = ref("");
const toDate = ref("");
const meta = ref({ page: 1, totalPages: 1, total: 0 });

const loadOrders = async (page = 1) => {
  isLoading.value = true;
  try {
    const { data } = await adminService.getOrders({
      q: q.value || undefined,
      status: status.value,
      paymentMethod: paymentMethod.value,
      from: fromDate.value || undefined,
      to: toDate.value || undefined,
      page,
      perPage: 12,
    });
    orders.value = data.data || [];
    meta.value = data.meta || { page: 1, totalPages: 1, total: orders.value.length };
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

const resetFilters = () => {
  q.value = "";
  status.value = "all";
  paymentMethod.value = "all";
  fromDate.value = "";
  toDate.value = "";
  loadOrders(1);
};

onMounted(() => loadOrders(1));
</script>

<template>
  <div>
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h3 class="fw-bold mb-0">Quản lý đơn hàng ({{ meta.total || 0 }})</h3>
    </div>

    <div class="df-card p-3 mb-3">
      <div class="row g-2 align-items-end">
        <div class="col-md-3">
          <label class="form-label small text-muted mb-1">Tìm kiếm</label>
          <input v-model="q" type="search" class="form-control form-control-sm" placeholder="Mã đơn, tên, SĐT, email..." @keyup.enter="loadOrders(1)" />
        </div>
        <div class="col-md-2">
          <label class="form-label small text-muted mb-1">Trạng thái</label>
          <select v-model="status" class="form-select form-select-sm" @change="loadOrders(1)">
            <option value="all">Tất cả</option>
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Processing">Processing</option>
            <option value="Shipping">Shipping</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
        <div class="col-md-2">
          <label class="form-label small text-muted mb-1">Thanh toán</label>
          <select v-model="paymentMethod" class="form-select form-select-sm" @change="loadOrders(1)">
            <option value="all">Tất cả</option>
            <option value="cod">COD</option>
            <option value="bank_transfer">SePay Bank QR</option>
          </select>
        </div>
        <div class="col-md-2">
          <label class="form-label small text-muted mb-1">Từ ngày</label>
          <input v-model="fromDate" type="date" class="form-control form-control-sm" />
        </div>
        <div class="col-md-2">
          <label class="form-label small text-muted mb-1">Đến ngày</label>
          <input v-model="toDate" type="date" class="form-control form-control-sm" />
        </div>
        <div class="col-md-1 d-flex gap-1">
          <button type="button" class="btn btn-dark btn-sm flex-grow-1" @click="loadOrders(1)">Lọc</button>
          <button type="button" class="btn btn-outline-secondary btn-sm" title="Đặt lại" @click="resetFilters">↺</button>
        </div>
      </div>
    </div>

    <LoadingState v-if="isLoading" text="Đang tải đơn hàng..." />
    <EmptyState
      v-else-if="orders.length === 0"
      icon="📋"
      title="Không có đơn hàng phù hợp"
      description="Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm."
      action-label="Đặt lại bộ lọc"
      @action="resetFilters"
    />
    <div v-else class="df-card overflow-hidden">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Mã đơn</th>
              <th>Khách hàng</th>
              <th>Ngày đặt</th>
              <th>Tổng tiền</th>
              <th>Thanh toán</th>
              <th>Trạng thái đơn</th>
              <th class="text-end"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in orders" :key="o.id">
              <td class="fw-bold small">{{ o.orderCode }}</td>
              <td class="small">
                <div>{{ o.customerName }}</div>
                <small class="text-muted">{{ o.customerPhone }} • {{ o.customerEmail }}</small>
              </td>
              <td class="small text-muted">{{ formatDate(o.createdAt, true) }}</td>
              <td class="fw-semibold small">{{ formatCurrency(o.totalAmount) }}</td>
              <td class="small">
                <div>{{ o.paymentMethod === "bank_transfer" ? "SePay QR" : "COD" }}</div>
                <span class="badge" :class="o.paymentStatus === 'paid' ? 'text-bg-success' : 'text-bg-light border text-dark'">
                  {{ o.paymentStatus === "paid" ? "Đã thanh toán" : "Chưa thanh toán" }}
                </span>
                <span v-if="o.refundStatus === 'pending_refund'" class="badge text-bg-warning ms-1">Chờ hoàn tiền</span>
              </td>
              <td><span class="badge text-bg-secondary">{{ o.status }}</span></td>
              <td class="text-end">
                <router-link :to="`/admin/orders/${o.id}`" class="btn btn-sm btn-outline-dark">Chi tiết</router-link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <PaginationBar :page="meta.page" :total-pages="meta.totalPages" @update:page="loadOrders" />
  </div>
</template>
