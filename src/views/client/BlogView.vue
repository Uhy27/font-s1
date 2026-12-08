<script setup>
import { onMounted, ref } from "vue";
import { contentService } from "@/services/apiServices.js";
import { formatDate } from "@/utils/format.js";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";

const isLoading = ref(true);
const posts = ref([]);
const categories = ref([]);
const selectedCat = ref("all");
const q = ref("");

const loadBlogs = async () => {
  isLoading.value = true;
  try {
    const { data } = await contentService.getBlogs({ category: selectedCat.value, q: q.value || undefined });
    posts.value = data.data || [];
    categories.value = data.meta?.categories || [];
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadBlogs);
</script>

<template>
  <div class="container py-4">
    <h2 class="fw-bold mb-2">Blog &amp; Kiến thức Setup</h2>
    <p class="text-muted mb-4">Chia sẻ kinh nghiệm chọn ghế công thái học, bàn nâng hạ và tối ưu không gian làm việc.</p>

    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
      <div class="d-flex gap-2 flex-wrap">
        <button
          type="button"
          class="btn btn-sm"
          :class="selectedCat === 'all' ? 'btn-dark' : 'btn-outline-secondary'"
          @click="selectedCat = 'all'; loadBlogs()"
        >
          Tất cả
        </button>
        <button
          v-for="c in categories"
          :key="c"
          type="button"
          class="btn btn-sm"
          :class="selectedCat === c ? 'btn-dark' : 'btn-outline-secondary'"
          @click="selectedCat = c; loadBlogs()"
        >
          {{ c }}
        </button>
      </div>
      <div class="input-group input-group-sm" style="max-width: 280px">
        <input v-model="q" type="search" class="form-control" placeholder="Tìm bài viết..." @keyup.enter="loadBlogs" />
        <button type="button" class="btn btn-dark" @click="loadBlogs">Tìm</button>
      </div>
    </div>

    <LoadingState v-if="isLoading" text="Đang tải bài viết..." />
    <EmptyState
      v-else-if="posts.length === 0"
      icon="📰"
      title="Không tìm thấy bài viết"
      description="Hãy thử tìm với từ khóa hoặc danh mục khác."
      action-label="Xem tất cả"
      @action="selectedCat = 'all'; q = ''; loadBlogs()"
    />
    <div v-else class="row g-4">
      <div v-for="post in posts" :key="post.id" class="col-md-4">
        <router-link :to="`/blog/${post.slug}`" class="df-card df-card-hover text-decoration-none text-dark d-flex flex-column h-100 overflow-hidden">
          <img :src="post.coverImage" :alt="post.title" class="w-100 object-fit-cover" style="height: 200px" />
          <div class="p-3 d-flex flex-column flex-grow-1">
            <small class="text-muted mb-1">{{ post.category }} • {{ formatDate(post.publishedAt) }}</small>
            <h5 class="fw-bold mb-2">{{ post.title }}</h5>
            <p class="text-muted small mb-0 df-line-clamp-2">{{ post.excerpt }}</p>
          </div>
        </router-link>
      </div>
    </div>
  </div>
</template>
