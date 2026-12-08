<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { adminService, catalogService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isEdit = computed(() => Boolean(route.params.id));
const isLoading = ref(false);
const saving = ref(false);
const categories = ref([]);

const form = reactive({
  id: "",
  sku: "",
  ten: "",
  brand: "DeskFlow",
  categorySlug: "ban-lam-viec",
  gia: 0,
  salePrice: "",
  ton_kho: 10,
  hinh_anh: "",
  imagesText: "",
  mo_ta: "",
  isFeatured: false,
  isNew: true,
  isBestseller: false,
});

onMounted(async () => {
  try {
    const { data } = await catalogService.getCategories();
    categories.value = data.data || [];
  } catch {
    categories.value = [];
  }

  if (isEdit.value) {
    isLoading.value = true;
    try {
      const { data } = await catalogService.getProduct(route.params.id);
      const p = data.data;
      Object.assign(form, {
        id: p.id,
        sku: p.sku || "",
        ten: p.ten || "",
        brand: p.brand || "DeskFlow",
        categorySlug: p.categorySlug || "ban-lam-viec",
        gia: Number(p.gia || 0),
        salePrice: p.salePrice ?? "",
        ton_kho: Number(p.ton_kho || 0),
        hinh_anh: p.hinh_anh || "",
        imagesText: Array.isArray(p.images) ? p.images.join("\n") : p.hinh_anh || "",
        mo_ta: p.mo_ta || "",
        isFeatured: Boolean(p.isFeatured),
        isNew: Boolean(p.isNew),
        isBestseller: Boolean(p.isBestseller),
      });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      isLoading.value = false;
    }
  }
});

const submit = async () => {
  saving.value = true;
  try {
    const images = form.imagesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      id: form.id || undefined,
      sku: form.sku || undefined,
      ten: form.ten,
      brand: form.brand,
      categorySlug: form.categorySlug,
      gia: Number(form.gia),
      salePrice: form.salePrice === "" || form.salePrice === null ? null : Number(form.salePrice),
      ton_kho: Number(form.ton_kho),
      hinh_anh: form.hinh_anh || images[0] || undefined,
      images: images.length > 0 ? images : form.hinh_anh ? [form.hinh_anh] : undefined,
      mo_ta: form.mo_ta,
      isFeatured: form.isFeatured,
      isNew: form.isNew,
      isBestseller: form.isBestseller,
    };

    if (isEdit.value) {
      await adminService.updateProduct(route.params.id, payload);
      toast.success("Cập nhật sản phẩm thành công!");
    } else {
      await adminService.createProduct(payload);
      toast.success("Thêm sản phẩm mới thành công!");
    }
    router.push("/admin/products");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div>
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h3 class="fw-bold mb-0">{{ isEdit ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới" }}</h3>
      <router-link to="/admin/products" class="btn btn-sm btn-outline-secondary">← Quay lại</router-link>
    </div>

    <LoadingState v-if="isLoading" text="Đang tải dữ liệu sản phẩm..." />
    <form v-else class="df-card p-4" @submit.prevent="submit">
      <div class="row g-3">
        <div class="col-md-4">
          <label class="form-label small fw-semibold">Mã sản phẩm (tự động nếu trống)</label>
          <input v-model="form.id" type="text" class="form-control" :disabled="isEdit" />
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold">SKU</label>
          <input v-model="form.sku" type="text" class="form-control" />
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold">Thương hiệu</label>
          <input v-model="form.brand" type="text" class="form-control" />
        </div>
        <div class="col-md-8">
          <label class="form-label small fw-semibold">Tên sản phẩm *</label>
          <input v-model="form.ten" type="text" class="form-control" required minlength="2" />
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold">Danh mục *</label>
          <select v-model="form.categorySlug" class="form-select">
            <option v-for="c in categories" :key="c.id" :value="c.slug">{{ c.name }}</option>
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold">Giá gốc (VNĐ) *</label>
          <input v-model.number="form.gia" type="number" min="0" step="1000" class="form-control" required />
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold">Giá khuyến mãi (VNĐ)</label>
          <input v-model="form.salePrice" type="number" min="0" step="1000" class="form-control" placeholder="Để trống nếu không giảm" />
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold">Tồn kho *</label>
          <input v-model.number="form.ton_kho" type="number" min="0" class="form-control" required />
        </div>
        <div class="col-12">
          <label class="form-label small fw-semibold">URL ảnh đại diện</label>
          <input v-model="form.hinh_anh" type="url" class="form-control" placeholder="https://..." />
        </div>
        <div class="col-12">
          <label class="form-label small fw-semibold">Danh sách ảnh gallery (mỗi URL một dòng)</label>
          <textarea v-model="form.imagesText" rows="3" class="form-control"></textarea>
        </div>
        <div class="col-12">
          <label class="form-label small fw-semibold">Mô tả chi tiết</label>
          <textarea v-model="form.mo_ta" rows="4" class="form-control"></textarea>
        </div>
        <div class="col-12 d-flex gap-4">
          <div class="form-check">
            <input id="chkFeat" v-model="form.isFeatured" type="checkbox" class="form-check-input" />
            <label for="chkFeat" class="form-check-label small">Nổi bật</label>
          </div>
          <div class="form-check">
            <input id="chkNew" v-model="form.isNew" type="checkbox" class="form-check-input" />
            <label for="chkNew" class="form-check-label small">Mới</label>
          </div>
          <div class="form-check">
            <input id="chkBest" v-model="form.isBestseller" type="checkbox" class="form-check-input" />
            <label for="chkBest" class="form-check-label small">Bán chạy</label>
          </div>
        </div>
        <div class="col-12 mt-3">
          <button type="submit" class="btn df-btn-accent px-4" :disabled="saving">
            {{ saving ? "Đang lưu..." : isEdit ? "Cập nhật sản phẩm" : "Tạo sản phẩm" }}
          </button>
        </div>
      </div>
    </form>
  </div>
</template>
