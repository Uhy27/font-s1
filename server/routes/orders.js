import { Router } from "express";
import { randomUUID } from "node:crypto";
import { verifyToken } from "../auth/jwt.js";
import { requireAuth, requireRole } from "../auth/middleware.js";
import { computeTier, findUserById, updateUser } from "../auth/userStore.js";
import { getCollection, saveDb, withDbLock } from "../repositories/dataStore.js";
import { fail, ok, paginateArray } from "../utils/response.js";
import { evaluateVoucher, recordVoucherUsage } from "./vouchers.js";

export const ordersRouter = Router();

const ALLOWED_TRANSITIONS = {
    Pending: ["Confirmed", "Cancelled"],
    Confirmed: ["Processing", "Cancelled"],
    Processing: ["Shipping", "Cancelled"],
    Shipping: ["Delivered", "Cancelled"],
    Delivered: [],
    Cancelled: [],
};

function optionalAuth(req, _res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme === "Bearer" && token) {
        const result = verifyToken(token);
        if (result.valid) req.user = result.payload;
    }
    return next();
}

function restoreOrderStock(order) {
    if (!order || order.stockRestored) return;
    const products = getCollection("products");
    for (const item of order.items || []) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        const qty = Number(item.quantity || 0);
        prod.ton_kho = Number(prod.ton_kho || 0) + qty;
        prod.soldCount = Math.max(0, Number(prod.soldCount || 0) - qty);
        if (item.variantId && Array.isArray(prod.variants)) {
            const v = prod.variants.find((vr) => vr.id === item.variantId);
            if (v) v.stock = Number(v.stock || 0) + qty;
        }
    }
    order.stockRestored = true;
}

export async function awardOrderPoints(order) {
    if (!order || order.pointsAwarded || !order.userId || order.status !== "Delivered") return;
    const earned = Math.floor(Number(order.totalAmount || 0) / 10000);
    if (earned <= 0) return;

    const user = await findUserById(order.userId);
    if (!user) return;
    const nextPoints = Number(user.points || 0) + earned;
    await updateUser(user.id, { points: nextPoints, tier: computeTier(nextPoints) });

    order.pointsAwarded = true;
    const history = getCollection("rewardsHistory");
    history.unshift({
        id: randomUUID(),
        userId: user.id,
        type: "earn",
        points: earned,
        orderId: order.id,
        orderCode: order.orderCode,
        note: `Tích điểm từ đơn hàng ${order.orderCode}`,
        createdAt: new Date().toISOString(),
    });
}

// POST /api/orders - Server-side pricing, stock deduction, atomic voucher usage, idempotency
ordersRouter.post("/", optionalAuth, async (req, res, next) => {
    try {
        const b = req.body || {};
        const customerName = String(b.customerName || "").trim();
        const customerEmail = String(b.customerEmail || "").trim().toLowerCase();
        const customerPhone = String(b.customerPhone || "").replace(/[\s.-]/g, "").trim();
        const address = String(b.address || "").trim();
        const city = String(b.city || "").trim();
        const ward = String(b.ward || "").trim();
        const shippingMethod = b.shippingMethod === "express" ? "express" : "standard";
        const paymentMethod = ["cod", "bank_transfer"].includes(b.paymentMethod) ? b.paymentMethod : "cod";
        const idempotencyKey = String(b.idempotencyKey || "").trim();

        if (customerName.length < 2) return fail(res, 400, "Họ tên người nhận không hợp lệ");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) return fail(res, 400, "Email không hợp lệ");
        if (!/^(0|\+84)[0-9]{8,11}$/.test(customerPhone)) return fail(res, 400, "Số điện thoại không hợp lệ");
        if (!address || !city) return fail(res, 400, "Vui lòng nhập đầy đủ địa chỉ và Tỉnh/Thành phố");

        const rawItems = Array.isArray(b.items) ? b.items : [];
        if (rawItems.length === 0) return fail(res, 400, "Vui lòng chọn ít nhất 1 sản phẩm để đặt hàng");

        const result = await withDbLock(async () => {
            const orders = getCollection("orders");
            if (idempotencyKey) {
                const dup = orders.find((o) => o.idempotencyKey === idempotencyKey);
                if (dup) return { status: 200, order: dup };
            }

            const products = getCollection("products");
            const orderItems = [];
            let subtotal = 0;

            for (const reqItem of rawItems) {
                const prod = products.find((p) => p.id === reqItem.productId);
                if (!prod) return { error: { status: 404, msg: `Sản phẩm ${reqItem.productId} không tồn tại` } };
                const qty = Math.floor(Number(reqItem.quantity));
                if (!Number.isFinite(qty) || qty < 1) return { error: { status: 400, msg: `Số lượng cho ${prod.ten} không hợp lệ` } };

                const variant = reqItem.variantId && Array.isArray(prod.variants)
                    ? prod.variants.find((v) => v.id === reqItem.variantId)
                    : null;
                const availableStock = variant ? Number(variant.stock ?? prod.ton_kho) : Number(prod.ton_kho || 0);
                if (qty > availableStock) {
                    return { error: { status: 400, msg: `Sản phẩm "${prod.ten}" chỉ còn ${availableStock} sản phẩm trong kho` } };
                }

                const unitPrice = variant
                    ? Number(variant.price)
                    : (Number(prod.salePrice || 0) > 0 && Number(prod.salePrice) < Number(prod.gia)
                        ? Number(prod.salePrice)
                        : Number(prod.gia));
                const lineTotal = unitPrice * qty;
                subtotal += lineTotal;

                orderItems.push({
                    productId: prod.id,
                    variantId: variant ? variant.id : null,
                    variantName: variant ? variant.name : null,
                    sku: prod.sku || prod.id,
                    ten: prod.ten,
                    hinh_anh: prod.hinh_anh,
                    unitPrice,
                    quantity: qty,
                    lineTotal,
                });
            }

            const shippingFee = shippingMethod === "express" ? 60000 : (subtotal >= 1000000 ? 0 : 30000);

            let discountAmount = 0;
            let appliedVoucher = null;
            if (b.voucherCode) {
                const vRes = evaluateVoucher(b.voucherCode, subtotal, req.user?.sub || null);
                if (!vRes.valid) return { error: { status: 400, msg: vRes.error } };
                discountAmount = vRes.discountAmount;
                appliedVoucher = vRes.voucher;
            }

            const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);

            // Deduct stock atomically
            for (const item of orderItems) {
                const prod = products.find((p) => p.id === item.productId);
                prod.ton_kho = Math.max(0, Number(prod.ton_kho || 0) - item.quantity);
                prod.soldCount = Number(prod.soldCount || 0) + item.quantity;
                if (item.variantId && Array.isArray(prod.variants)) {
                    const v = prod.variants.find((vr) => vr.id === item.variantId);
                    if (v) v.stock = Math.max(0, Number(v.stock || 0) - item.quantity);
                }
            }

            const nowIso = new Date().toISOString();
            const orderCode = `DF${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
            const order = {
                id: randomUUID(),
                orderCode,
                paymentRef: orderCode.replace(/-/g, ""),
                trackingToken: randomUUID().replace(/-/g, ""),
                idempotencyKey: idempotencyKey || null,
                userId: req.user?.sub || null,
                customerName,
                customerEmail,
                customerPhone,
                address,
                city,
                ward,
                note: String(b.note || "").trim(),
                shippingMethod,
                paymentMethod,
                paymentStatus: "unpaid",
                refundStatus: "none",
                status: "Pending",
                items: orderItems,
                subtotal,
                shippingFee,
                discountAmount,
                voucherCode: appliedVoucher ? appliedVoucher.code : null,
                totalAmount,
                pointsAwarded: false,
                stockRestored: false,
                statusHistory: [{ status: "Pending", note: "Đơn hàng vừa được tạo", at: nowIso }],
                createdAt: nowIso,
                updatedAt: nowIso,
            };

            if (appliedVoucher) {
                recordVoucherUsage(appliedVoucher, req.user?.sub || null, order.id, discountAmount);
            }

            orders.unshift(order);

            if (req.user?.sub) {
                const carts = getCollection("carts");
                const userCart = carts.find((c) => c.userId === req.user.sub);
                if (userCart) {
                    const orderedKeys = new Set(orderItems.map((i) => `${i.productId}:${i.variantId || ""}`));
                    userCart.items = userCart.items.filter((ci) => !orderedKeys.has(`${ci.productId}:${ci.variantId || ""}`));
                    userCart.updatedAt = nowIso;
                }
            }

            await saveDb();
            return { status: 201, order };
        });

        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result.order, result.status);
    } catch (err) {
        return next(err);
    }
});

// Public lookup by orderCode + phone
ordersRouter.get("/lookup", (req, res) => {
    const code = String(req.query.code || "").trim().toUpperCase();
    const phone = String(req.query.phone || "").replace(/[\s.-]/g, "").trim();
    if (!code || !phone) return fail(res, 400, "Vui lòng nhập mã đơn hàng và số điện thoại");

    const order = getCollection("orders").find(
        (o) => o.orderCode.toUpperCase() === code && o.customerPhone === phone,
    );
    if (!order) return fail(res, 404, "Không tìm thấy đơn hàng khớp với thông tin đã nhập");
    return ok(res, order);
});

// Logged-in customer's own orders
ordersRouter.get("/", requireAuth, (req, res) => {
    const status = String(req.query.status || "").trim();
    const page = req.query.page || "1";
    const perPage = req.query.perPage || "10";

    let list = getCollection("orders").filter((o) => o.userId === req.user.sub);
    if (status && status !== "all") {
        list = list.filter((o) => o.status === status);
    }
    const { items, meta } = paginateArray(list, page, perPage);
    return ok(res, items, 200, meta);
});

// Get single order (includes paymentTransactions history)
ordersRouter.get("/:id", optionalAuth, (req, res) => {
    const order = getCollection("orders").find((o) => o.id === req.params.id || o.orderCode === req.params.id);
    if (!order) return fail(res, 404, "Không tìm thấy đơn hàng");

    const token = String(req.query.token || "");
    const isAdmin = req.user?.role === "admin";
    const isOwner = req.user?.sub && order.userId === req.user.sub;
    const hasGuestToken = token && token === order.trackingToken;

    if (!isAdmin && !isOwner && !hasGuestToken) {
        return fail(res, 403, "Bạn không có quyền xem đơn hàng này");
    }

    const paymentTransactions = getCollection("paymentTransactions").filter((t) => t.orderId === order.id);
    return ok(res, { ...order, paymentTransactions });
});

// User cancel order (Pending or Confirmed only) + idempotent stock restore + refund flag if paid
ordersRouter.post("/:id/cancel", requireAuth, async (req, res, next) => {
    try {
        const result = await withDbLock(async () => {
            const order = getCollection("orders").find((o) => o.id === req.params.id);
            if (!order) return { error: { status: 404, msg: "Không tìm thấy đơn hàng" } };

            const isAdmin = req.user.role === "admin";
            if (!isAdmin && order.userId !== req.user.sub) {
                return { error: { status: 403, msg: "Bạn không có quyền hủy đơn hàng này" } };
            }
            if (order.status === "Cancelled") {
                return { error: { status: 400, msg: "Đơn hàng này đã được hủy trước đó" } };
            }
            if (!["Pending", "Confirmed"].includes(order.status)) {
                return { error: { status: 400, msg: `Không thể hủy đơn hàng đang ở trạng thái "${order.status}"` } };
            }

            restoreOrderStock(order);

            const reason = String(req.body?.reason || "Khách hàng yêu cầu hủy đơn").trim();
            order.status = "Cancelled";
            order.cancelReason = reason;
            if (order.paymentStatus === "paid") {
                order.refundStatus = "pending_refund";
            }
            order.updatedAt = new Date().toISOString();
            order.statusHistory.push({
                status: "Cancelled",
                note: order.paymentStatus === "paid" ? `${reason} (Chờ xử lý hoàn tiền)` : reason,
                at: order.updatedAt,
            });

            await saveDb();
            return { order };
        });

        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result.order);
    } catch (err) {
        return next(err);
    }
});

// User Buy Again / Reorder (uses live DB price & stock, never creates order immediately)
ordersRouter.post("/:id/reorder", requireAuth, async (req, res, next) => {
    try {
        const result = await withDbLock(async () => {
            const order = getCollection("orders").find((o) => o.id === req.params.id);
            if (!order) return { error: { status: 404, msg: "Không tìm thấy đơn hàng" } };
            if (order.userId !== req.user.sub && req.user.role !== "admin") {
                return { error: { status: 403, msg: "Bạn không có quyền mua lại đơn hàng này" } };
            }

            const products = getCollection("products");
            const carts = getCollection("carts");
            let userCart = carts.find((c) => c.userId === req.user.sub);
            if (!userCart) {
                userCart = { userId: req.user.sub, items: [], updatedAt: new Date().toISOString() };
                carts.push(userCart);
            }

            const addedItems = [];
            const skippedItems = [];

            for (const oldItem of order.items || []) {
                const prod = products.find((p) => p.id === oldItem.productId);
                if (!prod) {
                    skippedItems.push({ productId: oldItem.productId, ten: oldItem.ten, reason: "Sản phẩm không còn kinh doanh" });
                    continue;
                }

                const variant = oldItem.variantId && Array.isArray(prod.variants)
                    ? prod.variants.find((v) => v.id === oldItem.variantId)
                    : null;
                if (oldItem.variantId && !variant) {
                    skippedItems.push({ productId: prod.id, ten: prod.ten, reason: "Biến thể cũ không còn tồn tại" });
                    continue;
                }

                const maxStock = variant ? Number(variant.stock ?? prod.ton_kho ?? 0) : Number(prod.ton_kho || 0);
                if (maxStock <= 0) {
                    skippedItems.push({ productId: prod.id, ten: prod.ten, reason: "Hiện đã hết hàng" });
                    continue;
                }

                const existing = userCart.items.find((ci) => ci.productId === prod.id && (ci.variantId || null) === (variant?.id || null));
                const currentInCart = existing ? Number(existing.quantity || 0) : 0;
                const desiredAdd = Math.max(1, Number(oldItem.quantity || 1));
                const canAdd = Math.min(desiredAdd, Math.max(0, maxStock - currentInCart));

                if (canAdd <= 0) {
                    skippedItems.push({ productId: prod.id, ten: prod.ten, reason: `Giỏ hàng đã đạt tối đa tồn kho (${maxStock})` });
                    continue;
                }

                if (existing) {
                    existing.quantity = currentInCart + canAdd;
                    existing.selected = true;
                } else {
                    userCart.items.push({
                        itemId: randomUUID(),
                        productId: prod.id,
                        variantId: variant ? variant.id : null,
                        quantity: canAdd,
                        selected: true,
                    });
                }

                const currentPrice = variant
                    ? Number(variant.price)
                    : (Number(prod.salePrice || 0) > 0 && Number(prod.salePrice) < Number(prod.gia) ? Number(prod.salePrice) : Number(prod.gia));

                addedItems.push({
                    productId: prod.id,
                    ten: prod.ten,
                    quantityAdded: canAdd,
                    requestedQuantity: desiredAdd,
                    unitPrice: currentPrice,
                    partial: canAdd < desiredAdd,
                });
            }

            userCart.updatedAt = new Date().toISOString();
            await saveDb();
            return { addedItems, skippedItems };
        });

        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result);
    } catch (err) {
        return next(err);
    }
});

// Admin status update (valid transitions enforced)
ordersRouter.patch("/:id/status", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const result = await withDbLock(async () => {
            const order = getCollection("orders").find((o) => o.id === req.params.id);
            if (!order) return { error: { status: 404, msg: "Không tìm thấy đơn hàng" } };

            const nextStatus = String(req.body?.status || "").trim();
            const allowed = ALLOWED_TRANSITIONS[order.status] || [];
            if (!allowed.includes(nextStatus)) {
                return {
                    error: {
                        status: 400,
                        msg: `Không thể chuyển trạng thái từ "${order.status}" sang "${nextStatus}". Hợp lệ: ${allowed.join(", ") || "Không có"}`,
                    },
                };
            }

            if (nextStatus === "Cancelled") {
                restoreOrderStock(order);
                if (order.paymentStatus === "paid") {
                    order.refundStatus = "pending_refund";
                }
            }

            order.status = nextStatus;
            if (nextStatus === "Delivered" && order.paymentMethod === "cod") {
                order.paymentStatus = "paid";
                order.paidAt = order.paidAt || new Date().toISOString();
            }
            order.updatedAt = new Date().toISOString();
            order.statusHistory.push({
                status: nextStatus,
                note: String(req.body?.note || `Admin cập nhật trạng thái sang ${nextStatus}`).trim(),
                at: order.updatedAt,
            });

            if (nextStatus === "Delivered") {
                await awardOrderPoints(order);
            }

            await saveDb();
            return { order };
        });

        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result.order);
    } catch (err) {
        return next(err);
    }
});
