import express from "express";
import cors from "cors";
import { authRouter } from "./auth/routes.js";
import { requireAuth, requireRole } from "./auth/middleware.js";
import { resourceRouter } from "./resources.js";
import { ensureSeedEcommerce } from "./seed-ecommerce.js";
import { productsRouter } from "./routes/products.js";
import { categoriesRouter } from "./routes/categories.js";
import { cartRouter } from "./routes/cart.js";
import { wishlistRouter } from "./routes/wishlist.js";
import { vouchersRouter } from "./routes/vouchers.js";
import { ordersRouter } from "./routes/orders.js";
import { reviewsRouter } from "./routes/reviews.js";
import { rewardsRouter } from "./routes/rewards.js";
import { blogRouter } from "./routes/blog.js";
import { contentRouter } from "./routes/content.js";
import { customersRouter } from "./routes/customers.js";
import { adminRouter } from "./routes/admin.js";
import { paymentsRouter } from "./routes/payments.js";

const PORT = Number(process.env.PORT) || 3005;
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:5174,http://localhost:5175")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error("Thiếu JWT_SECRET (>= 32 ký tự). Tạo file server/.env theo server/.env.example");
    process.exit(1);
}

await ensureSeedEcommerce();

export const app = express();
app.use(
    cors({
        origin(origin, cb) {
            if (!origin || ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
                return cb(null, true);
            }
            return cb(null, false);
        },
        credentials: true,
    }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
    res.json({ success: true, data: { status: "ok", timestamp: new Date().toISOString() }, error: null });
});

app.use("/auth", authRouter);
app.use("/api/auth", authRouter);

app.get("/api/profile", requireAuth, (req, res) => {
    res.json({ success: true, data: { user: req.user }, error: null });
});

app.get("/api/admin/ping", requireAuth, requireRole("admin"), (_req, res) => {
    res.json({ success: true, data: { message: "Xin chào admin" }, error: null });
});

app.use("/api/products", productsRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/cart", cartRouter);
app.use("/api/wishlist", wishlistRouter);
app.use("/api/vouchers", vouchersRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/rewards", rewardsRouter);
app.use("/api/blog", blogRouter);
app.use("/api/content", contentRouter);
app.use("/api/customers", customersRouter);
app.use("/api/admin", adminRouter);
app.use("/api/payments", paymentsRouter);

// Giữ tương thích route cũ GET /products
app.use("/", resourceRouter);

app.use((_req, res) => {
    res.status(404).json({ success: false, data: null, error: "Không tìm thấy route" });
});

app.use((err, _req, res, _next) => {
    console.error("[server]", err);
    res.status(500).json({ success: false, data: null, error: "Lỗi server" });
});

if (process.argv[1] && process.argv[1].endsWith("index.js")) {
    app.listen(PORT, () => {
        console.log(`Server chạy tại http://localhost:${PORT}`);
    });
}
