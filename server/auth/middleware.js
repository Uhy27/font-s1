import { verifyToken } from "./jwt.js";
import { findUserById } from "./userStore.js";

/**
 * Middleware bảo vệ route: yêu cầu header "Authorization: Bearer <token>".
 * Nếu token có claim `tv` (tokenVersion) và user tồn tại trong DB, kiểm tra thêm để thu hồi phiên cũ.
 */
export async function requireAuth(req, res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({ success: false, data: null, error: "Thiếu header Authorization: Bearer <token>" });
    }

    const result = verifyToken(token);
    if (!result.valid) {
        return res.status(401).json({ success: false, data: null, error: result.error });
    }

    const payload = result.payload;
    if (payload.tv !== undefined && payload.sub) {
        const user = await findUserById(payload.sub);
        if (!user || user.status === "locked" || Number(user.tokenVersion || 1) !== Number(payload.tv)) {
            return res.status(401).json({ success: false, data: null, error: "Phiên đăng nhập đã bị thu hồi hoặc hết hiệu lực" });
        }
    }

    req.user = payload;
    return next();
}

/**
 * Middleware kiểm tra role, dùng sau requireAuth. Ví dụ: requireRole("admin").
 */
export function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ success: false, data: null, error: "Không có quyền truy cập" });
        }
        return next();
    };
}
