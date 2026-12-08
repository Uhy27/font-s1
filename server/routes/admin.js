import { Router } from "express";
import { requireAuth, requireRole } from "../auth/middleware.js";
import { getCollection } from "../repositories/dataStore.js";
import { ok, paginateArray } from "../utils/response.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("admin"));

adminRouter.get("/stats", (req, res) => {
    const allOrders = getCollection("orders");
    const products = getCollection("products");
    const users = getCollection("users");

    const from = String(req.query.from || "").trim();
    const to = String(req.query.to || "").trim();

    const orders = allOrders.filter((o) => {
        const day = String(o.createdAt || "").slice(0, 10);
        if (from && day < from) return false;
        if (to && day > to) return false;
        return true;
    });

    // Nguyên tắc: không tính doanh thu từ đơn hàng đã hủy (Cancelled)
    const nonCancelled = orders.filter((o) => o.status !== "Cancelled");
    const totalRevenue = nonCancelled.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const pendingOrders = orders.filter((o) => o.status === "Pending").length;
    const completedOrders = orders.filter((o) => o.status === "Delivered").length;
    const processingOrders = orders.filter((o) => ["Confirmed", "Processing", "Shipping"].includes(o.status)).length;
    const lowStockProducts = products.filter((p) => Number(p.ton_kho || 0) <= 10);

    const statusCounts = {
        Pending: 0,
        Confirmed: 0,
        Processing: 0,
        Shipping: 0,
        Delivered: 0,
        Cancelled: 0,
    };
    orders.forEach((o) => {
        if (statusCounts[o.status] !== undefined) statusCounts[o.status] += 1;
    });

    // Doanh thu theo ngày (7 ngày gần nhất hoặc theo khoảng lọc)
    const revenueByDay = [];
    for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(Date.now() - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
        const dayTotal = nonCancelled
            .filter((o) => String(o.createdAt || "").startsWith(key))
            .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
        revenueByDay.push({ date: key, label, revenue: dayTotal });
    }

    // Doanh thu theo tháng (6 tháng gần nhất)
    const revenueByMonth = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
        const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
        const label = `T${m.getMonth() + 1}/${m.getFullYear()}`;
        const monthTotal = nonCancelled
            .filter((o) => String(o.createdAt || "").startsWith(ym))
            .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
        revenueByMonth.push({ month: ym, label, revenue: monthTotal });
    }

    return ok(res, {
        totalRevenue,
        totalOrders: orders.length,
        completedOrders,
        processingOrders,
        pendingOrders,
        totalCustomers: users.filter((u) => u.role !== "admin").length,
        totalProducts: products.length,
        lowStockCount: lowStockProducts.length,
        lowStockProducts: lowStockProducts.slice(0, 5),
        statusCounts,
        revenueByDay,
        revenueByMonth,
        recentOrders: orders.slice(0, 6),
    });
});

adminRouter.get("/orders", (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase();
    const status = String(req.query.status || "").trim();
    const paymentMethod = String(req.query.paymentMethod || "").trim();
    const from = String(req.query.from || "").trim();
    const to = String(req.query.to || "").trim();
    const page = req.query.page || "1";
    const perPage = req.query.perPage || "15";

    let list = getCollection("orders");
    if (status && status !== "all") {
        list = list.filter((o) => o.status === status);
    }
    if (paymentMethod && paymentMethod !== "all") {
        list = list.filter((o) => o.paymentMethod === paymentMethod);
    }
    if (from) {
        list = list.filter((o) => String(o.createdAt || "").slice(0, 10) >= from);
    }
    if (to) {
        list = list.filter((o) => String(o.createdAt || "").slice(0, 10) <= to);
    }
    if (q) {
        list = list.filter((o) => `${o.orderCode} ${o.customerName} ${o.customerPhone} ${o.customerEmail}`.toLowerCase().includes(q));
    }
    const { items, meta } = paginateArray(list, page, perPage);
    return ok(res, items, 200, meta);
});
