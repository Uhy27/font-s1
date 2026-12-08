import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth, requireRole } from "../auth/middleware.js";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok, paginateArray } from "../utils/response.js";

export const productsRouter = Router();

function normalizeText(str) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
}

function effectivePrice(p) {
    const sale = Number(p.salePrice || 0);
    const base = Number(p.gia || 0);
    return sale > 0 && sale < base ? sale : base;
}

// GET /api/products (combined filtering, sorting, pagination)
productsRouter.get("/", (req, res) => {
    const products = getCollection("products");
    const {
        q = "",
        category = "",
        brand = "",
        minPrice = "",
        maxPrice = "",
        inStock = "",
        featured = "",
        isNew = "",
        bestseller = "",
        onSale = "",
        sort = "featured",
        page = "1",
        perPage = "12",
    } = req.query;

    const keyword = String(q).trim().toLowerCase();
    const minP = minPrice !== "" ? Number(minPrice) : null;
    const maxP = maxPrice !== "" ? Number(maxPrice) : null;

    let filtered = products.filter((p) => {
        if (category && category !== "all" && p.categorySlug !== category) return false;
        if (brand && String(p.brand || "").toLowerCase() !== String(brand).toLowerCase()) return false;

        const price = effectivePrice(p);
        if (minP !== null && Number.isFinite(minP) && price < minP) return false;
        if (maxP !== null && Number.isFinite(maxP) && price > maxP) return false;

        if (inStock === "true" || inStock === "1") {
            if (Number(p.ton_kho || 0) <= 0) return false;
        }
        if (featured === "true" || featured === "1") {
            if (!p.isFeatured) return false;
        }
        if (isNew === "true" || isNew === "1") {
            if (!p.isNew) return false;
        }
        if (bestseller === "true" || bestseller === "1") {
            if (!p.isBestseller) return false;
        }
        if (onSale === "true" || onSale === "1") {
            if (!(Number(p.salePrice || 0) > 0 && Number(p.salePrice) < Number(p.gia))) return false;
        }

        if (keyword) {
            const haystack = `${p.ten || ""} ${p.sku || ""} ${p.id || ""} ${p.categoryName || ""} ${p.brand || ""} ${p.mo_ta || ""}`;
            if (!normalizeText(haystack).includes(normalizeText(keyword))) return false;
        }
        return true;
    });

    if (sort === "price_asc") {
        filtered.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    } else if (sort === "price_desc") {
        filtered.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    } else if (sort === "newest") {
        filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sort === "bestseller") {
        filtered.sort((a, b) => Number(b.soldCount || 0) - Number(a.soldCount || 0));
    } else {
        filtered.sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));
    }

    const brands = [...new Set(products.map((p) => p.brand).filter(Boolean))];
    const { items, meta } = paginateArray(filtered, page, perPage);
    return ok(res, items, 200, { ...meta, brands });
});

// GET /api/products/:id (by id or sku)
productsRouter.get("/:id", (req, res) => {
    const products = getCollection("products");
    const product = products.find((p) => p.id === req.params.id || p.sku === req.params.id);
    if (!product) return fail(res, 404, "Không tìm thấy sản phẩm");

    const related = products
        .filter((p) => p.id !== product.id && p.categorySlug === product.categorySlug)
        .slice(0, 4);

    return ok(res, { ...product, related });
});

// Admin CRUD
productsRouter.post("/", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const body = req.body || {};
        const ten = String(body.ten || "").trim();
        const gia = Number(body.gia);
        const tonKho = Number(body.ton_kho ?? 0);

        if (ten.length < 2) return fail(res, 400, "Tên sản phẩm phải có ít nhất 2 ký tự");
        if (!Number.isFinite(gia) || gia < 0) return fail(res, 400, "Giá sản phẩm không hợp lệ");
        if (!Number.isFinite(tonKho) || tonKho < 0) return fail(res, 400, "Tồn kho không hợp lệ");

        const products = getCollection("products");
        const categories = getCollection("categories");
        const id = String(body.id || "").trim() || `SP${String(products.length + 1).padStart(3, "0")}-${randomUUID().slice(0, 4)}`;
        if (products.some((p) => p.id === id)) return fail(res, 409, "Mã sản phẩm đã tồn tại");

        const cat = categories.find((c) => c.slug === body.categorySlug) || categories[0];
        const salePrice = body.salePrice !== undefined && body.salePrice !== null && body.salePrice !== "" ? Number(body.salePrice) : null;
        if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice >= gia)) {
            return fail(res, 400, "Giá khuyến mãi phải nhỏ hơn giá gốc");
        }

        const images = Array.isArray(body.images) && body.images.length > 0
            ? body.images.filter(Boolean)
            : [body.hinh_anh || `https://picsum.photos/seed/${id}/600/600`];

        const record = {
            id,
            sku: String(body.sku || `SKU-${id}`).trim(),
            ten,
            gia,
            salePrice,
            brand: String(body.brand || "DeskFlow").trim(),
            categorySlug: cat ? cat.slug : "thiet-bi-cong-nghe",
            categoryName: cat ? cat.name : "Thiết bị công nghệ",
            mo_ta: String(body.mo_ta || "").trim(),
            hinh_anh: images[0],
            images,
            ton_kho: tonKho,
            specs: body.specs && typeof body.specs === "object" ? body.specs : {},
            variants: Array.isArray(body.variants) ? body.variants : [],
            isFeatured: Boolean(body.isFeatured),
            isNew: body.isNew !== undefined ? Boolean(body.isNew) : true,
            isBestseller: Boolean(body.isBestseller),
            rating: 5,
            reviewCount: 0,
            soldCount: 0,
            createdAt: new Date().toISOString(),
        };

        products.unshift(record);
        await saveDb();
        return ok(res, record, 201);
    } catch (err) {
        return next(err);
    }
});

productsRouter.put("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const products = getCollection("products");
        const idx = products.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return fail(res, 404, "Không tìm thấy sản phẩm");

        const current = products[idx];
        const body = req.body || {};
        const ten = body.ten !== undefined ? String(body.ten).trim() : current.ten;
        const gia = body.gia !== undefined ? Number(body.gia) : current.gia;
        const tonKho = body.ton_kho !== undefined ? Number(body.ton_kho) : current.ton_kho;

        if (ten.length < 2) return fail(res, 400, "Tên sản phẩm phải có ít nhất 2 ký tự");
        if (!Number.isFinite(gia) || gia < 0) return fail(res, 400, "Giá sản phẩm không hợp lệ");
        if (!Number.isFinite(tonKho) || tonKho < 0) return fail(res, 400, "Tồn kho không hợp lệ");

        const categories = getCollection("categories");
        const categorySlug = body.categorySlug !== undefined ? body.categorySlug : current.categorySlug;
        const cat = categories.find((c) => c.slug === categorySlug);

        const salePrice = body.salePrice !== undefined
            ? (body.salePrice === null || body.salePrice === "" ? null : Number(body.salePrice))
            : current.salePrice;

        if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice >= gia)) {
            return fail(res, 400, "Giá khuyến mãi phải nhỏ hơn giá gốc");
        }

        const images = Array.isArray(body.images) && body.images.length > 0
            ? body.images.filter(Boolean)
            : (body.hinh_anh ? [body.hinh_anh, ...(current.images || []).slice(1)] : current.images);

        products[idx] = {
            ...current,
            ...body,
            id: current.id,
            ten,
            gia,
            salePrice,
            ton_kho: tonKho,
            categorySlug,
            categoryName: cat ? cat.name : current.categoryName,
            hinh_anh: body.hinh_anh || images[0] || current.hinh_anh,
            images,
            updatedAt: new Date().toISOString(),
        };

        await saveDb();
        return ok(res, products[idx]);
    } catch (err) {
        return next(err);
    }
});

productsRouter.delete("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const products = getCollection("products");
        const idx = products.findIndex((p) => p.id === req.params.id);
        if (idx === -1) return fail(res, 404, "Không tìm thấy sản phẩm");
        const [removed] = products.splice(idx, 1);
        await saveDb();
        return ok(res, removed);
    } catch (err) {
        return next(err);
    }
});
