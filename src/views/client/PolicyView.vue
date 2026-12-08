<script setup>
import { onMounted, ref } from "vue";
import { contentService } from "@/services/apiServices.js";
import LoadingState from "@/components/common/LoadingState.vue";

const isLoading = ref(true);
const policies = ref([]);

onMounted(async () => {
  try {
    const { data } = await contentService.getPolicies();
    policies.value = data.data || [];
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <div class="container py-5">
    <h2 class="fw-bold mb-4">Chính sách &amp; Điều khoản</h2>
    <LoadingState v-if="isLoading" />
    <div v-else class="d-flex flex-column gap-4">
      <section v-for="p in policies" :key="p.slug" :id="p.slug" class="df-card p-4">
        <h4 class="fw-bold mb-3">{{ p.title }}</h4>
        <div class="text-secondary" v-html="p.content"></div>
      </section>
    </div>
  </div>
</template>
