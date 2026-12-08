<script setup>
defineProps({
  icon: { type: String, default: "📦" },
  title: { type: String, default: "Không có dữ liệu" },
  description: { type: String, default: "Hiện chưa có mục nào phù hợp với yêu cầu của bạn." },
  actionLabel: { type: String, default: "" },
  actionTo: { type: String, default: "" },
});

defineEmits(["action"]);
</script>

<template>
  <div class="text-center py-5 px-3 bg-light rounded-4 border">
    <div class="display-5 mb-3">{{ icon }}</div>
    <h5 class="fw-bold mb-2">{{ title }}</h5>
    <p class="text-muted mb-4 mx-auto" style="max-width: 440px">{{ description }}</p>
    <router-link v-if="actionLabel && actionTo" :to="actionTo" class="btn btn-dark px-4">
      {{ actionLabel }}
    </router-link>
    <button v-else-if="actionLabel" type="button" class="btn btn-dark px-4" @click="$emit('action')">
      {{ actionLabel }}
    </button>
  </div>
</template>
