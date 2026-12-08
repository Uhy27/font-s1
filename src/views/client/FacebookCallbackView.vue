<script setup>
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuth } from "@/composables/useAuth.js";
import { useCart } from "@/composables/useCart.js";
import { useWishlist } from "@/composables/useWishlist.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const route = useRoute();
const router = useRouter();
const { setSession, refreshUser, clearSession } = useAuth();
const { syncAfterLogin } = useCart();
const { fetchWishlist } = useWishlist();
const toast = useToast();

const errorMsg = ref("");

onMounted(async () => {
  const token = typeof route.query.token === "string" ? route.query.token : "";
  if (!token) {
    errorMsg.value = "Không nhận được mã đăng nhập từ Facebook.";
    return;
  }
  setSession(token, null, true);
  const loadedUser = await refreshUser();
  if (!loadedUser) {
    clearSession();
    errorMsg.value = "Xác thực phiên Facebook thất bại.";
    return;
  }
  await Promise.all([syncAfterLogin(), fetchWishlist()]);
  toast.success(`Xin chào ${loadedUser.name}! Đăng nhập Facebook thành công.`);
  router.replace("/account");
});
</script>

<template>
  <div class="container py-5">
    <div v-if="errorMsg" class="alert alert-danger mx-auto" style="max-width: 480px">
      {{ errorMsg }}
      <div class="mt-2">
        <router-link to="/login" class="btn btn-sm btn-outline-danger">Quay lại đăng nhập</router-link>
      </div>
    </div>
    <LoadingState v-else text="Đang hoàn tất đăng nhập Facebook..." />
  </div>
</template>
