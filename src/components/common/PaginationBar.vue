<script setup>
import { computed } from "vue";

const props = defineProps({
  page: { type: Number, required: true },
  totalPages: { type: Number, required: true },
});

const emit = defineEmits(["update:page"]);

const pages = computed(() => {
  const total = Math.max(1, props.totalPages);
  const current = props.page;
  const list = [];
  const start = Math.max(1, current - 2);
  const end = Math.min(total, current + 2);
  for (let i = start; i <= end; i += 1) list.push(i);
  return list;
});

const go = (target) => {
  if (target < 1 || target > props.totalPages || target === props.page) return;
  emit("update:page", target);
};
</script>

<template>
  <nav v-if="totalPages > 1" aria-label="Phân trang" class="mt-4 d-flex justify-content-center">
    <ul class="pagination mb-0">
      <li class="page-item" :class="{ disabled: page <= 1 }">
        <button class="page-link" type="button" @click="go(page - 1)">Trước</button>
      </li>
      <li v-for="p in pages" :key="p" class="page-item" :class="{ active: p === page }">
        <button class="page-link" type="button" @click="go(p)">{{ p }}</button>
      </li>
      <li class="page-item" :class="{ disabled: page >= totalPages }">
        <button class="page-link" type="button" @click="go(page + 1)">Sau</button>
      </li>
    </ul>
  </nav>
</template>
