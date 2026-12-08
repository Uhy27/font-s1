import { Router } from "express";
import { requireAuth } from "../auth/middleware.js";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok } from "../utils/response.js";

export const wishlistRouter = Router();
wishlistRouter.use(requireAuth);

function getUserWishlist(userId) {
    const wishlists = getCollection("wishlists");
    let entry = wishlists.find((w) => w.userId === userId);
    if (!entry) {
        entry = { userId, productIds: [] };
        wishlists.push(entry);
    }
    return entry;
}

wishlistRouter.get("/", (req, res) => {
    const entry = getUserWishlist(req.user.sub);
    const products = getCollection("products");
    const items = entry.productIds
        .map((id) => products.find((p) => p.id === id))
        .filter(Boolean);
    return ok(res, items);
});

wishlistRouter.post("/", async (req, res, next) => {
    try {
        const { productId } = req.body || {};
        const prod = getCollection("products").find((p) => p.id === productId);
        if (!prod) return fail(res, 404, "Sản phẩm không tồn tại");

        const entry = getUserWishlist(req.user.sub);
        if (!entry.productIds.includes(productId)) {
            entry.productIds.unshift(productId);
            await saveDb();
        }
        return ok(res, { productIds: entry.productIds }, 201);
    } catch (err) {
        return next(err);
    }
});

wishlistRouter.delete("/:productId", async (req, res, next) => {
    try {
        const entry = getUserWishlist(req.user.sub);
        entry.productIds = entry.productIds.filter((id) => id !== req.params.productId);
        await saveDb();
        return ok(res, { productIds: entry.productIds });
    } catch (err) {
        return next(err);
    }
});
