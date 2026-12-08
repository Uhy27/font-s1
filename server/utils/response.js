export const ok = (res, data, status = 200, meta = undefined) => {
    const body = { success: true, data, error: null };
    if (meta !== undefined) body.meta = meta;
    return res.status(status).json(body);
};

export const fail = (res, status, error, details = undefined) => {
    const body = { success: false, data: null, error };
    if (details !== undefined) body.details = details;
    return res.status(status).json(body);
};

export function paginateArray(items, page = 1, perPage = 12) {
    const safePerPage = Math.min(Math.max(Number(perPage) || 12, 1), 100);
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / safePerPage));
    const safePage = Math.min(Math.max(Number(page) || 1, 1), totalPages);
    const start = (safePage - 1) * safePerPage;
    return {
        items: items.slice(start, start + safePerPage),
        meta: {
            page: safePage,
            perPage: safePerPage,
            total,
            totalPages,
        },
    };
}
