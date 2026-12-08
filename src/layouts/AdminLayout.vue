<script setup>
import { useRouter } from "vue-router";
import { useAuth } from "@/composables/useAuth.js";
import { useToast } from "@/composables/useToast.js";

const router = useRouter();
const { user, clearSession } = useAuth();
const toast = useToast();

const logout = () => {
  clearSession();
  toast.info("Đã đăng xuất khỏi trang quản trị.");
  router.push("/admin/login");
};
</script>

<template>
  <div class="d-flex min-vh-100 bg-light">
    <!-- Sidebar -->
    <aside class="bg-dark text-white d-none d-lg-flex flex-column p-3" style="width: 250px; flex-shrink: 0">
      <router-link to="/admin" class="text-white text-decoration-none fw-bold fs-4 mb-4">
        Desk<span style="color: var(--df-accent)">Flow</span> <small class="fs-6 text-white-50">Admin</small>
      </router-link>

      <ul class="nav nav-pills flex-column gap-1 mb-auto small">
        <li class="nav-item">
          <router-link to="/admin" exact-active-class="active" class="nav-link text-white">Dashboard</router-link>
        </li>
        <li class="nav-item">
          <router-link to="/admin/statistics" active-class="active" class="nav-link text-white">Thống kê sản phẩm</router-link>
        </li>
        <li class="nav-item">
          <router-link to="/admin/products" active-class="active" class="nav-link text-white">Sản phẩm</router-link>
        </li>
        <li class="nav-item">
          <router-link to="/admin/categories" active-class="active" class="nav-link text-white">Danh mục</router-link>
        </li>
        <li class="nav-item">
          <router-link to="/admin/orders" active-class="active" class="nav-link text-white">Đơn hàng</router-link>
        </li>
        <li class="nav-item">
          <router-link to="/admin/customers" active-class="active" class="nav-link text-white">Khách hàng</router-link>
        </li>
        <li class="nav-item">
          <router-link to="/admin/vouchers" active-class="active" class="nav-link text-white">Voucher</router-link>
        </li>
      </ul>

      <div class="pt-3 border-top border-secondary small">
        <div class="fw-semibold mb-2">{{ user?.name || "Admin" }}</div>
        <div class="d-flex gap-2">
          <router-link to="/" class="btn btn-sm btn-outline-light flex-grow-1">Về Shop</router-link>
          <button type="button" class="btn btn-sm btn-outline-danger" @click="logout">Thoát</button>
        </div>
      </div>
    </aside>

    <!-- Main -->
    <div class="flex-grow-1 d-flex flex-column overflow-x-hidden">
      <header class="bg-white border-bottom px-4 py-2 d-flex justify-content-between align-items-center d-lg-none">
        <router-link to="/admin" class="fw-bold text-dark text-decoration-none">DeskFlow Admin</router-link>
        <div class="d-flex gap-2">
          <router-link to="/admin/statistics" class="btn btn-sm btn-outline-dark">Thống kê</router-link>
          <router-link to="/admin/products" class="btn btn-sm btn-outline-dark">SP</router-link>
          <router-link to="/admin/orders" class="btn btn-sm btn-outline-dark">Đơn</router-link>
          <button type="button" class="btn btn-sm btn-outline-danger" @click="logout">Thoát</button>
        </div>
      </header>
      <main class="p-4 flex-grow-1">
        <router-view />
      </main>
    </div>
  </div>
</template>
