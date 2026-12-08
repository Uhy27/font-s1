<script setup>
import { onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { catalogService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import ProductCard from "@/components/common/ProductCard.vue";
import LoadingState from "@/components/common/LoadingState.vue";
import EmptyState from "@/components/common/EmptyState.vue";

const route = useRoute();
const router = useRouter();
const HISTORY_KEY = "df_search_history";

const keyword = ref(String(route.query.q || ""));
const results = ref([]);
const isLoading = ref(false);
const errorMsg = ref("");
const history = ref(
  (() => {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    } catch {
      return [];
    }
  })(),
);

const suggestions = ["Bàn nâng hạ", "Ghế công thái học", "Bàn phím cơ", "Arm màn hình", "Chuột", "Balo"];
let timer = null;

const saveHistory = (term) => {
  const clean = term.trim();
  if (!clean) return;
  const next = [clean, ...history.value.filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
  history.value = next;
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
};

const runSearch = async (term) => {
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const { data } = await catalogService.getProducts({ q: term.trim() || undefined, perPage: 24 });
    results.value = data.data || [];
    if (term.trim()) saveHistory(term);
  } catch (err) {
    errorMsg.value = extractErrorMessage(err);
  } finally {
    isLoading.value = false;
  }
};

watch(keyword, (val) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    router.replace({ path: "/search", query: val.trim() ? { q: val.trim() } : {} });
    runSearch(val);
  }, 350);
});

onMounted(() => runSearch(keyword.value));

const pickTerm = (term) => {
  keyword.value = term;
};

const clearHistory = () => {
  history.value = [];
  localStorage.removeItem(HISTORY_KEY);
};
</script>

<template>
  <div class="container py-4">
    <h2 class="fw-bold mb-3">Tìm kiếm sản phẩm</h2>
    <div class="df-card p-3 mb-4">
      <input
        v-model="keyword"
        type="search"
        class="form-control form-control-lg"
        placeholder="Tìm theo tên sản phẩm, mã SKU hoặc danh mục..."
      />

      <div class="mt-3 d-flex flex-wrap gap-2 align-items-center">
        <small class="text-muted fw-semibold">Gợi ý:</small>
        <button
          v-for="s in suggestions"
          :key="s"
          type="button"
          class="btn btn-sm btn-outline-secondary rounded-pill"
          @click="pickTerm(s)"
        >
          {{ s }}
        </button>
      </div>

      <div v-if="history.length > 0" class="mt-2 d-flex flex-wrap gap-2 align-items-center">
        <small class="text-muted fw-semibold">Tìm gần đây:</small>
        <button
          v-for="h in history"
          :key="h"
          type="button"
          class="btn btn-sm btn-light border rounded-pill"
          @click="pickTerm(h)"
        >
          {{ h }}
        </button>
        <button type="button" class="btn btn-link btn-sm text-danger p-0 ms-1" @click="clearHistory">Xóa lịch sử</button>
      </div>
    </div>

    <LoadingState v-if="isLoading" text="Đang tìm kiếm sản phẩm..." />
    <div v-else-if="errorMsg" class="alert alert-danger">{{ errorMsg }}</div>
    <EmptyState
      v-else-if="results.length === 0"
      icon="🔎"
      title="Không tìm thấy sản phẩm nào"
      :description="`Không có kết quả cho từ khóa '${keyword}'. Hãy thử từ khóa khác.`"
      action-label="Xem tất cả sản phẩm"
      action-to="/collection"
    />
    <div v-else>
      <p class="text-muted small mb-3">
        Hiển thị <strong>{{ results.length }}</strong> sản phẩm phù hợp
      </p>
      <div class="row g-4">
        <div v-for="p in results" :key="p.id" class="col-12 col-sm-6 col-lg-3">
          <ProductCard :product="p" />
        </div>
      </div>
    </div>
  </div>
</template>
