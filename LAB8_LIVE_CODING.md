# HƯỚNG DẪN LIVE CODING 15 PHÚT – LAB 8 (2.0 ĐIỂM)

Bộ tài liệu chuẩn bị cho 4 đề Live Coding có thể bốc thăm.

---

## BÀI 1: CỘNG VAT 8% VÀO TỔNG TIỀN

1. **Đề bài:** Tính thuế VAT 8% trên tổng tiền hàng (`selectedSubtotal`) và hiển thị riêng Tiền hàng, VAT (8%), Tổng thanh toán mà không làm thay đổi state gốc.
2. **Phân tích yêu cầu:** Tạo Getter `vatAmount` trong Pinia Cart Store (hoặc `computed` trong `CartView.vue` / `CheckoutView.vue`), VAT = `Math.round(selectedSubtotal * 0.08)`, Tổng thanh toán = `selectedSubtotal - discountAmount + vatAmount`.
3. **File cần chỉnh sửa:** `src/stores/cart.js`, `src/views/client/CartView.vue` (hoặc `CheckoutView.vue`).
4. **Prompt ngắn gọi AI:**
   > "Trong `src/stores/cart.js`, thêm getter `vatAmount` = 8% của `selectedSubtotal` và `totalWithVat` = `estimatedTotal + vatAmount`, không sửa state gốc. Hiển thị thêm dòng VAT (8%) trong `CartView.vue`."
5. **Code hoàn chỉnh (trong `src/stores/cart.js` phần `getters`):**
   ```js
   vatAmount() {
       return Math.round(this.selectedSubtotal * 0.08);
   },
   totalWithVat() {
       return this.estimatedTotal + this.vatAmount;
   },
   ```
6. **Giải thích:** Getter trong Pinia hoạt động như `computed`, tự động tính lại khi `selectedSubtotal` hoặc `discountAmount` đổi mà không sửa mảng `items`.
7. **Vị trí dán code:**
   - Trong `src/stores/cart.js`: dán 2 getter vào cuối object `getters`.
   - Trong `src/views/client/CartView.vue`: thêm dòng hiển thị `formatCurrency(cartStore.vatAmount)` ngay dưới dòng giảm giá voucher.
8. **Cách chạy & kiểm thử:** Mở `http://localhost:5173/cart`, thêm sản phẩm 1.000.000₫, tăng/giảm số lượng.
9. **Kết quả mong đợi:** Hiện rõ Tiền hàng `1.000.000 ₫`, VAT (8%) `80.000 ₫`, Tổng thanh toán `1.080.000 ₫`.

---

## BÀI 2: ẨN/HIỆN NÚT THEO QUYỀN (ADMIN / CUSTOMER)

1. **Đề bài:** Chỉ tài khoản `admin` mới thấy nút **"Trang Quản Trị"** hoặc nút thao tác quản lý; tài khoản `customer` (`user`) không thấy và cũng bị Backend chặn nếu gọi API trực tiếp.
2. **Phân tích yêu cầu:** Đọc `isAdmin` từ `useAuthStore()` ở Frontend để `v-if="isAdmin"`, đồng thời đảm bảo Backend route có `requireAuth, requireRole("admin")`.
3. **File cần chỉnh sửa:** `src/layouts/ClientLayout.vue` (hoặc `src/views/ProductDetail.vue`), `server/routes/products.js`.
4. **Prompt ngắn gọi AI:**
   > "Dùng `isAdmin` từ `useAuth()` để chỉ hiển thị nút 'Sửa sản phẩm' cho role `admin` trong `ProductDetail.vue`, kiểm tra lại middleware `requireRole('admin')` ở backend."
5. **Code hoàn chỉnh:**
   ```vue
   <router-link
     v-if="isAdmin"
     :to="`/admin/products/${product.id}/edit`"
     class="btn btn-outline-primary btn-sm"
   >
     Quản lý sản phẩm
   </router-link>
   ```
6. **Giải thích:** `isAdmin` là `computed(() => user.value?.role === "admin")`. Ở Backend, `productsRouter.put("/:id", requireAuth, requireRole("admin"), ...)` trả về `403` nếu customer gửi API giả mạo.
7. **Vị trí dán code:** Dán cạnh cụm nút mua hàng trong `src/views/ProductDetail.vue` (nhớ destructure `const { isAuthenticated, isAdmin } = useAuth();`).
8. **Cách chạy & kiểm thử:** Đăng nhập `user@example.com` (không thấy nút) → đăng xuất → đăng nhập `admin@example.com` (thấy nút và bấm vào `/admin/products/:id/edit` được).
9. **Kết quả mong đợi:** Ẩn hoàn toàn với Customer, hiển thị & hoạt động đúng với Admin.

---

## BÀI 3: ĐỔI MÀU HOẶC DẠNG BIỂU ĐỒ DOANH THU

1. **Đề bài:** Cho phép Admin chuyển đổi giữa biểu đồ **Bar / Line / Doughnut** và đổi màu sắc biểu đồ doanh thu từ dữ liệu API thật.
2. **Phân tích yêu cầu:** Dùng `vue-chartjs` (`Bar`, `Line`, `Doughnut`) render theo biến `chartType` và `chartColor` truyền vào `chartData`.
3. **File cần chỉnh sửa:** `src/views/admin/AdminDashboardView.vue`.
4. **Prompt ngắn gọi AI:**
   > "Trong `AdminDashboardView.vue`, thêm select đổi `chartType` (bar/line/doughnut) và `chartColor` cho biểu đồ doanh thu Chart.js đang lấy dữ liệu từ `/api/admin/stats`."
5. **Code hoàn chỉnh:** Đã tích hợp sẵn trong `src/views/admin/AdminDashboardView.vue` (biến `chartType`, `chartColor`, `chartData` computed).
6. **Giải thích:** Khi đổi `chartColor` hoặc `chartType`, `computed` `chartData` tự động cập nhật `backgroundColor` & `borderColor`, Vue render component biểu đồ tương ứng với dữ liệu thật từ `stats.revenueByDay` / `stats.revenueByMonth`.
7. **Vị trí dán code:** Khu vực `<select v-model="chartType">` và `<select v-model="chartColor">` trong `src/views/admin/AdminDashboardView.vue`.
8. **Cách chạy & kiểm thử:** Đăng nhập `/admin/login` → vào `/admin` → chọn lần lượt Bar / Line / Doughnut và các màu khác nhau.
9. **Kết quả mong đợi:** Biểu đồ đổi dạng & màu mượt mà, tooltip vẫn hiển thị chính xác doanh thu VNĐ từ API.

---

## BÀI 4: VALIDATION CHO FORM

1. **Đề bài:** Kiểm tra bắt buộc, Email, Số điện thoại Việt Nam, Mật khẩu; hiển thị thông báo lỗi ngay dưới từng ô nhập và không gọi API khi dữ liệu sai.
2. **Phân tích yêu cầu:** Tạo object `errors = reactive({})` và hàm `validateForm()` kiểm tra từng trường trước khi gọi API.
3. **File cần chỉnh sửa:** `src/views/client/RegisterView.vue` (hoặc `CheckoutView.vue`).
4. **Prompt ngắn gọi AI:**
   > "Thêm `errors` theo từng trường (name, email, phone, password, confirmPassword) và hàm `validateForm()` trong `RegisterView.vue`, hiển thị lỗi màu đỏ dưới mỗi input và chặn gọi API nếu có lỗi."
5. **Code hoàn chỉnh:**
   ```js
   const errors = reactive({});
   const validateForm = () => {
       Object.keys(errors).forEach((k) => delete errors[k]);
       if (form.name.trim().length < 2) errors.name = "Họ tên tối thiểu 2 ký tự.";
       if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = "Email không đúng định dạng.";
       if (form.phone && !/^(0|\+84)[0-9]{8,11}$/.test(form.phone.trim())) errors.phone = "Số điện thoại không hợp lệ.";
       if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(form.password)) errors.password = "Mật khẩu >= 8 ký tự, gồm chữ và số.";
       if (form.password !== form.confirmPassword) errors.confirmPassword = "Mật khẩu xác nhận không khớp.";
       return Object.keys(errors).length === 0;
   };
   ```
6. **Giải thích:** Gọi `if (!validateForm()) return;` ở đầu hàm `submit()` để ngăn request HTTP gửi lên server khi input không hợp lệ.
7. **Vị trí dán code:** Trong `<script setup>` của `RegisterView.vue` và thêm `<div v-if="errors.email" class="text-danger small mt-1">{{ errors.email }}</div>` dưới mỗi `<input>`.
8. **Cách chạy & kiểm thử:** Vào `/register`, bỏ trống hoặc nhập sai email/SĐT/mật khẩu, bấm Đăng ký.
9. **Kết quả mong đợi:** Lỗi hiện ngay dưới từng ô sai, tab Network không phát sinh request `POST /api/auth/register`.
