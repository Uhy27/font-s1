export function formatCurrency(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "0 ₫";
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0,
    }).format(num);
}

export function formatDate(isoString, withTime = false) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    });
}

export function calcDiscountPercent(price, salePrice) {
    const p = Number(price);
    const s = Number(salePrice);
    if (!Number.isFinite(p) || !Number.isFinite(s) || p <= 0 || s <= 0 || s >= p) {
        return 0;
    }
    return Math.round(((p - s) / p) * 100);
}

export function getEffectivePrice(product) {
    if (!product) return 0;
    const sale = Number(product.salePrice ?? product.gia_khuyen_mai ?? 0);
    const base = Number(product.gia ?? product.price ?? 0);
    return sale > 0 && sale < base ? sale : base;
}

export function getProductImage(product) {
    if (!product) return "https://picsum.photos/seed/product/600/600";
    if (product.hinh_anh) return product.hinh_anh;
    if (Array.isArray(product.images) && product.images.length > 0) return product.images[0];
    return "https://picsum.photos/seed/product/600/600";
}
