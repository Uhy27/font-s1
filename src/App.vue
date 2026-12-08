<script setup>
import { onBeforeUnmount, onMounted } from "vue";
import { useRouter } from "vue-router";
import ToastContainer from "@/components/common/ToastContainer.vue";
import { useAuthStore } from "@/stores/auth.js";
import { useToast } from "@/composables/useToast.js";

const router = useRouter();
const authStore = useAuthStore();
const toast = useToast();

const handleExpired = () => {
  authStore.clearSession();
  toast.warning("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  if (router.currentRoute.value.meta?.requiresAuth || router.currentRoute.value.meta?.requiresAdmin) {
    router.push({ path: "/login", query: { redirect: router.currentRoute.value.fullPath } });
  }
};

onMounted(() => window.addEventListener("auth:expired", handleExpired));
onBeforeUnmount(() => window.removeEventListener("auth:expired", handleExpired));
</script>

<template>
  <router-view />
  <ToastContainer />
</template>
