# TÀI LIỆU ÔN VẤN ĐÁP LAB 8 (2.0 ĐIỂM)

Tài liệu tổng hợp giải thích chi tiết, code thực tế từ dự án và sơ đồ luồng xử lý cho 2 nhóm câu hỏi vấn đáp Lab 8.

---

## CÂU HỎI 1: AXIOS INTERCEPTOR & ROUTE GUARD (1.0 ĐIỂM)

### A. Axios Interceptor (`src/services/http.js`)

1. **Axios là gì?**
   Thư viện HTTP Client dựa trên Promise dùng trong trình duyệt và Node.js để gửi request RESTful (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) và tự động parse JSON.
2. **Interceptor là gì?**
   Là "bộ đón chặn" (middleware phía client) chạy **trước khi request được gửi đi** (`interceptors.request`) hoặc **sau khi nhận response / lỗi** (`interceptors.response`).
3. **Request Interceptor hoạt động khi nào & Token lấy từ đâu?**
   Chạy tự động mỗi khi gọi `http.get/post/...`. Token được lấy từ `getStoredToken()` (`localStorage.getItem("ff_auth_token") || sessionStorage.getItem("ff_auth_token")`) và gắn vào header `Authorization: Bearer <token>` để Backend (`requireAuth`) xác thực người dùng mà không cần truyền tay ở từng API.
4. **Response Interceptor xử lý lỗi & Token hết hạn ra sao?**
   - **401 Unauthorized (token hết hạn/sai):** Nếu đang có token, xóa sạch `ff_auth_token` & `ff_auth_user` khỏi storage và phát `window.dispatchEvent(new CustomEvent("auth:expired"))` để `App.vue` reset Pinia Auth Store và chuyển về `/login`. Không tự retry vô hạn nên **không tạo vòng lặp request**.
   - **403 / 404 / 500:** Gắn `error.friendlyMessage` dễ hiểu để UI hiển thị Toast lỗi.

```js
// Trích src/services/http.js
http.interceptors.request.use((config) => {
    const token = getStoredToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
```

```mermaid
flowchart LR
    A[Component gọi API] --> B[Request Interceptor]
    B -->|Gắn Bearer Token| C[Express Backend]
    C -->|200 OK| D[Trả dữ liệu về Component]
    C -->|401 Hết hạn| E[Response Interceptor]
    E -->|Xóa token + emit auth:expired| F[AuthStore clearSession + Về /login]
```

### B. Route Guard (`src/router.js`)

1. **Navigation Guard & `beforeEach`:** Là hook của Vue Router chạy **trước khi** hoàn tất chuyển route.
2. **Bảo vệ `/checkout`, `/my-orders`, `/admin`:**
   - Kiểm tra `useAuthStore().isAuthenticated` và `useAuthStore().isAdmin`.
   - Nếu route có `meta: { requiresAuth: true }` mà chưa đăng nhập → chuyển hướng về `/login?redirect=<to.fullPath>`.
   - Nếu route có `meta: { requiresAdmin: true }` mà chưa đăng nhập hoặc không phải `role === "admin"` → chuyển hướng về `/admin/login?redirect=<to.fullPath>`.
3. **Phân biệt Xác thực (Authentication) & Phân quyền (Authorization):**
   - **Xác thực (`requiresAuth`):** Trả lời *"Bạn là ai?"* (kiểm tra JWT hợp lệ, đã đăng nhập).
   - **Phân quyền (`requiresAdmin` / `requireRole("admin")`):** Trả lời *"Bạn được làm gì?"* (kiểm tra `role` ở cả Frontend Route Guard và Backend Middleware).

---

## CÂU HỎI 2: PINIA CART STORE & HÀM GỬI ĐƠN HÀNG (1.0 ĐIỂM)

### A. Pinia Cart Store (`src/stores/cart.js`)

1. **Pinia & Store là gì?**
   Pinia là thư viện quản lý state chính thức của Vue 3. Store là nơi tập trung dữ liệu dùng chung giữa nhiều component (Header, CartView, CheckoutView, ProductCard).
2. **Phân biệt State – Getter – Action:**
   - **State:** Dữ liệu gốc (`items`, `appliedVoucher`, `isLoading`).
   - **Getter:** Dữ liệu tính toán tự động từ State (cached như `computed`): `totalCount`, `selectedSubtotal`, `discountAmount`, `estimatedTotal`.
   - **Action:** Hàm chứa logic nghiệp vụ/async làm thay đổi State (`addToCart`, `updateQuantity`, `removeItem`, `clearAllCart`).
3. **Tại sao dùng Getter tính tổng tiền?**
   Tránh lặp lại công thức `unitPrice × quantity` ở nhiều trang; khi `quantity` thay đổi, Header, Cart và Checkout tự cập nhật đồng bộ.
4. **Vì sao F5 không mất dữ liệu & Header lấy số lượng từ đâu?**
   - Mỗi action thay đổi giỏ hàng đều gọi `this.persistLocal()` lưu vào `localStorage` (và đồng bộ `/api/cart` khi đã đăng nhập); khi khởi tạo `state()`, store đọc lại từ `localStorage`.
   - Header (`ClientLayout.vue`) đọc trực tiếp `totalCount` từ `useCart()` (bọc `useCartStore()`).

### B. Hàm gửi đơn hàng Checkout (`CheckoutView.vue` → `POST /api/orders`)

```mermaid
flowchart TD
    U[Người dùng nhấn Xác nhận đặt hàng] --> V[Validate Form & Cart khác rỗng]
    V --> API[POST /api/orders + idempotencyKey]
    API --> BE[Backend: lấy giá & tồn kho thật từ DB]
    BE -->|Thiếu hàng / Lỗi| ERR[Trả 400 -> Frontend giữ giỏ, hiện Toast lỗi]
    BE -->|Hợp lệ| SAVE[Trừ tồn kho + Lưu Order + Xóa Cart DB]
    SAVE --> OK[Trả 201 -> Frontend clearOrderedItems + Chuyển /order-success]
```

- **Frontend gửi:** Thông tin người nhận (`customerName`, `customerEmail`, `customerPhone`, `address`, `city`, `ward`, `note`), `shippingMethod`, `paymentMethod`, `voucherCode`, `idempotencyKey`, và mảng `items` gồm `{ productId, variantId, quantity }` (**không gửi giá/tổng tiền để tin cậy**).
- **Vì sao phải kiểm tra giá & tồn kho ở Backend?** Vì người dùng có thể sửa payload/JavaScript trên trình duyệt; Backend luôn tính lại giá từ `products` trong `db.json` và kiểm tra `quantity <= ton_kho` trước khi trừ kho.
- **Khi thành công:** Gọi `clearOrderedItems()` xóa sản phẩm đã đặt khỏi Pinia Cart Store, hiển thị Toast thành công và chuyển sang `/order-success/:id`.
- **Khi thất bại:** Không xóa giỏ hàng, hiển thị thông báo lỗi từ Backend qua Toast.
