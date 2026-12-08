<script setup>
import { useToast } from "@/composables/useToast.js";

const { toasts, remove } = useToast();

const badgeClass = (type) => {
  if (type === "danger") return "text-bg-danger";
  if (type === "warning") return "text-bg-warning";
  if (type === "info") return "text-bg-primary";
  return "text-bg-success";
};
</script>

<template>
  <div class="toast-container position-fixed bottom-0 end-0 p-3" style="z-index: 1090">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="toast show align-items-center border-0 shadow mb-2"
      :class="badgeClass(toast.type)"
      role="alert"
    >
      <div class="d-flex">
        <div class="toast-body fw-medium">{{ toast.message }}</div>
        <button
          type="button"
          class="btn-close btn-close-white me-2 m-auto"
          aria-label="Đóng"
          @click="remove(toast.id)"
        ></button>
      </div>
    </div>
  </div>
</template>
