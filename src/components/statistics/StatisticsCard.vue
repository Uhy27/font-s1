<script setup>
defineProps({
  title: { type: String, required: true },
  value: { type: [String, Number], required: true },
  subtitle: { type: String, default: "" },
  icon: { type: String, default: "📊" },
  tone: { type: String, default: "dark" }, // dark | success | danger | warning | primary | accent
  trend: { type: Number, default: null },
});

const toneClassMap = {
  dark: "text-dark",
  success: "text-success",
  danger: "text-danger",
  warning: "text-warning",
  primary: "text-primary",
  accent: "text-accent",
};
</script>

<template>
  <div class="df-card p-3 h-100 d-flex flex-column justify-content-between">
    <div class="d-flex justify-content-between align-items-start gap-2">
      <small class="text-muted fw-medium">{{ title }}</small>
      <span class="stat-icon" aria-hidden="true">{{ icon }}</span>
    </div>

    <div class="fs-4 fw-bold mt-2" :class="toneClassMap[tone] || 'text-dark'">
      {{ value }}
    </div>

    <div v-if="subtitle || trend !== null" class="d-flex align-items-center justify-content-between gap-2 mt-1">
      <small v-if="subtitle" class="text-muted">{{ subtitle }}</small>
      <span
        v-if="trend !== null"
        class="badge rounded-pill"
        :class="trend > 0 ? 'text-bg-success' : trend < 0 ? 'text-bg-danger' : 'text-bg-secondary'"
      >
        {{ trend > 0 ? `+${trend}%` : `${trend}%` }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.stat-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #f4f4f5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  flex-shrink: 0;
}

.text-accent {
  color: var(--df-accent, #e8590c);
}
</style>
