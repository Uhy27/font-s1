import { ref } from "vue";

const toasts = ref([]);
let nextId = 1;

export function useToast() {
    const show = (message, type = "success", duration = 3200) => {
        const id = nextId++;
        toasts.value.push({ id, message, type });
        if (duration > 0) {
            setTimeout(() => remove(id), duration);
        }
    };

    const remove = (id) => {
        toasts.value = toasts.value.filter((t) => t.id !== id);
    };

    return {
        toasts,
        remove,
        success: (msg, duration) => show(msg, "success", duration),
        error: (msg, duration) => show(msg, "danger", duration),
        warning: (msg, duration) => show(msg, "warning", duration),
        info: (msg, duration) => show(msg, "info", duration),
    };
}
