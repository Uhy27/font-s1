<script setup>
import { onMounted, reactive, ref } from "vue";
import { authService } from "@/services/apiServices.js";
import { extractErrorMessage } from "@/services/http.js";
import { useAuth } from "@/composables/useAuth.js";
import { useToast } from "@/composables/useToast.js";

const { user, refreshUser } = useAuth();
const toast = useToast();

const activeTab = ref("profile"); // profile | addresses | password
const addresses = ref([]);
const profileForm = reactive({ name: user.value?.name || "", phone: user.value?.phone || "" });
const passForm = reactive({ currentPassword: "", newPassword: "", confirmPassword: "" });
const addrForm = reactive({
  id: null,
  label: "Nhà riêng",
  recipientName: "",
  recipientPhone: "",
  address: "",
  city: "TP. Hồ Chí Minh",
  ward: "",
  isDefault: false,
});

const loadAccount = async () => {
  const u = await refreshUser();
  if (u) {
    profileForm.name = u.name || "";
    profileForm.phone = u.phone || "";
    addresses.value = u.addresses || [];
  }
};

onMounted(loadAccount);

const saveProfile = async () => {
  try {
    await authService.updateProfile(profileForm);
    await refreshUser();
    toast.success("Cập nhật hồ sơ thành công!");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const savePassword = async () => {
  try {
    await authService.changePassword(passForm);
    toast.success("Đổi mật khẩu thành công!");
    passForm.currentPassword = "";
    passForm.newPassword = "";
    passForm.confirmPassword = "";
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const resetAddrForm = () => {
  Object.assign(addrForm, {
    id: null,
    label: "Nhà riêng",
    recipientName: "",
    recipientPhone: "",
    address: "",
    city: "TP. Hồ Chí Minh",
    ward: "",
    isDefault: false,
  });
};

const editAddr = (a) => {
  Object.assign(addrForm, a);
};

const saveAddress = async () => {
  try {
    if (addrForm.id) {
      const { data } = await authService.updateAddress(addrForm.id, addrForm);
      addresses.value = data.data || [];
      toast.success("Đã cập nhật địa chỉ!");
    } else {
      const { data } = await authService.addAddress(addrForm);
      addresses.value = data.data || [];
      toast.success("Đã thêm địa chỉ mới!");
    }
    resetAddrForm();
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const setDefault = async (id) => {
  try {
    const { data } = await authService.setDefaultAddress(id);
    addresses.value = data.data || [];
    toast.success("Đã đặt làm địa chỉ mặc định.");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};

const removeAddress = async (id) => {
  if (!confirm("Xóa địa chỉ này?")) return;
  try {
    const { data } = await authService.deleteAddress(id);
    addresses.value = data.data || [];
    toast.info("Đã xóa địa chỉ.");
  } catch (err) {
    toast.error(extractErrorMessage(err));
  }
};
</script>

<template>
  <div class="container py-4">
    <div class="row g-4">
      <!-- Sidebar -->
      <aside class="col-lg-3">
        <div class="df-card p-3">
          <div class="pb-3 mb-3 border-bottom">
            <h6 class="fw-bold mb-0">{{ user?.name }}</h6>
            <small class="text-muted">{{ user?.email }}</small>
            <div class="mt-2">
              <span class="badge text-bg-warning">Hạng {{ user?.tier || "Bronze" }} • {{ user?.points || 0 }} điểm</span>
            </div>
          </div>
          <div class="list-group list-group-flush small">
            <button type="button" class="list-group-item list-group-item-action" :class="{ active: activeTab === 'profile' }" @click="activeTab = 'profile'">
              Thông tin cá nhân
            </button>
            <button type="button" class="list-group-item list-group-item-action" :class="{ active: activeTab === 'addresses' }" @click="activeTab = 'addresses'">
              Sổ địa chỉ ({{ addresses.length }})
            </button>
            <button type="button" class="list-group-item list-group-item-action" :class="{ active: activeTab === 'password' }" @click="activeTab = 'password'">
              Đổi mật khẩu
            </button>
            <router-link to="/account/orders" class="list-group-item list-group-item-action">Lịch sử đơn hàng</router-link>
            <router-link to="/wishlist" class="list-group-item list-group-item-action">Sản phẩm yêu thích</router-link>
            <router-link to="/rewards" class="list-group-item list-group-item-action">Điểm thưởng &amp; Đổi quà</router-link>
          </div>
        </div>
      </aside>

      <!-- Main content -->
      <div class="col-lg-9">
        <div v-if="activeTab === 'profile'" class="df-card p-4">
          <h5 class="fw-bold mb-3">Thông tin cá nhân</h5>
          <form class="row g-3" @submit.prevent="saveProfile">
            <div class="col-md-6">
              <label class="form-label small fw-semibold">Họ tên</label>
              <input v-model="profileForm.name" type="text" class="form-control" required />
            </div>
            <div class="col-md-6">
              <label class="form-label small fw-semibold">Số điện thoại</label>
              <input v-model="profileForm.phone" type="tel" class="form-control" />
            </div>
            <div class="col-12">
              <label class="form-label small fw-semibold">Email</label>
              <input :value="user?.email" type="email" class="form-control" disabled />
            </div>
            <div class="col-12">
              <button type="submit" class="btn df-btn-accent px-4">Lưu thay đổi</button>
            </div>
          </form>
        </div>

        <div v-else-if="activeTab === 'addresses'" class="df-card p-4">
          <h5 class="fw-bold mb-3">Quản lý sổ địa chỉ</h5>

          <div v-if="addresses.length > 0" class="row g-3 mb-4">
            <div v-for="a in addresses" :key="a.id" class="col-md-6">
              <div class="p-3 border rounded-3 h-100" :class="a.isDefault ? 'border-dark bg-light' : ''">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <strong>{{ a.label }}</strong>
                  <span v-if="a.isDefault" class="badge text-bg-dark">Mặc định</span>
                </div>
                <div class="small">{{ a.recipientName }} • {{ a.recipientPhone }}</div>
                <div class="small text-muted mb-2">{{ a.address }}, {{ a.ward ? a.ward + ", " : "" }}{{ a.city }}</div>
                <div class="d-flex gap-2">
                  <button v-if="!a.isDefault" type="button" class="btn btn-sm btn-outline-dark" @click="setDefault(a.id)">
                    Đặt mặc định
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-secondary" @click="editAddr(a)">Sửa</button>
                  <button type="button" class="btn btn-sm btn-outline-danger" @click="removeAddress(a.id)">Xóa</button>
                </div>
              </div>
            </div>
          </div>

          <h6 class="fw-bold mb-3">{{ addrForm.id ? "Cập nhật địa chỉ" : "Thêm địa chỉ mới" }}</h6>
          <form class="row g-3" @submit.prevent="saveAddress">
            <div class="col-md-4">
              <input v-model="addrForm.label" type="text" class="form-control form-control-sm" placeholder="Nhãn (Nhà, Công ty)" required />
            </div>
            <div class="col-md-4">
              <input v-model="addrForm.recipientName" type="text" class="form-control form-control-sm" placeholder="Tên người nhận *" required />
            </div>
            <div class="col-md-4">
              <input v-model="addrForm.recipientPhone" type="tel" class="form-control form-control-sm" placeholder="SĐT *" required />
            </div>
            <div class="col-md-4">
              <input v-model="addrForm.city" type="text" class="form-control form-control-sm" placeholder="Tỉnh/Thành phố *" required />
            </div>
            <div class="col-md-4">
              <input v-model="addrForm.ward" type="text" class="form-control form-control-sm" placeholder="Phường/Xã" />
            </div>
            <div class="col-md-4">
              <input v-model="addrForm.address" type="text" class="form-control form-control-sm" placeholder="Số nhà, đường *" required />
            </div>
            <div class="col-12 d-flex justify-content-between align-items-center">
              <div class="form-check">
                <input id="addrDefault" v-model="addrForm.isDefault" type="checkbox" class="form-check-input" />
                <label for="addrDefault" class="form-check-label small">Đặt làm địa chỉ mặc định</label>
              </div>
              <div class="d-flex gap-2">
                <button v-if="addrForm.id" type="button" class="btn btn-sm btn-outline-secondary" @click="resetAddrForm">Hủy</button>
                <button type="submit" class="btn btn-sm btn-dark">{{ addrForm.id ? "Cập nhật" : "Thêm địa chỉ" }}</button>
              </div>
            </div>
          </form>
        </div>

        <div v-else class="df-card p-4">
          <h5 class="fw-bold mb-3">Đổi mật khẩu</h5>
          <form class="row g-3" style="max-width: 460px" @submit.prevent="savePassword">
            <div class="col-12">
              <label class="form-label small fw-semibold">Mật khẩu hiện tại</label>
              <input v-model="passForm.currentPassword" type="password" class="form-control" required />
            </div>
            <div class="col-12">
              <label class="form-label small fw-semibold">Mật khẩu mới</label>
              <input v-model="passForm.newPassword" type="password" class="form-control" required minlength="6" />
            </div>
            <div class="col-12">
              <label class="form-label small fw-semibold">Xác nhận mật khẩu mới</label>
              <input v-model="passForm.confirmPassword" type="password" class="form-control" required minlength="6" />
            </div>
            <div class="col-12">
              <button type="submit" class="btn df-btn-accent px-4">Cập nhật mật khẩu</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>
