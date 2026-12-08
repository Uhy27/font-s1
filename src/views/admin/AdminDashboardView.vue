<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut, Line } from "vue-chartjs";
import statisticsService from "@/services/statisticsService.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency } from "@/utils/format.js";
import LoadingState from "@/components/common/LoadingState.vue";

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Title, Tooltip, Legend);

const isLoading = ref(true);
const errorMsg = ref("");
const stats = ref(null);

const chartType = ref("bar"); // bar | line | doughnut
const period = ref("daily"); // daily | monthly
const chartColor = ref("#e8590c");
const dateFilter = reactive({ from: "", to: "" });

const loadStats = async () => {
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const params = {};
    if (dateFilter.from) params.from = dateFilter.from;
    if (dateFilter.to) params.to = dateFilter.to;
    const { data } = await statisticsService.getDashboardStats(params);
    stats.value = data.data;
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    isLoading.value = false;
  }
};

const resetFilter = () => {
  dateFilter.from = "";
  dateFilter.to = "";
  loadStats();
};

onMounted(loadStats);

const chartData = computed(() => {
  if (!stats.value) return { labels: [], datasets: [] };
  const series = period.value === "monthly" ? (stats.value.revenueByMonth || []) : (stats.value.revenueByDay || []);
  const palette = ["#e8590c", "#18181b", "#15803d", "#2563eb", "#d97706", "#7c3aed", "#0d9488"];

  return {
    labels: series.map((item) => item.label),
    datasets: [
      {
        label: period.value === "monthly" ? "Doanh thu theo tháng (VNĐ)" : "Doanh thu theo ngày (VNĐ)",
        data: series.map((item) => Number(item.revenue || 0)),
        backgroundColor: chartType.value === "doughnut" ? palette : chartColor.value,
        borderColor: chartType.value === "doughnut" ? "#ffffff" : chartColor.value,
        borderWidth: 2,
        tension: 0.3,
      },
    ],
  };
});

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: true, position: "top" },
    tooltip: {
      callbacks: {
        label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y ?? ctx.parsed)}`,
      },
    },
  },
}));
</script>

<template>
  <div>
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
      <h3 class="fw-bold mb-0">Tổng quan hệ thống &amp; Thống kê doanh thu</h3>

      <!-- Lọc khoảng thời gian -->
      <div class="d-flex align-items-center gap-2 flex-wrap">
        <input v-model="dateFilter.from" type="date" class="form-control form-control-sm" style="width: auto" />
        <span class="small text-muted">đến</span>
        <input v-model="dateFilter.to" type="date" class="form-control form-control-sm" style="width: auto" />
        <button type="button" class="btn btn-sm btn-dark" @click="loadStats">Lọc</button>
        <button v-if="dateFilter.from || dateFilter.to" type="button" class="btn btn-sm btn-outline-secondary" @click="resetFilter">
          Đặt lại
        </button>
      </div>
    </div>

    <LoadingState v-if="isLoading" text="Đang tải thống kê..." />
    <div v-else-if="errorMsg" class="alert alert-danger">{{ errorMsg }}</div>
    <template v-else-if="stats">
      <div class="row g-3 mb-4">
        <div class="col-sm-6 col-xl-2">
          <div class="df-card p-3">
            <small class="text-muted">Tổng doanh thu</small>
            <div class="fs-5 fw-bold text-success mt-1">{{ formatCurrency(stats.totalRevenue) }}</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-2">
          <div class="df-card p-3">
            <small class="text-muted">Tổng đơn hàng</small>
            <div class="fs-4 fw-bold mt-1">{{ stats.totalOrders }}</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-2">
          <div class="df-card p-3">
            <small class="text-muted">Đơn hoàn thành</small>
            <div class="fs-4 fw-bold text-primary mt-1">{{ stats.completedOrders }}</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-2">
          <div class="df-card p-3">
            <small class="text-muted">Đang xử lý</small>
            <div class="fs-4 fw-bold text-warning mt-1">{{ stats.processingOrders + stats.pendingOrders }}</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-2">
          <div class="df-card p-3">
            <small class="text-muted">Khách hàng</small>
            <div class="fs-4 fw-bold mt-1">{{ stats.totalCustomers }}</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-2">
          <div class="df-card p-3">
            <small class="text-muted">Sắp hết hàng</small>
            <div class="fs-4 fw-bold text-danger mt-1">{{ stats.lowStockCount }}</div>
          </div>
        </div>
      </div>

      <div class="row g-4 mb-4">
        <!-- Chart.js Revenue Chart -->
        <div class="col-lg-8">
          <div class="df-card p-4 h-100">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h6 class="fw-bold mb-0">Biểu đồ doanh thu (Chart.js)</h6>
              <div class="d-flex gap-2 flex-wrap align-items-center">
                <div class="btn-group btn-group-sm">
                  <button type="button" class="btn" :class="period === 'daily' ? 'btn-dark' : 'btn-outline-dark'" @click="period = 'daily'">
                    Theo ngày
                  </button>
                  <button type="button" class="btn" :class="period === 'monthly' ? 'btn-dark' : 'btn-outline-dark'" @click="period = 'monthly'">
                    Theo tháng
                  </button>
                </div>

                <select v-model="chartType" class="form-select form-select-sm" style="width: auto">
                  <option value="bar">Biểu đồ cột (Bar)</option>
                  <option value="line">Biểu đồ đường (Line)</option>
                  <option value="doughnut">Biểu đồ tròn (Doughnut)</option>
                </select>

                <select v-model="chartColor" class="form-select form-select-sm" style="width: auto" title="Màu biểu đồ">
                  <option value="#e8590c">Cam DeskFlow</option>
                  <option value="#2563eb">Xanh dương</option>
                  <option value="#15803d">Xanh lá</option>
                </select>
              </div>
            </div>

            <div style="height: 290px">
              <Bar v-if="chartType === 'bar'" :data="chartData" :options="chartOptions" />
              <Line v-else-if="chartType === 'line'" :data="chartData" :options="chartOptions" />
              <Doughnut v-else :data="chartData" :options="chartOptions" />
            </div>
          </div>
        </div>

        <!-- Order Status Breakdown -->
        <div class="col-lg-4">
          <div class="df-card p-4 h-100">
            <h6 class="fw-bold mb-3">Thống kê trạng thái đơn hàng</h6>
            <ul class="list-group list-group-flush small">
              <li v-for="(count, st) in stats.statusCounts" :key="st" class="list-group-item d-flex justify-content-between px-0">
                <span>{{ st }}</span>
                <span class="badge text-bg-dark rounded-pill">{{ count }}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="df-card p-4">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h6 class="fw-bold mb-0">Đơn hàng gần đây</h6>
              <router-link to="/admin/orders" class="btn btn-sm btn-outline-dark">Xem tất cả</router-link>
            </div>
            <div v-if="stats.recentOrders.length === 0" class="text-muted small">Chưa có đơn hàng nào.</div>
            <table v-else class="table table-sm mb-0">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Khách</th>
                  <th>Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in stats.recentOrders" :key="o.id">
                  <td>
                    <router-link :to="`/admin/orders/${o.id}`" class="fw-bold text-decoration-none">{{ o.orderCode }}</router-link>
                  </td>
                  <td class="small">{{ o.customerName }}</td>
                  <td class="small fw-semibold">{{ formatCurrency(o.totalAmount) }}</td>
                  <td><span class="badge text-bg-secondary">{{ o.status }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="df-card p-4">
            <h6 class="fw-bold mb-3">Cảnh báo sắp hết hàng (≤ 10)</h6>
            <div v-if="stats.lowStockProducts.length === 0" class="text-muted small">Tồn kho ổn định.</div>
            <ul v-else class="list-group list-group-flush small">
              <li v-for="p in stats.lowStockProducts" :key="p.id" class="list-group-item d-flex justify-content-between px-0">
                <router-link :to="`/admin/products/${p.id}/edit`" class="text-decoration-none text-dark">{{ p.ten }}</router-link>
                <span class="badge text-bg-danger">Còn {{ p.ton_kho }}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
