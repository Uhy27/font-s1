import { computed, ref } from "vue";
import { wishlistService } from "../services/apiServices.js";
import { extractErrorMessage } from "../services/http.js";
import { useAuth } from "./useAuth.js";
import { useToast } from "./useToast.js";

const wishlistItems = ref([]);
const isLoading = ref(false);

export function useWishlist() {
    const { isAuthenticated } = useAuth();
    const toast = useToast();

    const wishlistIds = computed(() => new Set(wishlistItems.value.map((p) => p.id)));

    const fetchWishlist = async () => {
        if (!isAuthenticated.value) {
            wishlistItems.value = [];
            return;
        }
        isLoading.value = true;
        try {
            const { data } = await wishlistService.getWishlist();
            wishlistItems.value = data.data || [];
        } catch {
            wishlistItems.value = [];
        } finally {
            isLoading.value = false;
        }
    };

    const isInWishlist = (productId) => wishlistIds.value.has(productId);

    const toggleWishlist = async (product) => {
        if (!isAuthenticated.value) {
            toast.warning("Vui lòng đăng nhập để lưu sản phẩm yêu thích.");
            return false;
        }
        try {
            if (isInWishlist(product.id)) {
                await wishlistService.remove(product.id);
                wishlistItems.value = wishlistItems.value.filter((p) => p.id !== product.id);
                toast.info("Đã xóa khỏi danh sách yêu thích.");
            } else {
                await wishlistService.add(product.id);
                wishlistItems.value.unshift(product);
                toast.success("Đã thêm vào danh sách yêu thích.");
            }
            return true;
        } catch (err) {
            toast.error(extractErrorMessage(err));
            return false;
        }
    };

    return {
        wishlistItems,
        isLoading,
        isInWishlist,
        fetchWishlist,
        toggleWishlist,
    };
}
