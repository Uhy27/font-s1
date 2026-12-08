<script setup>
import { onMounted, ref } from "vue";
import { adminService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, formatDate } from "@/utils/format.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const toast = useToast();
const isLoading = ref(true);
const customers = ref([]);
const q = ref("");
const selectedDetail = ref(null);

const loadCustomers = async () => {
  isLoading.value = true;
  try {
    const { data } = await adminService.getCustomers({ q: q.value || undefined });
    customers.value = data.data || [];
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadCustomers);

const viewDetail = async (id) => {
  try {
    const { data } = await adminService.getCustomerDetail(id);
    selectedDetail.value = data.data;
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const toggleStatus = async (c) => {
  const next = c.status === "locked" ? "active" : "locked";
  try {
    await adminService.updateCustomerStatus(c.id, next);
    toast.success(`Đã ${next === "locked" ? "khóa" : "mở khóa"} tài khoản ${c.email}`);
    loadCustomers();
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};
</script>

<template>
  <div>
    <h3 class="fw-bold mb-4">Quản lý khách hàng</h3>

    <div class="df-card p-3 mb-3">
      <div class="input-group input-group-sm" style="max-width: 420px">
        <input v-model="q" type="search" class="form-control" placeholder="Tìm theo tên, email, SĐT..." @keyup.enter="loadCustomers" />
        <button type="button" class="btn btn-dark" @click="loadCustomers">Tìm</button>
      </div>
    </div>

    <LoadingState v-if="isLoading" text="Đang tải danh sách khách hàng..." />
    <div v-else class="df-card overflow-hidden">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Khách hàng</th>
              <th>Quyền</th>
              <th>Số đơn</th>
              <th>Tổng chi tiêu</th>
              <th>Trạng thái</th>
              <th class="text-end">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in customers" :key="c.id">
              <td class="small">
                <div class="fw-bold">{{ c.name }}</div>
                <div class="text-muted">{{ c.email }} • {{ c.phone || "Chưa có SĐT" }}</div>
              </td>
              <td><span class="badge text-bg-light border text-dark">{{ c.role }}</span></td>
              <td>{{ c.orderCount }}</td>
              <td class="fw-semibold small">{{ formatCurrency(c.totalSpent) }}</td>
              <td>
                <span class="badge" :class="c.status === 'locked' ? 'text-bg-danger' : 'text-bg-success'">
                  {{ c.status === "locked" ? "Đã khóa" : "Hoạt động" }}
                </span>
              </td>
              <td class="text-end">
                <button type="button" class="btn btn-sm btn-outline-dark me-1" @click="viewDetail(c.id)">Lịch sử</button>
                <button
                  v-if="c.role !== 'admin'"
                  type="button"
                  class="btn btn-sm"
                  :class="c.status === 'locked' ? 'btn-outline-success' : 'btn-outline-danger'"
                  @click="toggleStatus(c)"
                >
                  {{ c.status === "locked" ? "Mở khóa" : "Khóa" }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Detail Panel -->
    <div v-if="selectedDetail" class="df-card p-4 mt-4">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <h6 class="fw-bold mb-0">Hồ sơ &amp; Lịch sử mua hàng: {{ selectedDetail.customer.name }}</h6>
        <button type="button" class="btn btn-sm btn-outline-secondary" @click="selectedDetail = null">Đóng</button>
      </div>
      <div v-if="selectedDetail.orders.length === 0" class="small text-muted">Khách hàng chưa có đơn hàng nào.</div>
      <ul v-else class="list-group list-group-flush small">
        <li v-for="o in selectedDetail.orders" :key="o.id" class="list-group-item d-flex justify-content-between px-0">
          <span>{{ o.orderCode }} — {{ formatDate(o.createdAt, true) }}</span>
          <span>{{ formatCurrency(o.totalAmount) }} ({{ o.status }})</span>
        </li>
      </ul>
    </div>
  </div>
</template>
