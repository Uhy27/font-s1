<script setup>
defineProps({
  text: {
    type: String,
    default: "Đang tải dữ liệu...",
  },
});
</script>

<template>
  <div class="text-center py-5">
    <div class="spinner-border text-dark mb-3" role="status">
      <span class="visually-hidden">Loading...</span>
    </div>
    <p class="text-muted mb-0">{{ text }}</p>
  </div>
</template>
