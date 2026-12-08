<script setup>
import { onMounted, reactive, ref } from "vue";
import { adminService, catalogService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const toast = useToast();
const isLoading = ref(true);
const categories = ref([]);
const form = reactive({ id: null, name: "", slug: "", description: "", image: "", isFeatured: false });

const loadCategories = async () => {
  isLoading.value = true;
  try {
    const { data } = await catalogService.getCategories();
    categories.value = data.data || [];
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadCategories);

const resetForm = () => {
  Object.assign(form, { id: null, name: "", slug: "", description: "", image: "", isFeatured: false });
};

const editCategory = (c) => {
  Object.assign(form, { ...c });
};

const saveCategory = async () => {
  try {
    if (form.id) {
      await adminService.updateCategory(form.id, form);
      toast.success("Đã cập nhật danh mục.");
    } else {
      await adminService.createCategory(form);
      toast.success("Đã tạo danh mục mới.");
    }
    resetForm();
    loadCategories();
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const deleteCategory = async (c) => {
  if (!confirm(`Xóa danh mục "${c.name}"?`)) return;
  try {
    await adminService.deleteCategory(c.id);
    toast.success("Đã xóa danh mục.");
    loadCategories();
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};
</script>

<template>
  <div>
    <h3 class="fw-bold mb-4">Quản lý danh mục</h3>
    <div class="row g-4">
      <div class="col-lg-4">
        <div class="df-card p-4">
          <h6 class="fw-bold mb-3">{{ form.id ? "Cập nhật danh mục" : "Thêm danh mục mới" }}</h6>
          <form @submit.prevent="saveCategory">
            <div class="mb-3">
              <label class="form-label small fw-semibold">Tên danh mục *</label>
              <input v-model="form.name" type="text" class="form-control form-control-sm" required />
            </div>
            <div class="mb-3">
              <label class="form-label small fw-semibold">Slug (tự tạo nếu để trống)</label>
              <input v-model="form.slug" type="text" class="form-control form-control-sm" />
            </div>
            <div class="mb-3">
              <label class="form-label small fw-semibold">Mô tả</label>
              <textarea v-model="form.description" rows="2" class="form-control form-control-sm"></textarea>
            </div>
            <div class="mb-3">
              <label class="form-label small fw-semibold">URL ảnh</label>
              <input v-model="form.image" type="url" class="form-control form-control-sm" />
            </div>
            <div class="form-check mb-3">
              <input id="catFeat" v-model="form.isFeatured" type="checkbox" class="form-check-input" />
              <label for="catFeat" class="form-check-label small">Danh mục nổi bật</label>
            </div>
            <div class="d-flex gap-2">
              <button type="submit" class="btn btn-sm df-btn-accent flex-grow-1">{{ form.id ? "Cập nhật" : "Thêm mới" }}</button>
              <button v-if="form.id" type="button" class="btn btn-sm btn-outline-secondary" @click="resetForm">Hủy</button>
            </div>
          </form>
        </div>
      </div>

      <div class="col-lg-8">
        <LoadingState v-if="isLoading" text="Đang tải danh mục..." />
        <div v-else class="df-card overflow-hidden">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th>Danh mục</th>
                <th>Slug</th>
                <th class="text-center">Số SP</th>
                <th class="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in categories" :key="c.id">
                <td class="fw-bold small">{{ c.name }}</td>
                <td class="small text-muted">{{ c.slug }}</td>
                <td class="text-center"><span class="badge text-bg-light border text-dark">{{ c.productCount }}</span></td>
                <td class="text-end">
                  <button type="button" class="btn btn-sm btn-outline-dark me-1" @click="editCategory(c)">Sửa</button>
                  <button type="button" class="btn btn-sm btn-outline-danger" @click="deleteCategory(c)">Xóa</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
