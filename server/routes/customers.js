import { Router } from "express";
import { requireAuth, requireRole } from "../auth/middleware.js";
import { findUserById, listUsers, toPublicUser, updateUser } from "../auth/userStore.js";
import { getCollection } from "../repositories/dataStore.js";
import { fail, ok } from "../utils/response.js";

export const customersRouter = Router();
customersRouter.use(requireAuth, requireRole("admin"));

customersRouter.get("/", async (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase();
    const users = await listUsers();
    const orders = getCollection("orders");

    let list = users.map((u) => {
        const userOrders = orders.filter((o) => o.userId === u.id);
        const totalSpent = userOrders
            .filter((o) => o.status !== "Cancelled")
            .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
        return {
            ...u,
            orderCount: userOrders.length,
            totalSpent,
        };
    });

    if (q) {
        list = list.filter((u) => `${u.name} ${u.email} ${u.phone || ""}`.toLowerCase().includes(q));
    }
    return ok(res, list);
});

customersRouter.get("/:id", async (req, res) => {
    const user = await findUserById(req.params.id);
    if (!user) return fail(res, 404, "Không tìm thấy khách hàng");
    const orders = getCollection("orders").filter((o) => o.userId === user.id);
    return ok(res, { customer: toPublicUser(user), orders });
});

customersRouter.patch("/:id/status", async (req, res, next) => {
    try {
        const status = req.body?.status === "locked" ? "locked" : "active";
        if (req.params.id === req.user.sub && status === "locked") {
            return fail(res, 400, "Không thể tự khóa tài khoản đang đăng nhập");
        }
        const updated = await updateUser(req.params.id, { status });
        if (!updated) return fail(res, 404, "Không tìm thấy khách hàng");
        return ok(res, toPublicUser(updated));
    } catch (err) {
        return next(err);
    }
});
