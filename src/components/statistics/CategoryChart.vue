<script setup>
import { computed } from "vue";
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Title, Tooltip } from "chart.js";
import { Bar } from "vue-chartjs";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const props = defineProps({
  categories: { type: Array, default: () => [] },
});

const palette = ["#e8590c", "#18181b", "#15803d", "#2563eb", "#d97706", "#7c3aed", "#0d9488"];

const chartData = computed(() => ({
  labels: props.categories.map((c) => c.name),
  datasets: [
    {
      label: "Số lượng sản phẩm",
      data: props.categories.map((c) => c.count),
      backgroundColor: props.categories.map((_, idx) => palette[idx % palette.length]),
      borderRadius: 6,
    },
  ],
}));

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  indexAxis: "y",
  plugins: {
    legend: { display: false },
  },
  scales: {
    x: {
      beginAtZero: true,
      ticks: { precision: 0 },
    },
  },
};
</script>

<template>
  <div class="df-card p-4 h-100">
    <h6 class="fw-bold mb-3">Số lượng sản phẩm theo danh mục</h6>
    <div v-if="categories.length === 0" class="text-center text-muted py-5 small">Chưa có dữ liệu danh mục.</div>
    <div v-else style="height: 280px">
      <Bar :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>
