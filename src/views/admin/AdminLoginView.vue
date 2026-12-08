<script setup>
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuth } from "@/composables/useAuth.js";
import { extractErrorMessage } from "@/services/http.js";
import { useToast } from "@/composables/useToast.js";

const router = useRouter();
const { login, clearSession } = useAuth();
const toast = useToast();

const form = reactive({ email: "", password: "" });
const loading = ref(false);

const submit = async () => {
  loading.value = true;
  try {
    const user = await login(form);
    if (user.role !== "admin") {
      clearSession();
      toast.error("Tài khoản này không có quyền quản trị viên.");
      return;
    }
    toast.success("Đăng nhập quản trị thành công!");
    router.push("/admin");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="min-vh-100 d-flex align-items-center justify-content-center bg-dark p-3">
    <div class="df-card p-4 p-md-5" style="max-width: 420px; width: 100%">
      <h3 class="fw-bold mb-1">DeskFlow <span style="color: var(--df-accent)">Admin</span></h3>
      <p class="text-muted small mb-4">Đăng nhập bằng tài khoản quản trị viên</p>
      <form @submit.prevent="submit">
        <div class="mb-3">
          <label class="form-label small fw-semibold">Email quản trị</label>
          <input v-model="form.email" type="email" class="form-control" required />
        </div>
        <div class="mb-3">
          <label class="form-label small fw-semibold">Mật khẩu</label>
          <input v-model="form.password" type="password" class="form-control" required minlength="6" />
        </div>
        <button type="submit" class="btn df-btn-accent w-100 py-2 fw-semibold" :disabled="loading">
          {{ loading ? "Đang xác thực..." : "Đăng nhập Admin" }}
        </button>
      </form>
      <div class="mt-3 p-2 bg-light rounded small text-muted">
        Admin mẫu: <code>admin@example.com</code> / <code>admin123</code>
      </div>
      <div class="text-center mt-3">
        <router-link to="/" class="small text-decoration-none">← Quay lại trang bán hàng</router-link>
      </div>
    </div>
  </div>
</template>
