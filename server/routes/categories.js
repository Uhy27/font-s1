import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth, requireRole } from "../auth/middleware.js";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok } from "../utils/response.js";

export const categoriesRouter = Router();

function toSlug(str) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/[\s-]+/g, "-");
}

categoriesRouter.get("/", (_req, res) => {
    const categories = getCollection("categories");
    const products = getCollection("products");
    const data = categories.map((cat) => ({
        ...cat,
        productCount: products.filter((p) => p.categorySlug === cat.slug).length,
    }));
    return ok(res, data);
});

categoriesRouter.get("/:slug", (req, res) => {
    const categories = getCollection("categories");
    const cat = categories.find((c) => c.slug === req.params.slug || c.id === req.params.slug);
    if (!cat) return fail(res, 404, "Không tìm thấy danh mục");
    const count = getCollection("products").filter((p) => p.categorySlug === cat.slug).length;
    return ok(res, { ...cat, productCount: count });
});

categoriesRouter.post("/", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const name = String(req.body?.name || "").trim();
        if (name.length < 2) return fail(res, 400, "Tên danh mục phải có ít nhất 2 ký tự");

        const slug = String(req.body?.slug || "").trim() || toSlug(name);
        const categories = getCollection("categories");
        if (categories.some((c) => c.slug === slug)) return fail(res, 409, "Slug danh mục đã tồn tại");

        const cat = {
            id: `cat-${randomUUID().slice(0, 8)}`,
            name,
            slug,
            description: String(req.body?.description || "").trim(),
            image: String(req.body?.image || `https://picsum.photos/seed/${slug}/600/400`).trim(),
            isFeatured: Boolean(req.body?.isFeatured),
        };
        categories.push(cat);
        await saveDb();
        return ok(res, cat, 201);
    } catch (err) {
        return next(err);
    }
});

categoriesRouter.put("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const categories = getCollection("categories");
        const idx = categories.findIndex((c) => c.id === req.params.id);
        if (idx === -1) return fail(res, 404, "Không tìm thấy danh mục");

        const current = categories[idx];
        const name = req.body?.name !== undefined ? String(req.body.name).trim() : current.name;
        if (name.length < 2) return fail(res, 400, "Tên danh mục không hợp lệ");

        const newSlug = req.body?.slug !== undefined ? toSlug(req.body.slug) : current.slug;
        if (newSlug !== current.slug && categories.some((c) => c.slug === newSlug)) {
            return fail(res, 409, "Slug danh mục đã tồn tại");
        }

        categories[idx] = {
            ...current,
            name,
            slug: newSlug,
            description: req.body?.description !== undefined ? String(req.body.description).trim() : current.description,
            image: req.body?.image !== undefined ? String(req.body.image).trim() : current.image,
            isFeatured: req.body?.isFeatured !== undefined ? Boolean(req.body.isFeatured) : current.isFeatured,
        };

        // Sync categoryName/slug on products if slug or name changed
        const products = getCollection("products");
        products.forEach((p) => {
            if (p.categorySlug === current.slug) {
                p.categorySlug = newSlug;
                p.categoryName = name;
            }
        });

        await saveDb();
        return ok(res, categories[idx]);
    } catch (err) {
        return next(err);
    }
});

categoriesRouter.delete("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const categories = getCollection("categories");
        const idx = categories.findIndex((c) => c.id === req.params.id);
        if (idx === -1) return fail(res, 404, "Không tìm thấy danh mục");

        const cat = categories[idx];
        const products = getCollection("products");
        const count = products.filter((p) => p.categorySlug === cat.slug).length;
        if (count > 0) {
            return fail(res, 400, `Không thể xóa danh mục vì vẫn còn ${count} sản phẩm đang thuộc danh mục này`);
        }

        categories.splice(idx, 1);
        await saveDb();
        return ok(res, cat);
    } catch (err) {
        return next(err);
    }
});
