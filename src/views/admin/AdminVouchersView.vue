<script setup>
import { onMounted, reactive, ref } from "vue";
import { adminService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { formatCurrency, formatDate } from "@/utils/format.js";
import { useToast } from "@/composables/useToast.js";
import LoadingState from "@/components/common/LoadingState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

const toast = useToast();
const isLoading = ref(true);
const saving = ref(false);
const vouchers = ref([]);
const q = ref("");
const statusFilter = ref("all");
const meta = ref({ page: 1, totalPages: 1, total: 0 });

const toLocalDateInput = (iso) => (iso ? String(iso).slice(0, 10) : "");

const form = reactive({
  id: null,
  code: "",
  name: "",
  description: "",
  discountType: "fixed",
  discountValue: 50000,
  minOrderAmount: 300000,
  maxDiscountAmount: "",
  startsAt: toLocalDateInput(new Date().toISOString()),
  endsAt: toLocalDateInput(new Date(Date.now() + 90 * 86400000).toISOString()),
  usageLimit: 100,
  perUserLimit: 1,
  isActive: true,
});

const loadVouchers = async (page = 1) => {
  isLoading.value = true;
  try {
    const { data } = await adminService.getAllVouchers({
      q: q.value || undefined,
      status: statusFilter.value,
      page,
      perPage: 10,
    });
    vouchers.value = data.data || [];
    meta.value = data.meta || { page: 1, totalPages: 1, total: vouchers.value.length };
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => loadVouchers(1));

const resetForm = () => {
  Object.assign(form, {
    id: null,
    code: "",
    name: "",
    description: "",
    discountType: "fixed",
    discountValue: 50000,
    minOrderAmount: 300000,
    maxDiscountAmount: "",
    startsAt: toLocalDateInput(new Date().toISOString()),
    endsAt: toLocalDateInput(new Date(Date.now() + 90 * 86400000).toISOString()),
    usageLimit: 100,
    perUserLimit: 1,
    isActive: true,
  });
};

const editVoucher = (v) => {
  Object.assign(form, {
    ...v,
    description: v.description || "",
    maxDiscountAmount: v.maxDiscountAmount ?? "",
    perUserLimit: v.perUserLimit ?? 1,
    startsAt: toLocalDateInput(v.startsAt),
    endsAt: toLocalDateInput(v.endsAt),
  });
};

const saveVoucher = async () => {
  saving.value = true;
  try {
    const payload = {
      ...form,
      maxDiscountAmount: form.maxDiscountAmount === "" ? null : Number(form.maxDiscountAmount),
      startsAt: form.startsAt ? `${form.startsAt}T00:00:00.000Z` : undefined,
      endsAt: form.endsAt ? `${form.endsAt}T23:59:59.999Z` : undefined,
    };
    if (form.id) {
      await adminService.updateVoucher(form.id, payload);
      toast.success("Đã cập nhật voucher.");
    } else {
      await adminService.createVoucher(payload);
      toast.success("Đã tạo voucher mới.");
    }
    resetForm();
    loadVouchers(meta.value.page);
  } catch (err) {
    toast.error(extractErrorMessage(err));
  } finally {
    saving.value = false;
  }
};

const toggleVoucher = async (v) => {
  try {
    await adminService.toggleVoucher(v.id);
    toast.success(`Đã ${v.isActive ? "vô hiệu hóa" : "kích hoạt"} mã ${v.code}.`);
    loadVouchers(meta.value.page);
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const deleteVoucher = async (v) => {
  if (!confirm(`Xóa voucher "${v.code}"?`)) return;
  try {
    await adminService.deleteVoucher(v.id);
    toast.success("Đã xóa voucher.");
    loadVouchers(meta.value.page);
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};
</script>

<template>
  <div>
    <h3 class="fw-bold mb-4">Quản lý Voucher &amp; Khuyến mãi</h3>
    <div class="row g-4">
      <div class="col-lg-4">
        <div class="df-card p-4">
          <h6 class="fw-bold mb-3">{{ form.id ? "Cập nhật voucher" : "Tạo voucher mới" }}</h6>
          <form @submit.prevent="saveVoucher">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Mã voucher *</label>
              <input v-model="form.code" type="text" class="form-control form-control-sm text-uppercase" :disabled="Boolean(form.id)" required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Tên chương trình *</label>
              <input v-model="form.name" type="text" class="form-control form-control-sm" required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Mô tả</label>
              <textarea v-model="form.description" rows="2" class="form-control form-control-sm"></textarea>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Loại giảm</label>
                <select v-model="form.discountType" class="form-select form-select-sm">
                  <option value="fixed">Số tiền cố định</option>
                  <option value="percent">Phần trăm (%)</option>
                </select>
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Giá trị giảm *</label>
                <input v-model.number="form.discountValue" type="number" min="1" class="form-control form-control-sm" required />
              </div>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Đơn tối thiểu</label>
                <input v-model.number="form.minOrderAmount" type="number" min="0" class="form-control form-control-sm" />
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Giảm tối đa</label>
                <input v-model.number="form.maxDiscountAmount" type="number" min="0" class="form-control form-control-sm" />
              </div>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Ngày bắt đầu</label>
                <input v-model="form.startsAt" type="date" class="form-control form-control-sm" required />
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Ngày kết thúc</label>
                <input v-model="form.endsAt" type="date" class="form-control form-control-sm" required />
              </div>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Tổng lượt dùng</label>
                <input v-model.number="form.usageLimit" type="number" min="1" class="form-control form-control-sm" />
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Lượt / User</label>
                <input v-model.number="form.perUserLimit" type="number" min="0" class="form-control form-control-sm" />
              </div>
            </div>
            <div class="form-check mb-3">
              <input id="vActive" v-model="form.isActive" type="checkbox" class="form-check-input" />
              <label for="vActive" class="form-check-label small">Kích hoạt</label>
            </div>
            <div class="d-flex gap-2">
              <button type="submit" class="btn btn-sm df-btn-accent flex-grow-1" :disabled="saving">
                {{ saving ? "Đang lưu..." : form.id ? "Cập nhật" : "Tạo mã" }}
              </button>
              <button v-if="form.id" type="button" class="btn btn-sm btn-outline-secondary" @click="resetForm">Hủy</button>
            </div>
          </form>
        </div>
      </div>

      <div class="col-lg-8">
        <div class="df-card p-3 mb-3">
          <div class="row g-2">
            <div class="col-md-6">
              <input v-model="q" type="search" class="form-control form-control-sm" placeholder="Tìm theo mã hoặc tên..." @keyup.enter="loadVouchers(1)" />
            </div>
            <div class="col-md-4">
              <select v-model="statusFilter" class="form-select form-select-sm" @change="loadVouchers(1)">
                <option value="all">Tất cả trạng thái</option>
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Đã khóa</option>
                <option value="expired">Đã hết hạn</option>
                <option value="upcoming">Sắp diễn ra</option>
              </select>
            </div>
            <div class="col-md-2">
              <button type="button" class="btn btn-dark btn-sm w-100" @click="loadVouchers(1)">Lọc</button>
            </div>
          </div>
        </div>

        <LoadingState v-if="isLoading" text="Đang tải voucher..." />
        <div v-else class="df-card overflow-hidden">
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Mã</th>
                  <th>Chương trình</th>
                  <th>Giá trị</th>
                  <th>Lượt dùng</th>
                  <th>Hiệu lực</th>
                  <th>Trạng thái</th>
                  <th class="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="v in vouchers" :key="v.id">
                  <td class="fw-bold small">{{ v.code }}</td>
                  <td class="small">
                    <div>{{ v.name }}</div>
                    <small v-if="v.description" class="text-muted">{{ v.description }}</small>
                  </td>
                  <td class="small">
                    {{ v.discountType === "percent" ? `${v.discountValue}%` : formatCurrency(v.discountValue) }}
                  </td>
                  <td class="small">{{ v.usedCount }} / {{ v.usageLimit }}</td>
                  <td class="small text-muted">{{ formatDate(v.startsAt) }} - {{ formatDate(v.endsAt) }}</td>
                  <td>
                    <span class="badge" :class="v.isActive ? 'text-bg-success' : 'text-bg-secondary'">
                      {{ v.isActive ? "Hoạt động" : "Tạm khóa" }}
                    </span>
                  </td>
                  <td class="text-end text-nowrap">
                    <button type="button" class="btn btn-sm btn-outline-secondary me-1" @click="toggleVoucher(v)">
                      {{ v.isActive ? "Khóa" : "Mở" }}
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-dark me-1" @click="editVoucher(v)">Sửa</button>
                    <button type="button" class="btn btn-sm btn-outline-danger" @click="deleteVoucher(v)">Xóa</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <PaginationBar :page="meta.page" :total-pages="meta.totalPages" @update:page="loadVouchers" />
      </div>
    </div>
  </div>
</template>
