<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { authService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useToast } from "@/composables/useToast.js";

const router = useRouter();
const toast = useToast();

const email = ref("");
const loading = ref(false);
const errorMsg = ref("");

const submit = async () => {
  errorMsg.value = "";
  loading.value = true;
  try {
    const { data } = await authService.forgotPassword({ email: email.value.trim() });
    toast.success(data.data?.message || "Đã gửi yêu cầu OTP.");
    router.push({ path: "/verify-otp", query: { email: email.value.trim().toLowerCase() } });
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="container py-5">
    <div class="mx-auto df-card p-4 p-md-5" style="max-width: 460px">
      <h3 class="fw-bold mb-2">Quên mật khẩu</h3>
      <p class="text-muted small mb-4">Nhập email đã đăng ký để nhận mã OTP 6 chữ số qua Email (hiệu lực 5 phút).</p>

      <div v-if="errorMsg" class="alert alert-danger small py-2">{{ errorMsg }}</div>

      <form @submit.prevent="submit">
        <div class="mb-3">
          <label class="form-label small fw-semibold">Email</label>
          <input v-model="email" type="email" class="form-control" placeholder="you@example.com" required />
        </div>
        <button type="submit" class="btn df-btn-accent w-100 py-2 fw-semibold" :disabled="loading">
          {{ loading ? "Đang gửi OTP..." : "Gửi mã OTP" }}
        </button>
      </form>

      <div class="text-center mt-4 small">
        <router-link to="/login" class="text-decoration-none">← Quay lại đăng nhập</router-link>
      </div>
    </div>
  </div>
</template>
