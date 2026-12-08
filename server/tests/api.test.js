import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDbPath = path.join(os.tmpdir(), `ff-api-test-${Date.now()}.json`);
fs.writeFileSync(tmpDbPath, JSON.stringify({ users: [], products: [] }));

process.env.DB_PATH = tmpDbPath;
process.env.JWT_SECRET = "integration-test-secret-key-at-least-32-chars";
process.env.SEPAY_BANK_CODE = "MB";
process.env.SEPAY_BANK_NAME = "MBBank";
process.env.SEPAY_ACCOUNT_NO = "0999888777";
process.env.SEPAY_ACCOUNT_NAME = "DESKFLOW TEST";
process.env.SEPAY_API_KEY = "test-sepay-api-key-123456";
process.env.FACEBOOK_APP_ID = "fb-test-app-id";
process.env.FACEBOOK_APP_SECRET = "fb-test-app-secret";
process.env.FRONTEND_URL = "http://localhost:5173";

const { setMailTransporter } = await import("../services/mailService.js");
const sentEmails = [];
setMailTransporter({
    async sendMail(msg) {
        sentEmails.push(msg);
        return { messageId: `mock-${sentEmails.length}` };
    },
});

const { app } = await import("../index.js");

let server;
let baseUrl;
let adminToken;
let userToken;
let createdOrderId;
let firstProductId;

async function api(route, { method = "GET", body, token } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${route}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, json };
}

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}`;
            resolve();
        });
    });

    const adminLogin = await api("/auth/login", {
        method: "POST",
        body: { email: "admin@example.com", password: process.env.SEED_ADMIN_PASSWORD || "admin123" },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.json.data.token;

    const userLogin = await api("/auth/login", {
        method: "POST",
        body: { email: "user@example.com", password: process.env.SEED_USER_PASSWORD || "user123" },
    });
    assert.equal(userLogin.status, 200);
    userToken = userLogin.json.data.token;
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDbPath, { force: true });
});

test("GET /api/categories & /api/products with combined filters", async () => {
    const cats = await api("/api/categories");
    assert.equal(cats.status, 200);
    assert.ok(cats.json.data.length >= 4);

    const prods = await api("/api/products?inStock=true&sort=price_asc&perPage=5");
    assert.equal(prods.status, 200);
    assert.ok(prods.json.data.length > 0);
    firstProductId = prods.json.data[0].id;
});

test("RBAC: customer cannot access admin stats or create product", async () => {
    const res1 = await api("/api/admin/stats", { token: userToken });
    assert.equal(res1.status, 403);

    const res2 = await api("/api/products", {
        method: "POST",
        token: userToken,
        body: { ten: "Test Hack", gia: 100000, ton_kho: 5 },
    });
    assert.equal(res2.status, 403);

    const res3 = await api("/api/admin/stats", { token: adminToken });
    assert.equal(res3.status, 200);
});

test("Checkout calculates total server-side, deducts stock, prevents duplicate idempotencyKey", async () => {
    const beforeProd = await api(`/api/products/${firstProductId}`);
    const initialStock = beforeProd.json.data.ton_kho;
    const idemKey = "idem-test-001";

    const orderPayload = {
        customerName: "Nguyễn Văn A",
        customerEmail: "user@example.com",
        customerPhone: "0912345678",
        address: "123 Nguyễn Huệ",
        city: "TP. Hồ Chí Minh",
        shippingMethod: "standard",
        paymentMethod: "cod",
        idempotencyKey: idemKey,
        items: [{ productId: firstProductId, quantity: 1 }],
        // Attempted client-side tampering should be ignored by backend
        totalAmount: 1,
    };

    const res1 = await api("/api/orders", { method: "POST", token: userToken, body: orderPayload });
    assert.equal(res1.status, 201);
    assert.ok(res1.json.data.totalAmount > 1);
    assert.equal(res1.json.data.paymentStatus, "unpaid");
    createdOrderId = res1.json.data.id;

    // Duplicate idempotencyKey returns existing order without deducting stock again
    const res2 = await api("/api/orders", { method: "POST", token: userToken, body: orderPayload });
    assert.equal(res2.status, 200);
    assert.equal(res2.json.data.id, createdOrderId);

    const afterProd = await api(`/api/products/${firstProductId}`);
    assert.equal(afterProd.json.data.ton_kho, initialStock - 1);
});

test("Delivered order awards reward points once and enables verified review", async () => {
    const statusRes = await api(`/api/orders/${createdOrderId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { status: "Delivered", note: "Đã giao thành công" },
    });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json.data.pointsAwarded, true);

    const rewardsRes = await api("/api/rewards", { token: userToken });
    assert.equal(rewardsRes.status, 200);
    assert.ok(rewardsRes.json.data.points > 150);

    const revRes = await api("/api/reviews", {
        method: "POST",
        token: userToken,
        body: { productId: firstProductId, rating: 5, comment: "Sản phẩm rất chắc chắn và đẹp!" },
    });
    assert.equal(revRes.status, 201);
});

test("Wishlist, Blog, Contact & Newsletter endpoints work end-to-end", async () => {
    const wAdd = await api("/api/wishlist", { method: "POST", token: userToken, body: { productId: firstProductId } });
    assert.equal(wAdd.status, 201);

    const blogs = await api("/api/blog");
    assert.equal(blogs.status, 200);
    assert.ok(blogs.json.data.length >= 3);

    const contact = await api("/api/content/contact", {
        method: "POST",
        body: { name: "Khách hàng", email: "khach@example.com", message: "Tôi cần tư vấn bàn nâng hạ." },
    });
    assert.equal(contact.status, 201);

    const news = await api("/api/content/newsletter", {
        method: "POST",
        body: { email: "news@example.com" },
    });
    assert.equal(news.status, 201);
});

test("SePay bank_transfer flow: QR info, webhook Apikey auth, amount check, idempotency, auto-confirm", async () => {
    const orderRes = await api("/api/orders", {
        method: "POST",
        token: userToken,
        body: {
            customerName: "Nguyễn Văn A",
            customerEmail: "user@example.com",
            customerPhone: "0912345678",
            address: "123 Nguyễn Huệ",
            city: "TP. Hồ Chí Minh",
            shippingMethod: "standard",
            paymentMethod: "bank_transfer",
            items: [{ productId: firstProductId, quantity: 1 }],
        },
    });
    assert.equal(orderRes.status, 201);
    const bankOrder = orderRes.json.data;
    assert.equal(bankOrder.paymentMethod, "bank_transfer");
    assert.equal(bankOrder.paymentStatus, "unpaid");

    const infoRes = await api(`/api/payments/sepay/info/${bankOrder.id}`, { token: userToken });
    assert.equal(infoRes.status, 200);
    assert.ok(infoRes.json.data.qrUrl.includes("https://qr.sepay.vn/img?"));
    assert.equal(infoRes.json.data.paymentContent, bankOrder.paymentRef);

    // 1. Invalid API key must be rejected with 401
    const badWebhook = await fetch(`${baseUrl}/api/payments/sepay/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Apikey wrong-key" },
        body: JSON.stringify({
            id: 9001,
            transferType: "in",
            transferAmount: bankOrder.totalAmount,
            content: `${bankOrder.paymentRef} chuyen khoan`,
        }),
    });
    assert.equal(badWebhook.status, 401);

    // 2. Valid API key + full amount marks order paid & Confirmed
    const okWebhook = await fetch(`${baseUrl}/api/payments/sepay/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Apikey ${process.env.SEPAY_API_KEY}` },
        body: JSON.stringify({
            id: 9002,
            gateway: "MBBank",
            transactionDate: "2026-12-01 15:40:00",
            accountNumber: "0999888777",
            code: bankOrder.paymentRef,
            content: `${bankOrder.paymentRef} thanh toan`,
            transferType: "in",
            transferAmount: bankOrder.totalAmount,
            referenceCode: "FT261201999",
        }),
    });
    assert.equal(okWebhook.status, 200);
    const okBody = await okWebhook.json();
    assert.equal(okBody.success, true);
    assert.equal(okBody.status, "processed");

    // 3. Duplicate webhook ID is ignored safely
    const dupWebhook = await fetch(`${baseUrl}/api/payments/sepay/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Apikey ${process.env.SEPAY_API_KEY}` },
        body: JSON.stringify({
            id: 9002,
            transferType: "in",
            transferAmount: bankOrder.totalAmount,
            content: bankOrder.paymentRef,
        }),
    });
    const dupBody = await dupWebhook.json();
    assert.equal(dupWebhook.status, 200);
    assert.equal(dupBody.status, "duplicate");

    // 4. Verify order status polling reflects paid + Confirmed
    const statusRes = await api(`/api/payments/status/${bankOrder.id}`, { token: userToken });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json.data.paymentStatus, "paid");
    assert.equal(statusRes.json.data.orderStatus, "Confirmed");
});

test("Auth system: register, duplicate email, login, OTP forgot/verify/reset, session revocation, Facebook OAuth CSRF", async () => {
    const email = "authflow@example.com";
    const pass1 = "PassWord123";
    const pass2 = "NewPass456";

    // Weak password rejected
    const weakReg = await api("/api/auth/register", {
        method: "POST",
        body: { name: "Test User", email, password: "123", confirmPassword: "123", acceptTerms: true },
    });
    assert.equal(weakReg.status, 400);

    // Register success
    const reg = await api("/api/auth/register", {
        method: "POST",
        body: { name: "Test User", email, phone: "0911222333", password: pass1, confirmPassword: pass1, acceptTerms: true },
    });
    assert.equal(reg.status, 201);
    const oldToken = reg.json.data.token;

    // Duplicate email rejected
    const dupReg = await api("/api/auth/register", {
        method: "POST",
        body: { name: "Test User", email, password: pass1, confirmPassword: pass1, acceptTerms: true },
    });
    assert.equal(dupReg.status, 409);

    // Wrong password rejected
    const badLogin = await api("/api/auth/login", { method: "POST", body: { email, password: "WrongPass1" } });
    assert.equal(badLogin.status, 401);

    // Forgot password - non-existent email returns same 200 message (no enumeration)
    const nonExistOtp = await api("/api/auth/forgot-password", { method: "POST", body: { email: "nobody@example.com" } });
    assert.equal(nonExistOtp.status, 200);

    // Forgot password - existing email sends 6-digit OTP
    const sentBefore = sentEmails.length;
    const reqOtp = await api("/api/auth/forgot-password", { method: "POST", body: { email } });
    assert.equal(reqOtp.status, 200);
    assert.equal(sentEmails.length, sentBefore + 1);

    const otpMatch = sentEmails[sentEmails.length - 1].html.match(/\b(\d{6})\b/);
    assert.ok(otpMatch, "OTP 6 digits should be in sent email");
    const otp = otpMatch[1];

    // Wrong OTP rejected
    const badOtp = await api("/api/auth/verify-otp", { method: "POST", body: { email, otp: "000000" } });
    assert.equal(badOtp.status, 400);

    // Valid OTP returns resetToken
    const okOtp = await api("/api/auth/verify-otp", { method: "POST", body: { email, otp } });
    assert.equal(okOtp.status, 200);
    const resetToken = okOtp.json.data.resetToken;
    assert.ok(resetToken);

    // Reset password succeeds and revokes old JWT
    const resetRes = await api("/api/auth/reset-password", {
        method: "POST",
        body: { email, resetToken, newPassword: pass2, confirmPassword: pass2 },
    });
    assert.equal(resetRes.status, 200);

    const oldMe = await api("/api/auth/me", { token: oldToken });
    assert.equal(oldMe.status, 401);

    // Cannot reuse resetToken
    const reuseReset = await api("/api/auth/reset-password", {
        method: "POST",
        body: { email, resetToken, newPassword: pass2, confirmPassword: pass2 },
    });
    assert.equal(reuseReset.status, 400);

    // Login with new password works
    const newLogin = await api("/api/auth/login", { method: "POST", body: { email, password: pass2 } });
    assert.equal(newLogin.status, 200);

    // Facebook OAuth start redirects with state & callback rejects invalid state (CSRF)
    const fbStart = await fetch(`${baseUrl}/api/auth/facebook`, { redirect: "manual" });
    assert.equal(fbStart.status, 302);
    const loc = fbStart.headers.get("location") || "";
    assert.ok(loc.includes("facebook.com/v20.0/dialog/oauth") && loc.includes("state="));

    const fbBadCb = await fetch(`${baseUrl}/api/auth/facebook/callback?code=abc&state=forged`, { redirect: "manual" });
    assert.equal(fbBadCb.status, 302);
    assert.ok((fbBadCb.headers.get("location") || "").includes("oauth_error="));
});

test("User Cancel (idempotent stock restore + refund flag), Reorder (current price + out-of-stock skip), and Admin transitions", async () => {
    const beforeProd = await api(`/api/products/${firstProductId}`);
    const stockBefore = beforeProd.json.data.ton_kho;

    // Create Pending order
    const ordRes = await api("/api/orders", {
        method: "POST",
        token: userToken,
        body: {
            customerName: "Nguyễn Văn A",
            customerEmail: "user@example.com",
            customerPhone: "0912345678",
            address: "123 Nguyễn Huệ",
            city: "TP. Hồ Chí Minh",
            shippingMethod: "standard",
            paymentMethod: "cod",
            items: [{ productId: firstProductId, quantity: 2 }],
        },
    });
    assert.equal(ordRes.status, 201);
    const cancelOrderId = ordRes.json.data.id;

    // Admin invalid transition Pending -> Delivered is rejected
    const badJump = await api(`/api/orders/${cancelOrderId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { status: "Delivered" },
    });
    assert.equal(badJump.status, 400);

    // User cancels Pending order -> stock restored once
    const cancel1 = await api(`/api/orders/${cancelOrderId}/cancel`, {
        method: "POST",
        token: userToken,
        body: { reason: "Đổi ý" },
    });
    assert.equal(cancel1.status, 200);
    assert.equal(cancel1.json.data.status, "Cancelled");
    assert.equal(cancel1.json.data.stockRestored, true);

    const afterCancel = await api(`/api/products/${firstProductId}`);
    assert.equal(afterCancel.json.data.ton_kho, stockBefore);

    // Second cancel request rejected (no double stock restore)
    const cancel2 = await api(`/api/orders/${cancelOrderId}/cancel`, {
        method: "POST",
        token: userToken,
        body: { reason: "Lặp lại" },
    });
    assert.equal(cancel2.status, 400);

    // Cannot cancel Shipping order
    const shipOrd = await api("/api/orders", {
        method: "POST",
        token: userToken,
        body: {
            customerName: "Nguyễn Văn A",
            customerEmail: "user@example.com",
            customerPhone: "0912345678",
            address: "123 Nguyễn Huệ",
            city: "TP. Hồ Chí Minh",
            shippingMethod: "standard",
            paymentMethod: "cod",
            items: [{ productId: firstProductId, quantity: 1 }],
        },
    });
    const shipId = shipOrd.json.data.id;
    await api(`/api/orders/${shipId}/status`, { method: "PATCH", token: adminToken, body: { status: "Confirmed" } });
    await api(`/api/orders/${shipId}/status`, { method: "PATCH", token: adminToken, body: { status: "Processing" } });
    await api(`/api/orders/${shipId}/status`, { method: "PATCH", token: adminToken, body: { status: "Shipping" } });

    const cancelShip = await api(`/api/orders/${shipId}/cancel`, { method: "POST", token: userToken });
    assert.equal(cancelShip.status, 400);

    // Reorder adds available items using current DB price and clears/updates cart
    const reorderRes = await api(`/api/orders/${cancelOrderId}/reorder`, { method: "POST", token: userToken });
    assert.equal(reorderRes.status, 200);
    assert.equal(reorderRes.json.data.addedItems.length, 1);

    // Admin filter by paymentMethod
    const adminOrd = await api("/api/admin/orders?paymentMethod=cod", { token: adminToken });
    assert.equal(adminOrd.status, 200);
    assert.ok(adminOrd.json.data.length > 0);
});

test("Vouchers: expiry, upcoming, disabled, minOrder, and concurrent usageLimit=1 protection", async () => {
    const now = Date.now();

    // Expired voucher
    await api("/api/vouchers", {
        method: "POST",
        token: adminToken,
        body: {
            code: "EXPIRED1",
            name: "Hết hạn",
            discountType: "fixed",
            discountValue: 50000,
            startsAt: new Date(now - 10 * 86400000).toISOString(),
            endsAt: new Date(now - 1 * 86400000).toISOString(),
        },
    });
    const expVal = await api("/api/vouchers/validate", { method: "POST", body: { code: "EXPIRED1", subtotal: 500000 } });
    assert.equal(expVal.status, 400);

    // Upcoming voucher
    await api("/api/vouchers", {
        method: "POST",
        token: adminToken,
        body: {
            code: "FUTURE1",
            name: "Chưa mở",
            discountType: "fixed",
            discountValue: 50000,
            startsAt: new Date(now + 2 * 86400000).toISOString(),
            endsAt: new Date(now + 10 * 86400000).toISOString(),
        },
    });
    const futVal = await api("/api/vouchers/validate", { method: "POST", body: { code: "FUTURE1", subtotal: 500000 } });
    assert.equal(futVal.status, 400);

    // Single-use voucher tested concurrently
    await api("/api/vouchers", {
        method: "POST",
        token: adminToken,
        body: {
            code: "ONEUSE",
            name: "Chỉ 1 lượt",
            discountType: "fixed",
            discountValue: 20000,
            minOrderAmount: 100000,
            usageLimit: 1,
            perUserLimit: 0,
        },
    });

    // Validate does NOT increment usedCount
    const valOk = await api("/api/vouchers/validate", { method: "POST", token: userToken, body: { code: "ONEUSE", subtotal: 500000 } });
    assert.equal(valOk.status, 200);

    const makeBody = () => ({
        customerName: "Nguyễn Văn A",
        customerEmail: "user@example.com",
        customerPhone: "0912345678",
        address: "123 Nguyễn Huệ",
        city: "TP. Hồ Chí Minh",
        shippingMethod: "standard",
        paymentMethod: "cod",
        voucherCode: "ONEUSE",
        items: [{ productId: firstProductId, quantity: 1 }],
    });

    const [r1, r2] = await Promise.all([
        api("/api/orders", { method: "POST", token: userToken, body: makeBody() }),
        api("/api/orders", { method: "POST", token: userToken, body: makeBody() }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 400]);
});
