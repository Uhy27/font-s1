<script setup>
import { computed, reactive, ref, watch } from "vue";

const props = defineProps({
  submitting: { type: Boolean, default: false },
  defaultUserName: { type: String, default: "" },
});

const emit = defineEmits(["submit"]);

const MAX_COMMENT_LENGTH = 500;
const MIN_COMMENT_LENGTH = 5;

const ratingLabels = {
  1: "1 sao - Rất tệ",
  2: "2 sao - Chưa hài lòng",
  3: "3 sao - Bình thường",
  4: "4 sao - Hài lòng",
  5: "5 sao - Tuyệt vời",
};

const form = reactive({
  userName: props.defaultUserName || "",
  rating: 5,
  comment: "",
});

const hoverRating = ref(0);
const errors = reactive({
  userName: "",
  rating: "",
  comment: "",
});

watch(
  () => props.defaultUserName,
  (val) => {
    if (val && !form.userName) form.userName = val;
  },
);

const activeRating = computed(() => hoverRating.value || form.rating);

const validate = () => {
  errors.userName = "";
  errors.rating = "";
  errors.comment = "";

  const name = form.userName.trim();
  const comment = form.comment.trim();

  if (!name) {
    errors.userName = "Vui lòng nhập tên của bạn.";
  } else if (name.length < 2) {
    errors.userName = "Tên người đánh giá phải có ít nhất 2 ký tự.";
  }

  if (!form.rating || form.rating < 1 || form.rating > 5) {
    errors.rating = "Vui lòng chọn số sao từ 1 đến 5.";
  }

  if (!comment) {
    errors.comment = "Vui lòng nhập nội dung nhận xét.";
  } else if (comment.length < MIN_COMMENT_LENGTH) {
    errors.comment = `Nội dung nhận xét phải có ít nhất ${MIN_COMMENT_LENGTH} ký tự.`;
  } else if (comment.length > MAX_COMMENT_LENGTH) {
    errors.comment = `Nội dung nhận xét không được vượt quá ${MAX_COMMENT_LENGTH} ký tự.`;
  }

  return !errors.userName && !errors.rating && !errors.comment;
};

const resetForm = () => {
  form.rating = 5;
  form.comment = "";
  hoverRating.value = 0;
  errors.userName = "";
  errors.rating = "";
  errors.comment = "";
  if (!props.defaultUserName) {
    form.userName = "";
  }
};

const handleSubmit = () => {
  if (props.submitting) return;
  if (!validate()) return;
  emit("submit", {
    userName: form.userName.trim(),
    rating: form.rating,
    comment: form.comment.trim(),
    resetForm,
  });
};
</script>

<template>
  <div class="df-card p-4">
    <h5 class="fw-bold mb-3">Viết đánh giá của bạn</h5>

    <form novalidate @submit.prevent="handleSubmit">
      <!-- Tên người đánh giá -->
      <div class="mb-3">
        <label class="form-label small fw-semibold" for="review-user-name">
          Tên người đánh giá <span class="text-danger">*</span>
        </label>
        <input
          id="review-user-name"
          v-model="form.userName"
          type="text"
          class="form-control form-control-sm"
          :class="{ 'is-invalid': errors.userName }"
          placeholder="Nhập họ tên của bạn"
          maxlength="80"
          @input="errors.userName = ''"
        />
        <div v-if="errors.userName" class="invalid-feedback">{{ errors.userName }}</div>
      </div>

      <!-- Chọn sao -->
      <div class="mb-3">
        <label class="form-label small fw-semibold d-block">
          Đánh giá sao <span class="text-danger">*</span>
        </label>
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <div class="star-picker" @mouseleave="hoverRating = 0">
            <button
              v-for="star in 5"
              :key="star"
              type="button"
              class="star-btn"
              :class="{ active: star <= activeRating }"
              :aria-label="`Chọn ${star} sao`"
              @mouseenter="hoverRating = star"
              @click="form.rating = star; errors.rating = ''"
            >
              ★
            </button>
          </div>
          <span class="small fw-medium text-warning-emphasis">{{ ratingLabels[activeRating] }}</span>
        </div>
        <div v-if="errors.rating" class="text-danger small mt-1">{{ errors.rating }}</div>
      </div>

      <!-- Nội dung nhận xét -->
      <div class="mb-3">
        <div class="d-flex justify-content-between align-items-center">
          <label class="form-label small fw-semibold mb-1" for="review-comment">
            Nhận xét <span class="text-danger">*</span>
          </label>
          <small :class="form.comment.length > MAX_COMMENT_LENGTH ? 'text-danger' : 'text-muted'">
            {{ form.comment.length }}/{{ MAX_COMMENT_LENGTH }}
          </small>
        </div>
        <textarea
          id="review-comment"
          v-model="form.comment"
          rows="4"
          class="form-control form-control-sm"
          :class="{ 'is-invalid': errors.comment }"
          placeholder="Chia sẻ trải nghiệm thực tế của bạn về sản phẩm..."
          @input="errors.comment = ''"
        ></textarea>
        <div v-if="errors.comment" class="invalid-feedback">{{ errors.comment }}</div>
      </div>

      <button type="submit" class="btn btn-dark btn-sm px-4" :disabled="submitting">
        <span v-if="submitting" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
        {{ submitting ? "Đang gửi đánh giá..." : "Gửi đánh giá" }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.star-picker {
  display: inline-flex;
  gap: 2px;
}

.star-btn {
  border: none;
  background: transparent;
  padding: 0 2px;
  font-size: 1.6rem;
  line-height: 1;
  color: #d4d4d8;
  cursor: pointer;
  transition: transform 0.12s ease, color 0.12s ease;
}

.star-btn:hover {
  transform: scale(1.12);
}

.star-btn.active {
  color: #f59e0b;
}
</style>
