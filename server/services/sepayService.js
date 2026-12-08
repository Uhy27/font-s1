import { getCollection, saveDb } from "../repositories/dataStore.js";

// Đảm bảo 2 collection lưu log webhook và lịch sử giao dịch luôn tồn tại trong DB
export function ensurePaymentCollections() {
    getCollection("paymentWebhooks");
    getCollection("paymentTransactions");
}

// Đọc cấu hình tài khoản ngân hàng & API Key SePay từ biến môi trường (server/.env)
export function getSepayConfig() {
    return {
        bankCode: (process.env.SEPAY_BANK_CODE || "MB").trim(),
        bankName: (process.env.SEPAY_BANK_NAME || "MBBank").trim(),
        accountNo: (process.env.SEPAY_ACCOUNT_NO || "").trim(),
        accountName: (process.env.SEPAY_ACCOUNT_NAME || "DESKFLOW STORE").trim(),
        apiKey: (process.env.SEPAY_API_KEY || "").trim(),
        qrTemplate: (process.env.SEPAY_QR_TEMPLATE || "compact").trim(),
    };
}

// Tạo URL ảnh QR VietQR động qua dịch vụ qr.sepay.vn với đúng số tiền & nội dung CK (paymentRef)
export function buildSepayQrUrl(order) {
    const cfg = getSepayConfig();
    if (!cfg.accountNo) return null;
    const paymentContent = order.paymentRef || String(order.orderCode || "").replace(/-/g, "");
    const params = new URLSearchParams({
        acc: cfg.accountNo,
        bank: cfg.bankCode,
        amount: String(Math.round(Number(order.totalAmount || 0))),
        des: paymentContent,
        template: cfg.qrTemplate || "compact",
    });
    return `https://qr.sepay.vn/img?${params.toString()}`;
}

// Xử lý webhook từ SePay gửi về: xác thực, chống trùng, đối soát đơn hàng & cập nhật trạng thái đã thanh toán
export async function recordWebhookAndMatchOrder(payload, signatureValid) {
    ensurePaymentCollections();
    const webhooks = getCollection("paymentWebhooks");
    const txns = getCollection("paymentTransactions");
    const orders = getCollection("orders");

    const sepayId = payload?.id !== undefined ? String(payload.id) : "";

    // Bước 1: Nếu API Key trong header không khớp -> ghi log từ chối và dừng
    if (!signatureValid) {
        webhooks.unshift({
            id: sepayId || `invalid-${Date.now()}`,
            status: "rejected_api_key",
            payload,
            receivedAt: new Date().toISOString(),
        });
        await saveDb();
        return { status: "rejected_api_key" };
    }

    // Bước 2: Chống xử lý trùng (idempotency) nếu SePay retry cùng một sepayId
    if (sepayId && webhooks.some((w) => w.id === sepayId && w.status !== "rejected_api_key")) {
        return { status: "duplicate" };
    }

    // Bước 3: Chỉ xử lý giao dịch tiền VÀO ("in"), bỏ qua giao dịch tiền ra
    if (String(payload?.transferType || "").toLowerCase() !== "in") {
        webhooks.unshift({
            id: sepayId || `out-${Date.now()}`,
            status: "ignored_outgoing",
            payload,
            receivedAt: new Date().toISOString(),
        });
        await saveDb();
        return { status: "ignored_outgoing" };
    }

    // Bước 4: Chuẩn hóa nội dung chuyển khoản & mã code để tìm đơn hàng khớp paymentRef
    const rawCode = String(payload?.code || "").trim().toUpperCase();
    const rawContent = String(payload?.content || "").toUpperCase();
    const normalizedContent = rawContent.replace(/[^A-Z0-9]/g, "");

    const order = orders.find((o) => {
        const ref = String(o.paymentRef || o.orderCode || "").replace(/[^A-Z0-9]/g, "").toUpperCase();
        if (!ref) return false;
        if (rawCode && rawCode.replace(/[^A-Z0-9]/g, "") === ref) return true;
        return normalizedContent.includes(ref);
    });

    // Không tìm thấy đơn hàng nào khớp mã tham chiếu
    if (!order) {
        webhooks.unshift({
            id: sepayId || `nomatch-${Date.now()}`,
            status: "order_not_found",
            payload,
            receivedAt: new Date().toISOString(),
        });
        await saveDb();
        return { status: "order_not_found" };
    }

    // Bước 5: Kiểm tra số tiền khách chuyển có đủ với tổng đơn hàng hay không
    const transferAmount = Number(payload?.transferAmount || 0);
    if (transferAmount < Number(order.totalAmount || 0)) {
        webhooks.unshift({
            id: sepayId || `underpaid-${Date.now()}`,
            orderId: order.id,
            orderCode: order.orderCode,
            status: "amount_mismatch",
            payload,
            receivedAt: new Date().toISOString(),
        });
        await saveDb();
        return { status: "amount_mismatch", order };
    }

    // Bước 6: Cập nhật đơn hàng sang "paid" và tự động xác nhận đơn ("Confirmed") nếu đang "Pending"
    const nowIso = new Date().toISOString();
    if (order.paymentStatus !== "paid") {
        order.paymentStatus = "paid";
        order.paidAt = nowIso;
        order.paymentGateway = "sepay";
        order.paymentTxnId = sepayId || String(payload?.referenceCode || "");
        if (order.status === "Pending") {
            order.status = "Confirmed";
            order.statusHistory.push({
                status: "Confirmed",
                note: `SePay xác nhận đã nhận ${transferAmount.toLocaleString("vi-VN")}₫ (GD #${order.paymentTxnId})`,
                at: nowIso,
            });
        }
        order.updatedAt = nowIso;
    }

    // Bước 7: Lưu lịch sử giao dịch & log webhook đã xử lý thành công vào DB
    txns.unshift({
        id: sepayId || `txn-${Date.now()}`,
        orderId: order.id,
        orderCode: order.orderCode,
        gateway: payload?.gateway || "SePay",
        referenceCode: payload?.referenceCode || "",
        amount: transferAmount,
        content: payload?.content || "",
        transactionDate: payload?.transactionDate || nowIso,
        createdAt: nowIso,
    });

    webhooks.unshift({
        id: sepayId || `ok-${Date.now()}`,
        orderId: order.id,
        orderCode: order.orderCode,
        status: "processed",
        payload,
        receivedAt: nowIso,
    });

    await saveDb();
    return { status: "processed", order };
}
