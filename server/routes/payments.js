import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { verifyToken } from "../auth/jwt.js";
import { getCollection } from "../repositories/dataStore.js";
import { buildSepayQrUrl, getSepayConfig, recordWebhookAndMatchOrder } from "../services/sepayService.js";
import { fail, ok } from "../utils/response.js";

export const paymentsRouter = Router();

// Xác thực tùy chọn: nếu có Bearer token thì giải mã gắn vào req.user, không có vẫn cho đi tiếp (hỗ trợ khách vãng lai)
function optionalAuth(req, _res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme === "Bearer" && token) {
        const result = verifyToken(token);
        if (result.valid) req.user = result.payload;
    }
    return next();
}

// Kiểm tra quyền truy cập thông tin thanh toán: Admin, chủ đơn hàng, hoặc khách vãng lai có trackingToken hợp lệ
function canAccessOrder(req, order) {
    const token = String(req.query.token || "");
    const isAdmin = req.user?.role === "admin";
    const isOwner = req.user?.sub && order.userId === req.user.sub;
    const hasGuestToken = token && token === order.trackingToken;
    return Boolean(isAdmin || isOwner || hasGuestToken);
}

// GET /api/payments/config - Trả cấu hình thanh toán công khai (không lộ API key bí mật)
paymentsRouter.get("/config", (_req, res) => {
    const cfg = getSepayConfig();
    return ok(res, {
        methods: [
            {
                id: "cod",
                name: "Thanh toán trực tiếp (COD)",
                description: "Thanh toán tiền mặt khi nhận hàng hoặc trực tiếp tại showroom.",
            },
            {
                id: "bank_transfer",
                name: "Chuyển khoản ngân hàng (SePay VietQR)",
                description: "Quét mã QR ngân hàng, hệ thống tự động xác nhận qua SePay.",
            },
        ],
        sepay: {
            bankCode: cfg.bankCode,
            bankName: cfg.bankName,
            accountNo: cfg.accountNo,
            accountName: cfg.accountName,
            configured: Boolean(cfg.accountNo && cfg.apiKey),
        },
    });
});

// GET /api/payments/sepay/info/:orderId - Lấy thông tin tài khoản ngân hàng, nội dung CK & link ảnh QR VietQR cho đơn hàng
paymentsRouter.get("/sepay/info/:orderId", optionalAuth, (req, res) => {
    const order = getCollection("orders").find((o) => o.id === req.params.orderId || o.orderCode === req.params.orderId);
    if (!order) return fail(res, 404, "Không tìm thấy đơn hàng");
    if (!canAccessOrder(req, order)) return fail(res, 403, "Bạn không có quyền xem thông tin thanh toán đơn hàng này");

    const cfg = getSepayConfig();
    const paymentContent = order.paymentRef || String(order.orderCode || "").replace(/-/g, "");
    return ok(res, {
        orderId: order.id,
        orderCode: order.orderCode,
        paymentContent,
        amount: order.totalAmount,
        paymentStatus: order.paymentStatus,
        orderStatus: order.status,
        paidAt: order.paidAt || null,
        bankCode: cfg.bankCode,
        bankName: cfg.bankName,
        accountNo: cfg.accountNo,
        accountName: cfg.accountName,
        qrUrl: buildSepayQrUrl(order),
        sepayConfigured: Boolean(cfg.accountNo && cfg.apiKey),
    });
});

// GET /api/payments/status/:orderId - Endpoint nhẹ để frontend polling kiểm tra trạng thái thanh toán mỗi vài giây
paymentsRouter.get("/status/:orderId", optionalAuth, (req, res) => {
    const order = getCollection("orders").find((o) => o.id === req.params.orderId || o.orderCode === req.params.orderId);
    if (!order) return fail(res, 404, "Không tìm thấy đơn hàng");
    if (!canAccessOrder(req, order)) return fail(res, 403, "Không có quyền truy cập");

    return ok(res, {
        orderId: order.id,
        orderCode: order.orderCode,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.status,
        paidAt: order.paidAt || null,
    });
});

// POST /api/payments/sepay/webhook - Endpoint nhận thông báo biến động số dư từ SePay (Header: Authorization: Apikey <SEPAY_API_KEY>)
paymentsRouter.post("/sepay/webhook", async (req, res, next) => {
    try {
        const cfg = getSepayConfig();
        if (!cfg.apiKey) {
            return res.status(503).json({ success: false, message: "SEPAY_API_KEY chưa được cấu hình trên server" });
        }

        // Tách API Key từ header Authorization: Apikey <key>
        const authHeader = String(req.headers.authorization || "");
        const match = authHeader.match(/^Apikey\s+(.+)$/i);
        const providedKey = match ? match[1].trim() : "";

        // So sánh theo thời gian hằng (timingSafeEqual) để chống tấn công timing attack
        const a = Buffer.from(cfg.apiKey, "utf8");
        const b = Buffer.from(providedKey, "utf8");
        const signatureValid = a.length === b.length && timingSafeEqual(a, b);

        // Ghi log webhook và đối soát đơn hàng (nếu signatureValid = true)
        const result = await recordWebhookAndMatchOrder(req.body || {}, signatureValid);
        if (!signatureValid) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        return res.status(200).json({
            success: true,
            status: result.status,
        });
    } catch (err) {
        return next(err);
    }
});
