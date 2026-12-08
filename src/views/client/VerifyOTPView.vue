<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { authService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useToast } from "@/composables/useToast.js";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const email = ref(String(route.query.email || ""));
const otp = ref("");
const loading = ref(false);
const resending = ref(false);
const errorMsg = ref("");
const secondsLeft = ref(300);
let timer = null;

const startTimer = () => {
  clearInterval(timer);
  secondsLeft.value = 300;
  timer = setInterval(() => {
    if (secondsLeft.value > 0) secondsLeft.value -= 1;
    else clearInterval(timer);
  }, 1000);
};

onMounted(startTimer);
onBeforeUnmount(() => clearInterval(timer));

const verify = async () => {
  errorMsg.value = "";
  if (!/^\d{6}$/.test(otp.value.trim())) {
    errorMsg.value = "Vui lòng nhập đủ 6 chữ số OTP.";
    return;
  }
  loading.value = true;
  try {
    const { data } = await authService.verifyOtp({ email: email.value.trim(), otp: otp.value.trim() });
    toast.success("Xác minh OTP thành công!");
    router.push({
      path: "/reset-password",
      query: { email: email.value.trim(), resetToken: data.data.resetToken },
    });
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const resend = async () => {
  resending.value = true;
  errorMsg.value = "";
  try {
    const { data } = await authService.forgotPassword({ email: email.value.trim() });
    toast.success(data.data?.message || "Đã gửi lại mã OTP.");
    startTimer();
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    resending.value = false;
  }
};
</script>

<template>
  <div class="container py-5">
    <div class="mx-auto df-card p-4 p-md-5" style="max-width: 460px">
      <h3 class="fw-bold mb-2">Xác minh mã OTP</h3>
      <p class="text-muted small mb-4">
        Nhập mã OTP gồm 6 chữ số đã được gửi tới <strong>{{ email || "email của bạn" }}</strong>.
      </p>

      <div v-if="errorMsg" class="alert alert-danger small py-2">{{ errorMsg }}</div>

      <form @submit.prevent="verify">
        <div class="mb-3">
          <label class="form-label small fw-semibold">Email</label>
          <input v-model="email" type="email" class="form-control" required />
        </div>
        <div class="mb-3">
          <label class="form-label small fw-semibold">Mã OTP (6 chữ số)</label>
          <input
            v-model="otp"
            type="text"
            inputmode="numeric"
            maxlength="6"
            class="form-control form-control-lg text-center fw-bold"
            style="letter-spacing: 0.45rem"
            placeholder="000000"
            required
          />
          <small class="text-muted d-block mt-1">
            Thời gian còn lại: {{ Math.floor(secondsLeft / 60) }}:{{ String(secondsLeft % 60).padStart(2, "0") }}
          </small>
        </div>
        <button type="submit" class="btn df-btn-accent w-100 py-2 fw-semibold" :disabled="loading">
          {{ loading ? "Đang xác minh..." : "Xác minh OTP" }}
        </button>
      </form>

      <div class="text-center mt-3">
        <button type="button" class="btn btn-link btn-sm text-decoration-none" :disabled="resending" @click="resend">
          {{ resending ? "Đang gửi lại..." : "Gửi lại mã OTP" }}
        </button>
      </div>
    </div>
  </div>
</template>
