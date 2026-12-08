<script setup>
import { computed, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { authService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useToast } from "@/composables/useToast.js";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const form = reactive({
  email: String(route.query.email || ""),
  resetToken: String(route.query.resetToken || ""),
  newPassword: "",
  confirmPassword: "",
});
const showPassword = ref(false);
const loading = ref(false);
const errorMsg = ref("");

const passwordStrong = computed(() => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(form.newPassword));

const submit = async () => {
  errorMsg.value = "";
  if (!passwordStrong.value) {
    errorMsg.value = "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ cái và chữ số.";
    return;
  }
  if (form.newPassword !== form.confirmPassword) {
    errorMsg.value = "Mật khẩu xác nhận không khớp.";
    return;
  }
  loading.value = true;
  try {
    const { data } = await authService.resetPassword(form);
    toast.success(data.data?.message || "Đặt lại mật khẩu thành công!");
    router.push("/login");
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
      <h3 class="fw-bold mb-2">Đặt lại mật khẩu mới</h3>
      <p class="text-muted small mb-4">Nhập mật khẩu mới cho tài khoản <strong>{{ form.email }}</strong>.</p>

      <div v-if="errorMsg" class="alert alert-danger small py-2">{{ errorMsg }}</div>

      <form @submit.prevent="submit">
        <div class="mb-3">
          <label class="form-label small fw-semibold">Mật khẩu mới *</label>
          <div class="input-group">
            <input
              v-model="form.newPassword"
              :type="showPassword ? 'text' : 'password'"
              class="form-control"
              required
              minlength="8"
            />
            <button type="button" class="btn btn-outline-secondary" @click="showPassword = !showPassword">
              {{ showPassword ? "Ẩn" : "Hiện" }}
            </button>
          </div>
          <small :class="form.newPassword ? (passwordStrong ? 'text-success' : 'text-danger') : 'text-muted'">
            Tối thiểu 8 ký tự, gồm cả chữ cái và chữ số.
          </small>
        </div>

        <div class="mb-3">
          <label class="form-label small fw-semibold">Xác nhận mật khẩu mới *</label>
          <input
            v-model="form.confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            class="form-control"
            required
          />
        </div>

        <button type="submit" class="btn df-btn-accent w-100 py-2 fw-semibold" :disabled="loading">
          {{ loading ? "Đang cập nhật..." : "Cập nhật mật khẩu" }}
        </button>
      </form>
    </div>
  </div>
</template>
