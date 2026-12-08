<script setup>
import { computed } from "vue";
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Title, Tooltip } from "chart.js";
import { Bar } from "vue-chartjs";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const props = defineProps({
  products: { type: Array, default: () => [] },
});

const topProducts = computed(() =>
  [...props.products]
    .sort((a, b) => b.reviewCount - a.reviewCount || b.averageRating - a.averageRating)
    .slice(0, 10),
);

const chartData = computed(() => ({
  labels: topProducts.value.map((p) => (p.name.length > 22 ? `${p.name.slice(0, 22)}…` : p.name)),
  datasets: [
    {
      label: "Số lượt đánh giá",
      data: topProducts.value.map((p) => p.reviewCount),
      backgroundColor: "#2563eb",
      borderRadius: 6,
    },
  ],
}));

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: true, position: "top" },
    tooltip: {
      callbacks: {
        title: (items) => {
          const idx = items[0]?.dataIndex;
          return idx !== undefined ? topProducts.value[idx]?.name || "" : "";
        },
        afterLabel: (ctx) => {
          const p = topProducts.value[ctx.dataIndex];
          return p ? `Điểm TB: ${p.reviewCount > 0 ? `${p.averageRating} ★` : "Chưa có"}` : "";
        },
      },
    },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { precision: 0 },
    },
  },
};
</script>

<template>
  <div class="df-card p-4 h-100">
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h6 class="fw-bold mb-0">Số lượt đánh giá theo sản phẩm (Top 10)</h6>
    </div>
    <div v-if="topProducts.length === 0" class="text-center text-muted py-5 small">Chưa có sản phẩm nào.</div>
    <div v-else style="height: 280px">
      <Bar :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>
