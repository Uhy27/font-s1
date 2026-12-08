import { Router } from "express";
import { randomUUID } from "node:crypto";
import { verifyToken } from "../auth/jwt.js";
import { requireAuth, requireRole } from "../auth/middleware.js";
import { getCollection, saveDb, withDbLock } from "../repositories/dataStore.js";
import { fail, ok, paginateArray } from "../utils/response.js";

export const vouchersRouter = Router();

function optionalAuth(req, _res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme === "Bearer" && token) {
        const result = verifyToken(token);
        if (result.valid) req.user = result.payload;
    }
    return next();
}

export function evaluateVoucher(code, subtotal, userId = null) {
    if (!code) return { valid: false, error: "Vui lòng nhập mã voucher" };
    const normalized = String(code).trim().toUpperCase();
    const vouchers = getCollection("vouchers");
    const voucher = vouchers.find((v) => String(v.code).toUpperCase() === normalized);
    if (!voucher) return { valid: false, error: "Mã voucher không tồn tại" };
    if (!voucher.isActive) return { valid: false, error: "Mã voucher hiện đang bị vô hiệu hóa" };

    const now = Date.now();
    if (voucher.startsAt && new Date(voucher.startsAt).getTime() > now) {
        return { valid: false, error: "Mã voucher chưa đến thời gian áp dụng" };
    }
    if (voucher.endsAt && new Date(voucher.endsAt).getTime() < now) {
        return { valid: false, error: "Mã voucher đã hết hạn" };
    }
    if (voucher.usageLimit && Number(voucher.usedCount || 0) >= Number(voucher.usageLimit)) {
        return { valid: false, error: "Mã voucher đã hết lượt sử dụng" };
    }
    if (voucher.targetUserId && voucher.targetUserId !== userId) {
        return { valid: false, error: "Mã voucher này không áp dụng cho tài khoản của bạn" };
    }

    const perUserLimit = Number(voucher.perUserLimit ?? 0);
    if (perUserLimit > 0 && userId) {
        const usages = getCollection("voucherUsages").filter(
            (u) => u.voucherId === voucher.id && u.userId === userId,
        );
        if (usages.length >= perUserLimit) {
            return { valid: false, error: `Bạn đã dùng hết ${perUserLimit} lượt cho mã voucher này` };
        }
    }

    if (Number(subtotal) < Number(voucher.minOrderAmount || 0)) {
        return {
            valid: false,
            error: `Đơn hàng tối thiểu ${Number(voucher.minOrderAmount).toLocaleString("vi-VN")} ₫ để áp dụng mã này`,
        };
    }

    let discountAmount = 0;
    if (voucher.discountType === "percent") {
        discountAmount = Math.round((Number(subtotal) * Number(voucher.discountValue)) / 100);
        if (voucher.maxDiscountAmount) {
            discountAmount = Math.min(discountAmount, Number(voucher.maxDiscountAmount));
        }
    } else {
        discountAmount = Math.min(Number(subtotal), Number(voucher.discountValue));
    }

    return { valid: true, voucher, discountAmount };
}

export function recordVoucherUsage(voucher, userId, orderId, discountAmount) {
    if (!voucher) return;
    const usages = getCollection("voucherUsages");
    if (usages.some((u) => u.orderId === orderId && u.voucherId === voucher.id)) return;
    voucher.usedCount = Number(voucher.usedCount || 0) + 1;
    usages.unshift({
        id: randomUUID(),
        voucherId: voucher.id,
        code: voucher.code,
        userId: userId || null,
        orderId,
        discountAmount: Number(discountAmount || 0),
        usedAt: new Date().toISOString(),
    });
}

// Public active vouchers
vouchersRouter.get("/", (_req, res) => {
    const vouchers = getCollection("vouchers");
    const now = Date.now();
    const active = vouchers.filter((v) => {
        if (!v.isActive) return false;
        if (v.targetUserId) return false;
        if (v.startsAt && new Date(v.startsAt).getTime() > now) return false;
        if (v.endsAt && new Date(v.endsAt).getTime() < now) return false;
        if (v.usageLimit && Number(v.usedCount || 0) >= Number(v.usageLimit)) return false;
        return true;
    });
    return ok(res, active);
});

// Validate voucher (read-only, never increments usedCount)
vouchersRouter.post("/validate", optionalAuth, (req, res) => {
    const { code, subtotal = 0 } = req.body || {};
    const result = evaluateVoucher(code, Number(subtotal), req.user?.sub || null);
    if (!result.valid) return fail(res, 400, result.error);
    return ok(res, {
        code: result.voucher.code,
        name: result.voucher.name,
        description: result.voucher.description || "",
        discountType: result.voucher.discountType,
        discountValue: result.voucher.discountValue,
        minOrderAmount: result.voucher.minOrderAmount,
        maxDiscountAmount: result.voucher.maxDiscountAmount,
        discountAmount: result.discountAmount,
    });
});

// Admin voucher list with search, status filter, pagination
vouchersRouter.get("/admin/all", requireAuth, requireRole("admin"), (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase();
    const status = String(req.query.status || "all").trim();
    const page = req.query.page || "1";
    const perPage = req.query.perPage || "10";
    const now = Date.now();

    let list = getCollection("vouchers");
    if (q) {
        list = list.filter((v) => `${v.code} ${v.name} ${v.description || ""}`.toLowerCase().includes(q));
    }
    if (status === "active") {
        list = list.filter((v) => v.isActive && (!v.endsAt || new Date(v.endsAt).getTime() >= now));
    } else if (status === "inactive") {
        list = list.filter((v) => !v.isActive);
    } else if (status === "expired") {
        list = list.filter((v) => v.endsAt && new Date(v.endsAt).getTime() < now);
    } else if (status === "upcoming") {
        list = list.filter((v) => v.startsAt && new Date(v.startsAt).getTime() > now);
    }

    const { items, meta } = paginateArray(list, page, perPage);
    return ok(res, items, 200, meta);
});

vouchersRouter.post("/", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const b = req.body || {};
        const code = String(b.code || "").trim().toUpperCase();
        const name = String(b.name || "").trim();
        const discountType = b.discountType === "percent" ? "percent" : "fixed";
        const discountValue = Number(b.discountValue);

        if (!code || code.length < 3) return fail(res, 400, "Mã voucher phải có ít nhất 3 ký tự");
        if (!name) return fail(res, 400, "Tên chương trình không được để trống");
        if (!Number.isFinite(discountValue) || discountValue <= 0) return fail(res, 400, "Giá trị giảm phải lớn hơn 0");
        if (discountType === "percent" && discountValue > 100) return fail(res, 400, "Phần trăm giảm không được vượt quá 100%");

        const startsAt = b.startsAt ? new Date(b.startsAt).toISOString() : new Date().toISOString();
        const endsAt = b.endsAt ? new Date(b.endsAt).toISOString() : new Date(Date.now() + 90 * 86400000).toISOString();
        if (new Date(startsAt).getTime() >= new Date(endsAt).getTime()) {
            return fail(res, 400, "Ngày kết thúc phải sau ngày bắt đầu");
        }

        const result = await withDbLock(async () => {
            const vouchers = getCollection("vouchers");
            if (vouchers.some((v) => v.code.toUpperCase() === code)) {
                return { error: { status: 409, msg: "Mã voucher đã tồn tại" } };
            }

            const voucher = {
                id: `v-${randomUUID().slice(0, 8)}`,
                code,
                name,
                description: String(b.description || "").trim(),
                discountType,
                discountValue,
                minOrderAmount: Math.max(0, Number(b.minOrderAmount || 0)),
                maxDiscountAmount: b.maxDiscountAmount ? Number(b.maxDiscountAmount) : null,
                startsAt,
                endsAt,
                usageLimit: Math.max(1, Number(b.usageLimit || 100)),
                usedCount: 0,
                perUserLimit: Math.max(0, Number(b.perUserLimit ?? 1)),
                targetUserId: b.targetUserId ? String(b.targetUserId).trim() : null,
                isActive: b.isActive !== false,
                createdAt: new Date().toISOString(),
            };
            vouchers.unshift(voucher);
            await saveDb();
            return { voucher };
        });

        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result.voucher, 201);
    } catch (err) {
        return next(err);
    }
});

vouchersRouter.put("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const b = req.body || {};
        const result = await withDbLock(async () => {
            const vouchers = getCollection("vouchers");
            const idx = vouchers.findIndex((v) => v.id === req.params.id);
            if (idx === -1) return { error: { status: 404, msg: "Không tìm thấy voucher" } };

            const current = vouchers[idx];
            const discountType = b.discountType !== undefined ? (b.discountType === "percent" ? "percent" : "fixed") : current.discountType;
            const discountValue = b.discountValue !== undefined ? Number(b.discountValue) : current.discountValue;
            if (!Number.isFinite(discountValue) || discountValue <= 0) return { error: { status: 400, msg: "Giá trị giảm không hợp lệ" } };
            if (discountType === "percent" && discountValue > 100) return { error: { status: 400, msg: "Phần trăm giảm tối đa 100%" } };

            const startsAt = b.startsAt !== undefined ? new Date(b.startsAt).toISOString() : current.startsAt;
            const endsAt = b.endsAt !== undefined ? new Date(b.endsAt).toISOString() : current.endsAt;
            if (new Date(startsAt).getTime() >= new Date(endsAt).getTime()) {
                return { error: { status: 400, msg: "Ngày kết thúc phải sau ngày bắt đầu" } };
            }

            vouchers[idx] = {
                ...current,
                name: b.name !== undefined ? String(b.name).trim() : current.name,
                description: b.description !== undefined ? String(b.description).trim() : (current.description || ""),
                discountType,
                discountValue,
                minOrderAmount: b.minOrderAmount !== undefined ? Math.max(0, Number(b.minOrderAmount)) : current.minOrderAmount,
                maxDiscountAmount: b.maxDiscountAmount !== undefined ? (b.maxDiscountAmount ? Number(b.maxDiscountAmount) : null) : current.maxDiscountAmount,
                startsAt,
                endsAt,
                usageLimit: b.usageLimit !== undefined ? Math.max(1, Number(b.usageLimit)) : current.usageLimit,
                perUserLimit: b.perUserLimit !== undefined ? Math.max(0, Number(b.perUserLimit)) : (current.perUserLimit ?? 1),
                targetUserId: b.targetUserId !== undefined ? (b.targetUserId || null) : (current.targetUserId || null),
                isActive: b.isActive !== undefined ? Boolean(b.isActive) : current.isActive,
                updatedAt: new Date().toISOString(),
            };
            await saveDb();
            return { voucher: vouchers[idx] };
        });

        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result.voucher);
    } catch (err) {
        return next(err);
    }
});

vouchersRouter.patch("/:id/toggle", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const result = await withDbLock(async () => {
            const vouchers = getCollection("vouchers");
            const v = vouchers.find((item) => item.id === req.params.id);
            if (!v) return { error: { status: 404, msg: "Không tìm thấy voucher" } };
            v.isActive = !v.isActive;
            v.updatedAt = new Date().toISOString();
            await saveDb();
            return { voucher: v };
        });
        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result.voucher);
    } catch (err) {
        return next(err);
    }
});

vouchersRouter.delete("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const result = await withDbLock(async () => {
            const vouchers = getCollection("vouchers");
            const idx = vouchers.findIndex((v) => v.id === req.params.id);
            if (idx === -1) return { error: { status: 404, msg: "Không tìm thấy voucher" } };
            const [removed] = vouchers.splice(idx, 1);
            await saveDb();
            return { removed };
        });
        if (result.error) return fail(res, result.error.status, result.error.msg);
        return ok(res, result.removed);
    } catch (err) {
        return next(err);
    }
});
