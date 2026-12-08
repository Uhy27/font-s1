<script setup>
import { onMounted, ref } from "vue";
import { contentService } from "@/services/apiServices.js";
import LoadingState from "@/components/common/LoadingState.vue";

const isLoading = ref(true);
const about = ref(null);

onMounted(async () => {
  try {
    const { data } = await contentService.getAbout();
    about.value = data.data;
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <div class="container py-5">
    <LoadingState v-if="isLoading" />
    <template v-else-if="about">
      <div class="row align-items-center g-4 mb-5">
        <div class="col-lg-6">
          <h1 class="fw-bold mb-3">{{ about.brandName }}</h1>
          <h5 class="text-muted mb-3">{{ about.tagline }}</h5>
          <p class="lh-lg">{{ about.story }}</p>
        </div>
        <div class="col-lg-6">
          <img src="https://picsum.photos/seed/about-deskflow/800/480" alt="DeskFlow Showroom" class="img-fluid rounded-4 shadow" />
        </div>
      </div>

      <div class="row g-3 mb-5">
        <div v-for="m in about.metrics" :key="m.label" class="col-6 col-md-3">
          <div class="df-card p-4 text-center">
            <div class="fs-3 fw-bold" style="color: var(--df-accent)">{{ m.value }}</div>
            <div class="small text-muted">{{ m.label }}</div>
          </div>
        </div>
      </div>

      <h4 class="fw-bold mb-3">Hệ thống Showroom</h4>
      <div class="row g-3">
        <div v-for="s in about.showrooms" :key="s.city" class="col-md-6">
          <div class="df-card p-4">
            <h6 class="fw-bold">{{ s.city }}</h6>
            <div class="small text-muted">Địa chỉ: {{ s.address }}</div>
            <div class="small text-muted">Hotline: {{ s.phone }}</div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
