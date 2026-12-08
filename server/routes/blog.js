import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth } from "../auth/middleware.js";
import { findUserById } from "../auth/userStore.js";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok } from "../utils/response.js";

export const blogRouter = Router();

blogRouter.get("/", (req, res) => {
    const { category = "", q = "" } = req.query;
    const keyword = String(q).trim().toLowerCase();
    let list = getCollection("blogs");

    if (category && category !== "all") {
        list = list.filter((b) => b.category === category);
    }
    if (keyword) {
        list = list.filter((b) => `${b.title} ${b.excerpt} ${b.category}`.toLowerCase().includes(keyword));
    }

    const categories = [...new Set(getCollection("blogs").map((b) => b.category))];
    return ok(res, list, 200, { categories });
});

blogRouter.get("/:slug", (req, res) => {
    const blogs = getCollection("blogs");
    const post = blogs.find((b) => b.slug === req.params.slug || b.id === req.params.slug);
    if (!post) return fail(res, 404, "Không tìm thấy bài viết");
    const related = blogs.filter((b) => b.id !== post.id).slice(0, 3);
    return ok(res, { ...post, related });
});

blogRouter.post("/:slug/comments", requireAuth, async (req, res, next) => {
    try {
        const content = String(req.body?.content || "").trim();
        if (content.length < 3) return fail(res, 400, "Bình luận phải có ít nhất 3 ký tự");

        const post = getCollection("blogs").find((b) => b.slug === req.params.slug || b.id === req.params.slug);
        if (!post) return fail(res, 404, "Không tìm thấy bài viết");

        const user = await findUserById(req.user.sub);
        const comment = {
            id: randomUUID(),
            userId: req.user.sub,
            authorName: user?.name || req.user.email,
            content,
            createdAt: new Date().toISOString(),
        };
        if (!Array.isArray(post.comments)) post.comments = [];
        post.comments.unshift(comment);
        await saveDb();
        return ok(res, comment, 201);
    } catch (err) {
        return next(err);
    }
});
