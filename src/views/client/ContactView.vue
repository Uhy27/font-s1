<script setup>
import { reactive, ref } from "vue";
import { contentService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useToast } from "@/composables/useToast.js";

const toast = useToast();
const sending = ref(false);
const submitted = ref(false);

const form = reactive({
  name: "",
  email: "",
  phone: "",
  subject: "Tư vấn sản phẩm",
  message: "",
});

const submit = async () => {
  sending.value = true;
  try {
    const { data } = await contentService.sendContact(form);
    toast.success(data.data?.message || "Gửi liên hệ thành công!");
    submitted.value = true;
    Object.assign(form, { name: "", email: "", phone: "", subject: "Tư vấn sản phẩm", message: "" });
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    sending.value = false;
  }
};
</script>

<template>
  <div class="container py-5">
    <div class="row g-4">
      <div class="col-lg-5">
        <h2 class="fw-bold mb-3">Liên hệ với DeskFlow</h2>
        <p class="text-muted">Đội ngũ tư vấn công thái học sẵn sàng hỗ trợ bạn chọn lựa giải pháp phù hợp nhất.</p>
        <div class="df-card p-4 small d-flex flex-column gap-2">
          <div><strong>Hotline:</strong> 1900 6868</div>
          <div><strong>Email:</strong> support@deskflow.vn</div>
          <div><strong>Showroom HCM:</strong> 123 Nguyễn Huệ, Quận 1</div>
          <div><strong>Showroom HN:</strong> 68 Trần Duy Hưng, Cầu Giấy</div>
        </div>
      </div>
      <div class="col-lg-7">
        <div class="df-card p-4">
          <div v-if="submitted" class="alert alert-success">
            Yêu cầu liên hệ của bạn đã được ghi nhận. Chúng tôi sẽ phản hồi trong vòng 24 giờ!
          </div>
          <form @submit.prevent="submit">
            <div class="row g-3">
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Họ tên *</label>
                <input v-model="form.name" type="text" class="form-control" required minlength="2" />
              </div>
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Email *</label>
                <input v-model="form.email" type="email" class="form-control" required />
              </div>
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Số điện thoại</label>
                <input v-model="form.phone" type="tel" class="form-control" />
              </div>
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Chủ đề</label>
                <input v-model="form.subject" type="text" class="form-control" />
              </div>
              <div class="col-12">
                <label class="form-label small fw-semibold">Nội dung *</label>
                <textarea v-model="form.message" rows="4" class="form-control" required minlength="10"></textarea>
              </div>
              <div class="col-12">
                <button type="submit" class="btn df-btn-accent px-4" :disabled="sending">
                  {{ sending ? "Đang gửi..." : "Gửi liên hệ" }}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>
