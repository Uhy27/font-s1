import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok, paginateArray } from "../utils/response.js";

export const reviewsRouter = Router();

reviewsRouter.get("/", (req, res) => {
    const productId = String(req.query.productId || "").trim();
    const page = req.query.page || "1";
    const perPage = req.query.perPage || "100";

    let list = getCollection("reviews");
    if (productId) {
        list = list.filter((r) => String(r.productId) === productId);
    }

    const avg = list.length > 0
        ? Number((list.reduce((s, r) => s + Number(r.rating || 0), 0) / list.length).toFixed(1))
        : 0;

    const { items, meta } = paginateArray(list, page, perPage);
    return ok(res, items, 200, { ...meta, averageRating: avg });
});

reviewsRouter.get("/:id", (req, res) => {
    const review = getCollection("reviews").find((r) => String(r.id) === String(req.params.id));
    if (!review) return fail(res, 404, "Không tìm thấy đánh giá");
    return ok(res, review, 200);
});

reviewsRouter.post("/", async (req, res, next) => {
    try {
        const { productId, userName, authorName, rating, comment } = req.body || {};
        const name = String(userName || authorName || "").trim();
        const score = Number(rating);
        const text = String(comment || "").trim();

        if (!productId) return fail(res, 400, "Thiếu mã sản phẩm");
        if (name.length < 2) return fail(res, 400, "Tên người đánh giá phải có ít nhất 2 ký tự");
        if (!Number.isFinite(score) || score < 1 || score > 5) return fail(res, 400, "Số sao đánh giá phải từ 1 đến 5");
        if (text.length < 5) return fail(res, 400, "Nội dung đánh giá phải có ít nhất 5 ký tự");
        if (text.length > 500) return fail(res, 400, "Nội dung đánh giá không được vượt quá 500 ký tự");

        const prod = getCollection("products").find((p) => String(p.id) === String(productId));
        if (!prod) return fail(res, 404, "Sản phẩm không tồn tại");

        const reviews = getCollection("reviews");
        const review = {
            id: randomUUID(),
            productId: String(productId),
            userName: name,
            authorName: name,
            rating: Math.round(score),
            comment: text,
            createdAt: new Date().toISOString(),
        };
        reviews.unshift(review);

        const prodReviews = reviews.filter((r) => String(r.productId) === String(productId));
        prod.reviewCount = prodReviews.length;
        prod.rating = Number((prodReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / prodReviews.length).toFixed(1));

        await saveDb();
        return ok(res, review, 201);
    } catch (err) {
        return next(err);
    }
});
