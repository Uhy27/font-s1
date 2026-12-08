const buckets = new Map();

/**
 * In-memory fixed-window rate limiter for sensitive auth endpoints.
 */
export function rateLimit({ keyPrefix, maxHits = 10, windowMs = 60_000, keyFn } = {}) {
    return (req, res, next) => {
        const suffix = typeof keyFn === "function" ? keyFn(req) : req.ip || "unknown";
        const key = `${keyPrefix}:${suffix}`;
        const now = Date.now();
        const entry = buckets.get(key);

        if (!entry || now - entry.windowStart >= windowMs) {
            buckets.set(key, { hits: 1, windowStart: now });
            return next();
        }

        entry.hits += 1;
        if (entry.hits > maxHits) {
            const retryAfter = Math.max(1, Math.ceil((windowMs - (now - entry.windowStart)) / 1000));
            res.setHeader("Retry-After", String(retryAfter));
            return res.status(429).json({
                success: false,
                data: null,
                error: `Quá nhiều yêu cầu. Vui lòng thử lại sau ${retryAfter} giây.`,
            });
        }
        return next();
    };
}

export function clearRateLimit(keyPrefix, suffix) {
    buckets.delete(`${keyPrefix}:${suffix}`);
}
