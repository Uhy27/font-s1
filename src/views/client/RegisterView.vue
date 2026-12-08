<script setup>
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { authService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useAuth } from "@/composables/useAuth.js";
import { useToast } from "@/composables/useToast.js";

const router = useRouter();
const { register } = useAuth();
const toast = useToast();

const form = reactive({
  name: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
});

const showPassword = ref(false);
const loading = ref(false);
const errorMsg = ref("");

const passwordStrong = computed(() => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(form.password));
const passwordsMatch = computed(() => form.password && form.password === form.confirmPassword);

const submit = async () => {
  errorMsg.value = "";
  if (!passwordStrong.value) {
    errorMsg.value = "Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ cái và chữ số.";
    return;
  }
  if (!passwordsMatch.value) {
    errorMsg.value = "Mật khẩu xác nhận không khớp.";
    return;
  }
  if (!form.acceptTerms) {
    errorMsg.value = "Vui lòng đồng ý với Điều khoản sử dụng.";
    return;
  }

  loading.value = true;
  try {
    await register(form);
    toast.success("Đăng ký thành công! Vui lòng đăng nhập.");
    router.push("/login");
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const loginWithFacebook = () => {
  window.location.href = authService.facebookLoginUrl();
};
</script>

<template>
  <div class="container py-5">
    <div class="mx-auto df-card p-4 p-md-5" style="max-width: 500px">
      <div class="text-center mb-4">
        <h3 class="fw-bold mb-1">Đăng ký tài khoản</h3>
        <p class="text-muted small mb-0">Tạo tài khoản DeskFlow để quản lý đơn hàng và tích điểm</p>
      </div>

      <div v-if="errorMsg" class="alert alert-danger small py-2">{{ errorMsg }}</div>

      <form @submit.prevent="submit">
        <div class="mb-3">
          <label class="form-label small fw-semibold">Họ và tên *</label>
          <input v-model="form.name" type="text" class="form-control" required minlength="2" />
        </div>

        <div class="mb-3">
          <label class="form-label small fw-semibold">Email *</label>
          <input v-model="form.email" type="email" class="form-control" required />
        </div>

        <div class="mb-3">
          <label class="form-label small fw-semibold">Số điện thoại</label>
          <input v-model="form.phone" type="tel" class="form-control" placeholder="09xxxxxxxx" />
        </div>

        <div class="mb-3">
          <label class="form-label small fw-semibold">Mật khẩu *</label>
          <div class="input-group">
            <input
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              class="form-control"
              required
              minlength="8"
            />
            <button type="button" class="btn btn-outline-secondary" @click="showPassword = !showPassword">
              {{ showPassword ? "Ẩn" : "Hiện" }}
            </button>
          </div>
          <small :class="form.password ? (passwordStrong ? 'text-success' : 'text-danger') : 'text-muted'">
            Tối thiểu 8 ký tự, gồm ít nhất 1 chữ cái và 1 chữ số.
          </small>
        </div>

        <div class="mb-3">
          <label class="form-label small fw-semibold">Xác nhận mật khẩu *</label>
          <input
            v-model="form.confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            class="form-control"
            required
          />
          <small v-if="form.confirmPassword && !passwordsMatch" class="text-danger">Mật khẩu xác nhận chưa khớp.</small>
        </div>

        <div class="form-check mb-3 small">
          <input id="acceptTerms" v-model="form.acceptTerms" type="checkbox" class="form-check-input" required />
          <label for="acceptTerms" class="form-check-label">
            Tôi đồng ý với <router-link to="/policy#terms">Điều khoản sử dụng</router-link> và <router-link to="/policy#privacy">Chính sách bảo mật</router-link>
          </label>
        </div>

        <button type="submit" class="btn df-btn-accent w-100 py-2 fw-semibold" :disabled="loading">
          {{ loading ? "Đang tạo tài khoản..." : "Đăng ký tài khoản" }}
        </button>
      </form>

      <div class="text-center text-muted small my-3">hoặc</div>

      <button
        type="button"
        class="btn w-100 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2 text-white"
        style="background-color: #1877f2; border-color: #1877f2"
        @click="loginWithFacebook"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
          <path d="M22.675 0h-21.35C.597 0 0 .597 0 1.325v21.351C0 23.403.597 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.597 1.323-1.324V1.325C24 .597 23.403 0 22.675 0z" />
        </svg>
        Đăng ký nhanh bằng Facebook
      </button>

      <div class="text-center mt-4 small">
        Đã có tài khoản? <router-link to="/login" class="fw-semibold text-decoration-none">Đăng nhập</router-link>
      </div>
    </div>
  </div>
</template>
