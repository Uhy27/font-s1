import { defineStore } from "pinia";
import { cartService, voucherService } from "../services/apiServices.js";
import { extractErrorMessage } from "../services/http.js";
import { getEffectivePrice, getProductImage } from "../utils/format.js";
import { useAuthStore } from "./auth.js";
import { useToast } from "../composables/useToast.js";

const CART_STORAGE_KEY = "df_guest_cart_v1";

function loadStoredJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

/**
 * Pinia Cart Store: quản lý giỏ hàng (State, Getters tính toán, Actions đồng bộ API).
 * Lưu ý: Không lưu voucher vào localStorage để đảm bảo voucher luôn được xác thực từ Backend.
 */
export const useCartStore = defineStore("cart", {
    state: () => ({
        items: loadStoredJson(CART_STORAGE_KEY, []),
        appliedVoucher: null,
        isLoading: false,
    }),

    getters: {
        /** Tổng số lượng sản phẩm trong giỏ (hiển thị trên badge Header). */
        totalCount: (state) => state.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),

        /** Danh sách sản phẩm được chọn thanh toán và còn tồn kho. */
        selectedItems: (state) => state.items.filter((item) => item.selected && Number(item.ton_kho ?? 99) > 0),

        /** Tổng tiền hàng của các sản phẩm đã chọn: Σ (Đơn giá × Số lượng). */
        selectedSubtotal() {
            return this.selectedItems.reduce(
                (sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 0),
                0,
            );
        },

        allSelected: (state) => state.items.length > 0 && state.items.every((item) => item.selected),

        /** Số tiền giảm từ voucher hợp lệ. */
        discountAmount() {
            if (!this.appliedVoucher || this.selectedSubtotal === 0) return 0;
            const v = this.appliedVoucher;
            if (this.selectedSubtotal < Number(v.minOrderAmount || 0)) return 0;
            if (v.discountType === "percent") {
                const raw = Math.round((this.selectedSubtotal * Number(v.discountValue)) / 100);
                return v.maxDiscountAmount ? Math.min(raw, Number(v.maxDiscountAmount)) : raw;
            }
            return Math.min(this.selectedSubtotal, Number(v.discountAmount || v.discountValue || 0));
        },

        /** Tổng tiền ước tính sau giảm giá. */
        estimatedTotal() {
            return Math.max(0, this.selectedSubtotal - this.discountAmount);
        },
    },

    actions: {
        persistLocal() {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(this.items));
        },

        async fetchCart() {
            const auth = useAuthStore();
            if (!auth.isAuthenticated) {
                this.items = loadStoredJson(CART_STORAGE_KEY, []);
                return;
            }
            this.isLoading = true;
            try {
                const { data } = await cartService.getCart();
                this.items = data.data || [];
                this.persistLocal();
            } catch (err) {
                console.error(err);
            } finally {
                this.isLoading = false;
            }
        },

        async syncAfterLogin() {
            const guest = loadStoredJson(CART_STORAGE_KEY, []);
            if (guest.length > 0) {
                try {
                    const { data } = await cartService.syncGuestCart(guest);
                    this.items = data.data || [];
                    this.persistLocal();
                    return;
                } catch (err) {
                    console.error(err);
                }
            }
            await this.fetchCart();
        },

        /** Thêm sản phẩm vào giỏ, tự động cộng dồn nếu trùng và chặn vượt tồn kho. */
        async addToCart(product, quantity = 1, variant = null) {
            const auth = useAuthStore();
            const toast = useToast();
            const qty = Math.max(1, Number(quantity) || 1);
            const maxStock = variant ? Number(variant.stock ?? product.ton_kho ?? 0) : Number(product.ton_kho || 0);

            if (maxStock <= 0) {
                toast.warning("Sản phẩm hiện đã hết hàng.");
                return false;
            }

            if (auth.isAuthenticated) {
                try {
                    const { data } = await cartService.addItem({
                        productId: product.id,
                        variantId: variant?.id || null,
                        quantity: qty,
                    });
                    this.items = data.data || [];
                    this.persistLocal();
                    toast.success(`Đã thêm "${product.ten}" vào giỏ hàng.`);
                    return true;
                } catch (err) {
                    toast.error(extractErrorMessage(err));
                    return false;
                }
            }

            const variantId = variant?.id || null;
            const existing = this.items.find((i) => i.productId === product.id && (i.variantId || null) === variantId);
            if (existing) {
                if (existing.quantity + qty > maxStock) {
                    toast.warning(`Chỉ còn ${maxStock} sản phẩm trong kho.`);
                    return false;
                }
                existing.quantity += qty;
                existing.selected = true;
            } else {
                if (qty > maxStock) {
                    toast.warning(`Chỉ còn ${maxStock} sản phẩm trong kho.`);
                    return false;
                }
                this.items.push({
                    itemId: `${product.id}_${variantId || "base"}`,
                    productId: product.id,
                    variantId,
                    variantName: variant?.name || null,
                    ten: product.ten,
                    hinh_anh: getProductImage(product),
                    gia: Number(product.gia || 0),
                    salePrice: product.salePrice || null,
                    unitPrice: variant ? Number(variant.price) : getEffectivePrice(product),
                    ton_kho: maxStock,
                    quantity: qty,
                    selected: true,
                });
            }
            this.persistLocal();
            toast.success(`Đã thêm "${product.ten}" vào giỏ hàng.`);
            return true;
        },

        async updateQuantity(item, nextQty) {
            const auth = useAuthStore();
            const toast = useToast();
            const qty = Number(nextQty);
            if (qty < 1) return;
            if (qty > Number(item.ton_kho || 0)) {
                toast.warning(`Chỉ còn ${item.ton_kho} sản phẩm trong kho.`);
                return;
            }
            if (auth.isAuthenticated) {
                try {
                    const { data } = await cartService.updateItem(item.itemId, { quantity: qty });
                    this.items = data.data || [];
                    this.persistLocal();
                } catch (err) {
                    toast.error(extractErrorMessage(err));
                }
                return;
            }
            item.quantity = qty;
            this.persistLocal();
        },

        async toggleSelect(item, selected) {
            const auth = useAuthStore();
            const toast = useToast();
            if (auth.isAuthenticated) {
                try {
                    const { data } = await cartService.updateItem(item.itemId, { selected });
                    this.items = data.data || [];
                    this.persistLocal();
                } catch (err) {
                    toast.error(extractErrorMessage(err));
                }
                return;
            }
            item.selected = selected;
            this.persistLocal();
        },

        async toggleSelectAll(checked) {
            const auth = useAuthStore();
            if (auth.isAuthenticated) {
                await Promise.all(
                    this.items.map((i) => cartService.updateItem(i.itemId, { selected: checked }).catch(() => null)),
                );
                await this.fetchCart();
                return;
            }
            this.items.forEach((i) => {
                i.selected = checked;
            });
            this.persistLocal();
        },

        async removeItem(itemId) {
            const auth = useAuthStore();
            const toast = useToast();
            if (auth.isAuthenticated) {
                try {
                    const { data } = await cartService.removeItem(itemId);
                    this.items = data.data || [];
                    this.persistLocal();
                    toast.info("Đã xóa sản phẩm khỏi giỏ hàng.");
                } catch (err) {
                    toast.error(extractErrorMessage(err));
                }
                return;
            }
            this.items = this.items.filter((i) => i.itemId !== itemId);
            this.persistLocal();
            toast.info("Đã xóa sản phẩm khỏi giỏ hàng.");
        },

        async clearAllCart() {
            const auth = useAuthStore();
            const toast = useToast();
            if (auth.isAuthenticated) {
                try {
                    await cartService.clearCart();
                } catch (err) {
                    toast.error(extractErrorMessage(err));
                    return;
                }
            }
            this.items = [];
            this.persistLocal();
            this.clearVoucher();
            toast.info("Đã xóa toàn bộ giỏ hàng.");
        },

        async applyVoucher(code) {
            const toast = useToast();
            try {
                const { data } = await voucherService.validate(code, this.selectedSubtotal);
                this.appliedVoucher = data.data;
                toast.success(`Áp dụng mã ${data.data.code} thành công!`);
                return data.data;
            } catch (err) {
                toast.error(extractErrorMessage(err));
                return null;
            }
        },

        clearVoucher() {
            this.appliedVoucher = null;
        },

        async clearOrderedItems(orderedKeys) {
            const auth = useAuthStore();
            this.items = this.items.filter((i) => !orderedKeys.has(`${i.productId}:${i.variantId || ""}`));
            this.persistLocal();
            if (auth.isAuthenticated) {
                await this.fetchCart();
            }
            this.clearVoucher();
        },
    },
});
