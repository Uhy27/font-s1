<script setup>
import { onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { authService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useAuth } from "@/composables/useAuth.js";
import { useCart } from "@/composables/useCart.js";
import { useWishlist } from "@/composables/useWishlist.js";
import { useToast } from "@/composables/useToast.js";

const route = useRoute();
const router = useRouter();
const { login } = useAuth();
const { syncAfterLogin } = useCart();
const { fetchWishlist } = useWishlist();
const toast = useToast();

const form = reactive({ email: "", password: "", rememberMe: true });
const showPassword = ref(false);
const loading = ref(false);
const errorMsg = ref("");

onMounted(() => {
  if (typeof route.query.oauth_error === "string" && route.query.oauth_error) {
    errorMsg.value = route.query.oauth_error;
  }
});

const handleLogin = async () => {
  errorMsg.value = "";
  loading.value = true;
  try {
    const loggedInUser = await login(form);
    await Promise.all([syncAfterLogin(), fetchWishlist()]);
    toast.success("Đăng nhập thành công!");
    if (typeof route.query.redirect === "string" && route.query.redirect) {
      router.push(route.query.redirect);
    } else if (loggedInUser.role === "admin") {
      router.push("/admin");
    } else {
      router.push("/account");
    }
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
    <div class="mx-auto df-card p-4 p-md-5" style="max-width: 460px">
      <div class="text-center mb-4">
        <h3 class="fw-bold mb-1">Đăng nhập</h3>
        <p class="text-muted small mb-0">Chào mừng bạn quay lại với DeskFlow</p>
      </div>

      <div v-if="errorMsg" class="alert alert-danger small py-2">{{ errorMsg }}</div>

      <form @submit.prevent="handleLogin">
        <div class="mb-3">
          <label class="form-label small fw-semibold">Email</label>
          <input v-model="form.email" type="email" class="form-control" placeholder="you@example.com" required />
        </div>

        <div class="mb-3">
          <label class="form-label small fw-semibold">Mật khẩu</label>
          <div class="input-group">
            <input
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              class="form-control"
              placeholder="Nhập mật khẩu"
              required
              minlength="6"
            />
            <button
              type="button"
              class="btn btn-outline-secondary"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? "Ẩn" : "Hiện" }}
            </button>
          </div>
        </div>

        <div class="d-flex justify-content-between align-items-center mb-3 small">
          <div class="form-check">
            <input id="rememberMe" v-model="form.rememberMe" type="checkbox" class="form-check-input" />
            <label for="rememberMe" class="form-check-label">Ghi nhớ đăng nhập</label>
          </div>
          <router-link to="/forgot-password" class="text-decoration-none">Quên mật khẩu?</router-link>
        </div>

        <button type="submit" class="btn df-btn-accent w-100 py-2 fw-semibold" :disabled="loading">
          {{ loading ? "Đang đăng nhập..." : "Đăng nhập" }}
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
        Đăng nhập bằng Facebook
      </button>

      <div class="text-center mt-4 small">
        Chưa có tài khoản?
        <router-link to="/register" class="fw-semibold text-decoration-none">Đăng ký ngay</router-link>
      </div>

      <div class="mt-3 p-2 bg-light rounded small text-muted text-center">
        Tài khoản mẫu: <code>user@example.com</code> / <code>user123</code>
      </div>
    </div>
  </div>
</template>
