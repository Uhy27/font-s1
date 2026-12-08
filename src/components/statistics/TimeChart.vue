<script setup>
import { computed } from "vue";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";
import { Line } from "vue-chartjs";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

const props = defineProps({
  dailySeries: { type: Array, default: () => [] },
});

const chartData = computed(() => ({
  labels: props.dailySeries.map((d) => d.label),
  datasets: [
    {
      label: "Số lượt đánh giá",
      data: props.dailySeries.map((d) => d.count),
      borderColor: "#e8590c",
      backgroundColor: "rgba(232, 89, 12, 0.12)",
      fill: true,
      tension: 0.3,
      pointRadius: 3,
      borderWidth: 2,
    },
  ],
}));

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: true, position: "top" },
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
    <h6 class="fw-bold mb-3">Số lượt đánh giá theo thời gian</h6>
    <div style="height: 280px">
      <Line :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>
