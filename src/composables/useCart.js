import { storeToRefs } from "pinia";
import { useCartStore } from "../stores/cart.js";

/**
 * Composable bọc Pinia Cart Store để giữ API đồng nhất cho các component.
 */
export function useCart() {
    const store = useCartStore();
    const {
        items,
        isLoading,
        totalCount,
        selectedItems,
        selectedSubtotal,
        allSelected,
        appliedVoucher,
        discountAmount,
    } = storeToRefs(store);

    return {
        items,
        isLoading,
        totalCount,
        selectedItems,
        selectedSubtotal,
        allSelected,
        appliedVoucher,
        discountAmount,
        fetchCart: store.fetchCart,
        syncAfterLogin: store.syncAfterLogin,
        addToCart: store.addToCart,
        updateQuantity: store.updateQuantity,
        toggleSelect: store.toggleSelect,
        toggleSelectAll: store.toggleSelectAll,
        removeItem: store.removeItem,
        clearAllCart: store.clearAllCart,
        applyVoucher: store.applyVoucher,
        clearVoucher: store.clearVoucher,
        clearOrderedItems: store.clearOrderedItems,
    };
}
