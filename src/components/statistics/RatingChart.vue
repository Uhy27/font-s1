<script setup>
import { computed } from "vue";
import { ArcElement, Chart as ChartJS, Legend, Tooltip } from "chart.js";
import { Doughnut } from "vue-chartjs";

ChartJS.register(ArcElement, Tooltip, Legend);

const props = defineProps({
  distribution: { type: Array, default: () => [] },
  totalReviews: { type: Number, default: 0 },
});

const starColors = {
  5: "#15803d",
  4: "#2563eb",
  3: "#d97706",
  2: "#ea580c",
  1: "#dc2626",
};

const chartData = computed(() => ({
  labels: props.distribution.map((item) => `${item.star} sao`),
  datasets: [
    {
      data: props.distribution.map((item) => item.count),
      backgroundColor: props.distribution.map((item) => starColors[item.star] || "#71717a"),
      borderColor: "#ffffff",
      borderWidth: 2,
    },
  ],
}));

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: "bottom" },
    tooltip: {
      callbacks: {
        label: (ctx) => {
          const item = props.distribution[ctx.dataIndex];
          return item ? `${item.star} sao: ${item.count} lượt (${item.percentage}%)` : "";
        },
      },
    },
  },
};
</script>

<template>
  <div class="df-card p-4 h-100">
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h6 class="fw-bold mb-0">Tỷ lệ đánh giá (1–5 sao)</h6>
      <span class="badge text-bg-light border">{{ totalReviews }} lượt</span>
    </div>

    <div v-if="totalReviews === 0" class="text-center text-muted py-5 small">
      Chưa có dữ liệu đánh giá trong khoảng thời gian này.
    </div>
    <template v-else>
      <div style="height: 220px" class="mb-3">
        <Doughnut :data="chartData" :options="chartOptions" />
      </div>

      <div class="d-flex flex-column gap-2 small">
        <div v-for="item in distribution" :key="item.star" class="d-flex align-items-center gap-2">
          <span style="width: 44px" class="fw-semibold">{{ item.star }} ★</span>
          <div class="progress flex-grow-1" style="height: 8px">
            <div
              class="progress-bar"
              role="progressbar"
              :style="{ width: `${item.percentage}%`, backgroundColor: starColors[item.star] }"
            />
          </div>
          <span style="width: 78px" class="text-end text-muted">{{ item.count }} ({{ item.percentage }}%)</span>
        </div>
      </div>
    </template>
  </div>
</template>
