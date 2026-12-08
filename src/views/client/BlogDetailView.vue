<script setup>
import { onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { contentService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatDate } from "@/utils/format.js";
import { useAuth } from "@/composables/useAuth.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const route = useRoute();
const { isAuthenticated } = useAuth();
const toast = useToast();

const isLoading = ref(true);
const errorMsg = ref("");
const post = ref(null);
const commentText = ref("");
const sending = ref(false);

const loadPost = async (slug) => {
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const { data } = await contentService.getBlogDetail(slug);
    post.value = data.data;
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => loadPost(route.params.slug));
watch(() => route.params.slug, (s) => {
  if (s) loadPost(s);
});

const submitComment = async () => {
  if (!isAuthenticated.value) {
    toast.warning("Vui lòng đăng nhập để bình luận.");
    return;
  }
  sending.value = true;
  try {
    const { data } = await contentService.addBlogComment(post.value.slug, commentText.value);
    if (!Array.isArray(post.value.comments)) post.value.comments = [];
    post.value.comments.unshift(data.data);
    commentText.value = "";
    toast.success("Đã gửi bình luận!");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    sending.value = false;
  }
};
</script>

<template>
  <div class="container py-4">
    <LoadingState v-if="isLoading" text="Đang tải bài viết..." />
    <div v-else-if="errorMsg" class="alert alert-danger">{{ errorMsg }}</div>
    <article v-else-if="post" class="mx-auto" style="max-width: 820px">
      <router-link to="/blog" class="btn btn-sm btn-outline-secondary mb-3">← Danh sách bài viết</router-link>
      <div class="small text-muted mb-2">{{ post.category }} • {{ post.author }} • {{ formatDate(post.publishedAt) }}</div>
      <h1 class="fw-bold mb-3">{{ post.title }}</h1>
      <img :src="post.coverImage" :alt="post.title" class="img-fluid rounded-4 mb-4 w-100 object-fit-cover" style="max-height: 400px" />
      <div class="fs-6 lh-lg mb-5" v-html="post.content"></div>

      <!-- Comments -->
      <section class="df-card p-4 mb-5">
        <h5 class="fw-bold mb-3">Bình luận ({{ post.comments?.length || 0 }})</h5>
        <form class="mb-4" @submit.prevent="submitComment">
          <textarea v-model="commentText" rows="2" class="form-control mb-2" placeholder="Viết bình luận của bạn..." required></textarea>
          <button type="submit" class="btn btn-sm btn-dark" :disabled="sending">Gửi bình luận</button>
        </form>
        <div v-if="!post.comments || post.comments.length === 0" class="small text-muted">Chưa có bình luận nào.</div>
        <div v-else class="d-flex flex-column gap-2">
          <div v-for="c in post.comments" :key="c.id" class="p-2 bg-light rounded small">
            <div class="d-flex justify-content-between">
              <strong>{{ c.authorName }}</strong>
              <span class="text-muted">{{ formatDate(c.createdAt, true) }}</span>
            </div>
            <div>{{ c.content }}</div>
          </div>
        </div>
      </section>

      <!-- Related -->
      <section v-if="post.related && post.related.length > 0">
        <h5 class="fw-bold mb-3">Bài viết liên quan</h5>
        <div class="row g-3">
          <div v-for="rel in post.related" :key="rel.id" class="col-md-4">
            <router-link :to="`/blog/${rel.slug}`" class="df-card p-3 text-decoration-none text-dark d-block h-100">
              <div class="fw-bold small mb-1">{{ rel.title }}</div>
              <small class="text-muted">{{ formatDate(rel.publishedAt) }}</small>
            </router-link>
          </div>
        </div>
      </section>
    </article>
  </div>
</template>
