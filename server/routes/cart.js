import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth } from "../auth/middleware.js";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok } from "../utils/response.js";

export const cartRouter = Router();
cartRouter.use(requireAuth);

function getUserCart(userId) {
    const carts = getCollection("carts");
    let cart = carts.find((c) => c.userId === userId);
    if (!cart) {
        cart = { userId, items: [], updatedAt: new Date().toISOString() };
        carts.push(cart);
    }
    return cart;
}

function hydrateCart(cart) {
    const products = getCollection("products");
    const hydrated = [];
    for (const item of cart.items) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        const variant = item.variantId && Array.isArray(prod.variants)
            ? prod.variants.find((v) => v.id === item.variantId)
            : null;
        const unitPrice = variant
            ? Number(variant.price)
            : (Number(prod.salePrice || 0) > 0 && Number(prod.salePrice) < Number(prod.gia)
                ? Number(prod.salePrice)
                : Number(prod.gia));
        const maxStock = variant ? Number(variant.stock ?? prod.ton_kho) : Number(prod.ton_kho || 0);
        const qty = Math.min(Math.max(1, Number(item.quantity || 1)), Math.max(1, maxStock || 1));

        hydrated.push({
            itemId: item.itemId,
            productId: prod.id,
            variantId: variant ? variant.id : null,
            variantName: variant ? variant.name : null,
            ten: prod.ten,
            hinh_anh: prod.hinh_anh,
            gia: Number(prod.gia),
            salePrice: prod.salePrice,
            unitPrice,
            ton_kho: maxStock,
            quantity: maxStock > 0 ? qty : 0,
            selected: item.selected !== false && maxStock > 0,
        });
    }
    return hydrated;
}

cartRouter.get("/", (req, res) => {
    const cart = getUserCart(req.user.sub);
    return ok(res, hydrateCart(cart));
});

cartRouter.post("/items", async (req, res, next) => {
    try {
        const { productId, variantId = null, quantity = 1 } = req.body || {};
        const qty = Math.max(1, Number(quantity) || 1);
        const prod = getCollection("products").find((p) => p.id === productId);
        if (!prod) return fail(res, 404, "Sản phẩm không tồn tại");

        const variant = variantId && Array.isArray(prod.variants)
            ? prod.variants.find((v) => v.id === variantId)
            : null;
        const maxStock = variant ? Number(variant.stock ?? prod.ton_kho) : Number(prod.ton_kho || 0);
        if (maxStock <= 0) return fail(res, 400, "Sản phẩm đã hết hàng");

        const cart = getUserCart(req.user.sub);
        const existing = cart.items.find((i) => i.productId === productId && (i.variantId || null) === (variantId || null));
        if (existing) {
            const nextQty = existing.quantity + qty;
            if (nextQty > maxStock) return fail(res, 400, `Chỉ còn ${maxStock} sản phẩm trong kho`);
            existing.quantity = nextQty;
            existing.selected = true;
        } else {
            if (qty > maxStock) return fail(res, 400, `Chỉ còn ${maxStock} sản phẩm trong kho`);
            cart.items.push({
                itemId: randomUUID(),
                productId,
                variantId: variant ? variant.id : null,
                quantity: qty,
                selected: true,
            });
        }
        cart.updatedAt = new Date().toISOString();
        await saveDb();
        return ok(res, hydrateCart(cart), 201);
    } catch (err) {
        return next(err);
    }
});

cartRouter.patch("/items/:itemId", async (req, res, next) => {
    try {
        const cart = getUserCart(req.user.sub);
        const item = cart.items.find((i) => i.itemId === req.params.itemId);
        if (!item) return fail(res, 404, "Không tìm thấy sản phẩm trong giỏ");

        const prod = getCollection("products").find((p) => p.id === item.productId);
        const variant = item.variantId && Array.isArray(prod?.variants)
            ? prod.variants.find((v) => v.id === item.variantId)
            : null;
        const maxStock = variant ? Number(variant.stock ?? prod.ton_kho) : Number(prod?.ton_kho || 0);

        if (req.body?.quantity !== undefined) {
            const qty = Number(req.body.quantity);
            if (!Number.isFinite(qty) || qty < 1) return fail(res, 400, "Số lượng tối thiểu là 1");
            if (qty > maxStock) return fail(res, 400, `Số lượng vượt quá tồn kho (${maxStock})`);
            item.quantity = qty;
        }
        if (req.body?.selected !== undefined) {
            item.selected = Boolean(req.body.selected);
        }
        cart.updatedAt = new Date().toISOString();
        await saveDb();
        return ok(res, hydrateCart(cart));
    } catch (err) {
        return next(err);
    }
});

cartRouter.delete("/items/:itemId", async (req, res, next) => {
    try {
        const cart = getUserCart(req.user.sub);
        cart.items = cart.items.filter((i) => i.itemId !== req.params.itemId);
        cart.updatedAt = new Date().toISOString();
        await saveDb();
        return ok(res, hydrateCart(cart));
    } catch (err) {
        return next(err);
    }
});

cartRouter.post("/sync", async (req, res, next) => {
    try {
        const guestItems = Array.isArray(req.body?.items) ? req.body.items : [];
        const cart = getUserCart(req.user.sub);
        const products = getCollection("products");

        for (const gi of guestItems) {
            const prod = products.find((p) => p.id === gi.productId);
            if (!prod || Number(prod.ton_kho || 0) <= 0) continue;
            const maxStock = Number(prod.ton_kho || 0);
            const qty = Math.min(Math.max(1, Number(gi.quantity || 1)), maxStock);
            const existing = cart.items.find((i) => i.productId === gi.productId && (i.variantId || null) === (gi.variantId || null));
            if (existing) {
                existing.quantity = Math.min(maxStock, existing.quantity + qty);
            } else {
                cart.items.push({
                    itemId: randomUUID(),
                    productId: gi.productId,
                    variantId: gi.variantId || null,
                    quantity: qty,
                    selected: gi.selected !== false,
                });
            }
        }
        cart.updatedAt = new Date().toISOString();
        await saveDb();
        return ok(res, hydrateCart(cart));
    } catch (err) {
        return next(err);
    }
});

cartRouter.delete("/", async (req, res, next) => {
    try {
        const cart = getUserCart(req.user.sub);
        cart.items = [];
        cart.updatedAt = new Date().toISOString();
        await saveDb();
        return ok(res, []);
    } catch (err) {
        return next(err);
    }
});
