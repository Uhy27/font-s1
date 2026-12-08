import { Router } from "express";
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { createToken, verifyToken } from "./jwt.js";
import { requireAuth } from "./middleware.js";
import {
    createUser,
    findUserByEmail,
    findUserByFacebookId,
    findUserById,
    toPublicUser,
    updateUser,
} from "./userStore.js";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { clearRateLimit, rateLimit } from "../middleware/rateLimit.js";
import { isMailConfigured, sendOtpEmail, sendWelcomeEmail } from "../services/mailService.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(0|\+84)[0-9]{8,11}$/;
const STRONG_PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const MIN_LOGIN_PASSWORD_LENGTH = 6;
const BCRYPT_ROUNDS = 10;
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data, error: null });
const fail = (res, status, error) => res.status(status).json({ success: false, data: null, error });

function normalizePhone(raw) {
    return String(raw || "").replace(/[\s.-]/g, "").trim();
}

function hashSecretValue(value) {
    const secret = process.env.JWT_SECRET || "fallback-hmac-key";
    return createHmac("sha256", secret).update(String(value)).digest("hex");
}

function safeEqualHex(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function issueToken(user, rememberMe = false) {
    const expiresIn = rememberMe ? "30d" : (process.env.JWT_EXPIRES_IN || "1h");
    return createToken(
        { sub: user.id, email: user.email, role: user.role, tv: Number(user.tokenVersion || 1) },
        expiresIn,
    );
}

function getFrontendUrl() {
    return String(process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
}

const loginLimiter = rateLimit({
    keyPrefix: "login",
    maxHits: 10,
    windowMs: 5 * 60 * 1000,
    keyFn: (req) => `${req.ip}:${String(req.body?.email || "").trim().toLowerCase()}`,
});

const otpRequestLimiter = rateLimit({
    keyPrefix: "otp_req",
    maxHits: 3,
    windowMs: 5 * 60 * 1000,
    keyFn: (req) => `${req.ip}:${String(req.body?.email || "").trim().toLowerCase()}`,
});

const otpVerifyLimiter = rateLimit({
    keyPrefix: "otp_verify",
    maxHits: 10,
    windowMs: 5 * 60 * 1000,
    keyFn: (req) => `${req.ip}:${String(req.body?.email || "").trim().toLowerCase()}`,
});

export const authRouter = Router();

// POST /api/auth/register
authRouter.post("/register", async (req, res, next) => {
    try {
        const b = req.body || {};
        const name = String(b.name || "").trim();
        const email = String(b.email || "").trim().toLowerCase();
        const phone = normalizePhone(b.phone);
        const password = String(b.password || "");
        const confirmPassword = String(b.confirmPassword ?? "");
        const acceptTerms = b.acceptTerms === undefined ? true : Boolean(b.acceptTerms);

        if (name.length < 2) return fail(res, 400, "Họ tên phải có ít nhất 2 ký tự");
        if (!EMAIL_RE.test(email)) return fail(res, 400, "Email không hợp lệ");
        if (phone && !PHONE_RE.test(phone)) return fail(res, 400, "Số điện thoại Việt Nam không hợp lệ");
        if (!STRONG_PASSWORD_RE.test(password)) {
            return fail(res, 400, "Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ cái và chữ số");
        }
        if (b.confirmPassword !== undefined && password !== confirmPassword) {
            return fail(res, 400, "Mật khẩu xác nhận không khớp");
        }
        if (!acceptTerms) return fail(res, 400, "Bạn cần đồng ý với điều khoản sử dụng");

        if (await findUserByEmail(email)) return fail(res, 409, "Email đã được đăng ký");

        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        const user = await createUser({
            email,
            name,
            phone,
            passwordHash,
            authProvider: "local",
            emailVerified: false,
        });

        sendWelcomeEmail({ to: user.email, name: user.name }).catch(() => {});

        return ok(res, { user: toPublicUser(user), token: issueToken(user) }, 201);
    } catch (err) {
        return next(err);
    }
});

// POST /api/auth/login
authRouter.post("/login", loginLimiter, async (req, res, next) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        const password = String(req.body?.password || "");
        const rememberMe = Boolean(req.body?.rememberMe);

        if (!EMAIL_RE.test(email)) return fail(res, 400, "Email không hợp lệ");
        if (password.length < MIN_LOGIN_PASSWORD_LENGTH) {
            return fail(res, 400, `Mật khẩu phải có ít nhất ${MIN_LOGIN_PASSWORD_LENGTH} ký tự`);
        }

        const user = await findUserByEmail(email);
        if (!user) return fail(res, 401, "Sai email hoặc mật khẩu");
        if (user.status === "locked") return fail(res, 403, "Tài khoản đã bị khóa");
        if (!user.passwordHash) {
            return fail(res, 400, "Tài khoản này đăng ký bằng Facebook. Vui lòng đăng nhập qua Facebook hoặc dùng Quên mật khẩu.");
        }

        const match = await bcrypt.compare(password, user.passwordHash);
        if (!match) return fail(res, 401, "Sai email hoặc mật khẩu");

        clearRateLimit("login", `${req.ip}:${email}`);
        return ok(res, { user: toPublicUser(user), token: issueToken(user, rememberMe) });
    } catch (err) {
        return next(err);
    }
});

// POST /api/auth/logout (thu hồi toàn bộ token cũ bằng cách tăng tokenVersion)
authRouter.post("/logout", requireAuth, async (req, res, next) => {
    try {
        const user = await findUserById(req.user.sub);
        if (user) {
            await updateUser(user.id, { tokenVersion: Number(user.tokenVersion || 1) + 1 });
        }
        return ok(res, { message: "Đăng xuất thành công" });
    } catch (err) {
        return next(err);
    }
});

// POST /api/auth/verify
authRouter.post("/verify", (req, res) => {
    const result = verifyToken(req.body?.token);
    if (!result.valid) return fail(res, 401, result.error);
    return ok(res, { payload: result.payload });
});

// GET /api/auth/me
authRouter.get("/me", requireAuth, async (req, res, next) => {
    try {
        const user = await findUserById(req.user.sub);
        if (!user) return fail(res, 404, "Không tìm thấy user");
        return ok(res, { user: toPublicUser(user) });
    } catch (err) {
        return next(err);
    }
});

// PUT /api/auth/profile
authRouter.put("/profile", requireAuth, async (req, res, next) => {
    try {
        const name = String(req.body?.name || "").trim();
        const phone = normalizePhone(req.body?.phone);
        if (name.length < 2) return fail(res, 400, "Họ tên phải có ít nhất 2 ký tự");
        if (phone && !PHONE_RE.test(phone)) return fail(res, 400, "Số điện thoại không hợp lệ");

        const updated = await updateUser(req.user.sub, { name, phone });
        if (!updated) return fail(res, 404, "Không tìm thấy tài khoản");
        return ok(res, { user: toPublicUser(updated) });
    } catch (err) {
        return next(err);
    }
});

// PUT /api/auth/change-password
authRouter.put("/change-password", requireAuth, async (req, res, next) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body || {};
        if (typeof currentPassword !== "string" || !currentPassword) {
            return fail(res, 400, "Vui lòng nhập mật khẩu hiện tại");
        }
        if (typeof newPassword !== "string" || !STRONG_PASSWORD_RE.test(newPassword)) {
            return fail(res, 400, "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ cái và chữ số");
        }
        if (confirmPassword !== undefined && newPassword !== confirmPassword) {
            return fail(res, 400, "Xác nhận mật khẩu mới không khớp");
        }

        const user = await findUserById(req.user.sub);
        if (!user) return fail(res, 404, "Không tìm thấy user");

        const match = user.passwordHash && (await bcrypt.compare(currentPassword, user.passwordHash));
        if (!match) return fail(res, 400, "Mật khẩu hiện tại không đúng");

        const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
        await updateUser(user.id, { passwordHash, tokenVersion: Number(user.tokenVersion || 1) + 1 });
        return ok(res, { message: "Đổi mật khẩu thành công" });
    } catch (err) {
        return next(err);
    }
});

// POST /api/auth/forgot-password (Gửi OTP 6 chữ số qua Email, không tiết lộ email có tồn tại)
authRouter.post("/forgot-password", otpRequestLimiter, async (req, res, next) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        if (!EMAIL_RE.test(email)) return fail(res, 400, "Email không hợp lệ");

        if (!isMailConfigured()) {
            return fail(res, 503, "Hệ thống gửi Email OTP chưa được cấu hình trên server (EMAIL_HOST/EMAIL_USER/EMAIL_PASS).");
        }

        const user = await findUserByEmail(email);
        if (user && user.status !== "locked") {
            const otp = String(randomInt(100000, 999999));
            const otpHash = hashSecretValue(otp);

            const resets = getCollection("passwordResets");
            for (let i = resets.length - 1; i >= 0; i -= 1) {
                if (resets[i].email === email) resets.splice(i, 1);
            }
            resets.push({
                id: randomUUID(),
                email,
                userId: user.id,
                otpHash,
                failedAttempts: 0,
                verified: false,
                resetTokenHash: null,
                expiresAt: Date.now() + OTP_TTL_MS,
                used: false,
                createdAt: new Date().toISOString(),
            });
            await saveDb();

            await sendOtpEmail({ to: user.email, name: user.name, otp });
        }

        return ok(res, {
            message: "Nếu email đã đăng ký trong hệ thống, mã OTP 6 chữ số đã được gửi tới hộp thư của bạn (hiệu lực 5 phút).",
        });
    } catch (err) {
        if (err.code === "MAIL_NOT_CONFIGURED") return fail(res, 503, err.message);
        return next(err);
    }
});

// POST /api/auth/verify-otp
authRouter.post("/verify-otp", otpVerifyLimiter, async (req, res, next) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        const otp = String(req.body?.otp || "").trim();
        if (!EMAIL_RE.test(email)) return fail(res, 400, "Email không hợp lệ");
        if (!/^\d{6}$/.test(otp)) return fail(res, 400, "Mã OTP phải gồm đúng 6 chữ số");

        const resets = getCollection("passwordResets");
        const record = resets.find((r) => r.email === email && !r.used);
        if (!record) return fail(res, 400, "Mã OTP không hợp lệ hoặc đã được sử dụng");
        if (record.expiresAt < Date.now()) {
            record.used = true;
            await saveDb();
            return fail(res, 400, "Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới");
        }
        if (Number(record.failedAttempts || 0) >= MAX_OTP_ATTEMPTS) {
            record.used = true;
            await saveDb();
            return fail(res, 429, "Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu gửi lại mã mới");
        }

        const candidateHash = hashSecretValue(otp);
        if (!safeEqualHex(record.otpHash, candidateHash)) {
            record.failedAttempts = Number(record.failedAttempts || 0) + 1;
            const remaining = MAX_OTP_ATTEMPTS - record.failedAttempts;
            if (remaining <= 0) record.used = true;
            await saveDb();
            return fail(res, 400, remaining > 0 ? `Mã OTP không chính xác (còn ${remaining} lần thử)` : "Mã OTP đã bị vô hiệu hóa do nhập sai quá nhiều lần");
        }

        const resetToken = randomBytes(32).toString("hex");
        record.verified = true;
        record.resetTokenHash = hashSecretValue(resetToken);
        record.resetExpiresAt = Date.now() + 10 * 60 * 1000;
        await saveDb();

        return ok(res, { resetToken, message: "Xác minh OTP thành công" });
    } catch (err) {
        return next(err);
    }
});

// POST /api/auth/reset-password
authRouter.post("/reset-password", async (req, res, next) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        const resetToken = String(req.body?.resetToken || "").trim();
        const newPassword = String(req.body?.newPassword || "");
        const confirmPassword = req.body?.confirmPassword;

        if (!EMAIL_RE.test(email) || !resetToken) {
            return fail(res, 400, "Thiếu email hoặc phiên đặt lại mật khẩu không hợp lệ");
        }
        if (!STRONG_PASSWORD_RE.test(newPassword)) {
            return fail(res, 400, "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ cái và chữ số");
        }
        if (confirmPassword !== undefined && newPassword !== confirmPassword) {
            return fail(res, 400, "Mật khẩu xác nhận không khớp");
        }

        const resets = getCollection("passwordResets");
        const record = resets.find((r) => r.email === email && !r.used && r.verified);
        const tokenHash = hashSecretValue(resetToken);

        if (!record || !record.resetTokenHash || !safeEqualHex(record.resetTokenHash, tokenHash) || record.resetExpiresAt < Date.now()) {
            return fail(res, 400, "Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn");
        }

        const user = await findUserById(record.userId);
        if (!user) return fail(res, 404, "Không tìm thấy tài khoản");

        const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
        await updateUser(user.id, {
            passwordHash,
            emailVerified: true,
            tokenVersion: Number(user.tokenVersion || 1) + 1,
        });

        record.used = true;
        record.resetTokenHash = null;
        await saveDb();

        return ok(res, { message: "Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới." });
    } catch (err) {
        return next(err);
    }
});

// GET /api/auth/facebook (Bắt đầu Facebook OAuth 2.0 với state CSRF)
authRouter.get("/facebook", async (_req, res, next) => {
    try {
        const frontendUrl = getFrontendUrl();
        const appId = String(process.env.FACEBOOK_APP_ID || "").trim();
        const appSecret = String(process.env.FACEBOOK_APP_SECRET || "").trim();
        const callbackUrl = String(process.env.FACEBOOK_CALLBACK_URL || "http://localhost:3005/api/auth/facebook/callback").trim();

        if (!appId || !appSecret) {
            return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent("Facebook Login chưa được cấu hình (FACEBOOK_APP_ID / FACEBOOK_APP_SECRET).")}`);
        }

        const state = randomBytes(24).toString("hex");
        const states = getCollection("oauthStates");
        // Prune expired states
        const now = Date.now();
        for (let i = states.length - 1; i >= 0; i -= 1) {
            if (states[i].expiresAt < now || states[i].used) states.splice(i, 1);
        }
        states.push({ state, expiresAt: now + 10 * 60 * 1000, used: false });
        await saveDb();

        const params = new URLSearchParams({
            client_id: appId,
            redirect_uri: callbackUrl,
            state,
            scope: "email,public_profile",
            response_type: "code",
        });

        return res.redirect(`https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`);
    } catch (err) {
        return next(err);
    }
});

// GET /api/auth/facebook/callback
authRouter.get("/facebook/callback", async (req, res) => {
    const frontendUrl = getFrontendUrl();
    const failRedirect = (msg) => res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent(msg)}`);

    try {
        if (req.query.error) {
            return failRedirect("Bạn đã hủy đăng nhập bằng Facebook.");
        }

        const code = String(req.query.code || "").trim();
        const state = String(req.query.state || "").trim();
        if (!code || !state) {
            return failRedirect("Thiếu mã xác thực Facebook OAuth.");
        }

        const states = getCollection("oauthStates");
        const stateRecord = states.find((s) => s.state === state && !s.used && s.expiresAt >= Date.now());
        if (!stateRecord) {
            return failRedirect("Phiên xác thực OAuth không hợp lệ hoặc đã hết hạn (CSRF check).");
        }
        stateRecord.used = true;
        await saveDb();

        const appId = String(process.env.FACEBOOK_APP_ID || "").trim();
        const appSecret = String(process.env.FACEBOOK_APP_SECRET || "").trim();
        const callbackUrl = String(process.env.FACEBOOK_CALLBACK_URL || "http://localhost:3005/api/auth/facebook/callback").trim();
        if (!appId || !appSecret) {
            return failRedirect("Facebook App chưa được cấu hình trên server.");
        }

        const tokenParams = new URLSearchParams({
            client_id: appId,
            client_secret: appSecret,
            redirect_uri: callbackUrl,
            code,
        });
        const tokenRes = await fetch(`https://graph.facebook.com/v20.0/oauth/access_token?${tokenParams.toString()}`);
        const tokenJson = await tokenRes.json();
        if (!tokenRes.ok || !tokenJson.access_token) {
            return failRedirect("Không thể đổi mã xác thực với Facebook.");
        }

        const meParams = new URLSearchParams({
            fields: "id,name,email,picture.type(large)",
            access_token: tokenJson.access_token,
        });
        const meRes = await fetch(`https://graph.facebook.com/v20.0/me?${meParams.toString()}`);
        const fbUser = await meRes.json();
        if (!meRes.ok || !fbUser?.id) {
            return failRedirect("Không thể lấy thông tin tài khoản từ Facebook.");
        }

        let user = await findUserByFacebookId(fbUser.id);
        if (!user) {
            const fbEmail = fbUser.email ? String(fbUser.email).trim().toLowerCase() : `fb_${fbUser.id}@facebook.local`;
            const existingByEmail = fbUser.email ? await findUserByEmail(fbEmail) : null;
            if (existingByEmail) {
                return failRedirect("Email Facebook đã tồn tại dưới dạng tài khoản mật khẩu. Vui lòng đăng nhập bằng mật khẩu để bảo mật.");
            }

            user = await createUser({
                email: fbEmail,
                name: String(fbUser.name || "Facebook User").trim(),
                facebookId: String(fbUser.id),
                authProvider: "facebook",
                emailVerified: Boolean(fbUser.email),
                avatarUrl: fbUser.picture?.data?.url || "",
            });
        }

        if (user.status === "locked") {
            return failRedirect("Tài khoản của bạn đang bị khóa.");
        }

        const jwtToken = issueToken(user, true);
        return res.redirect(`${frontendUrl}/auth/facebook/callback?token=${encodeURIComponent(jwtToken)}`);
    } catch (err) {
        console.error("[Facebook OAuth]", err);
        return failRedirect("Lỗi kết nối Facebook OAuth. Vui lòng thử lại.");
    }
});

// Address book endpoints
authRouter.get("/addresses", requireAuth, async (req, res) => {
    const user = await findUserById(req.user.sub);
    if (!user) return fail(res, 404, "Không tìm thấy user");
    return ok(res, user.addresses || []);
});

authRouter.post("/addresses", requireAuth, async (req, res, next) => {
    try {
        const { label = "Nhà riêng", recipientName, recipientPhone, address, city, ward, isDefault = false } = req.body || {};
        if (!recipientName || !recipientPhone || !address || !city) {
            return fail(res, 400, "Vui lòng nhập đầy đủ người nhận, số điện thoại, địa chỉ và tỉnh/thành");
        }
        const cleanPhone = normalizePhone(recipientPhone);
        if (!PHONE_RE.test(cleanPhone)) return fail(res, 400, "Số điện thoại người nhận không hợp lệ");

        const user = await findUserById(req.user.sub);
        if (!user) return fail(res, 404, "Không tìm thấy user");
        const existing = user.addresses || [];
        const makeDefault = Boolean(isDefault) || existing.length === 0;
        const nextAddresses = existing.map((a) => (makeDefault ? { ...a, isDefault: false } : a));
        nextAddresses.push({
            id: randomUUID(),
            label: String(label).trim() || "Nhà riêng",
            recipientName: String(recipientName).trim(),
            recipientPhone: cleanPhone,
            address: String(address).trim(),
            city: String(city).trim(),
            ward: String(ward || "").trim(),
            isDefault: makeDefault,
        });
        const updated = await updateUser(user.id, { addresses: nextAddresses });
        return ok(res, updated.addresses, 201);
    } catch (err) {
        return next(err);
    }
});

authRouter.put("/addresses/:id", requireAuth, async (req, res, next) => {
    try {
        const user = await findUserById(req.user.sub);
        if (!user) return fail(res, 404, "Không tìm thấy user");
        const existing = user.addresses || [];
        const idx = existing.findIndex((a) => a.id === req.params.id);
        if (idx === -1) return fail(res, 404, "Không tìm thấy địa chỉ");

        const { label, recipientName, recipientPhone, address, city, ward, isDefault } = req.body || {};
        const cleanPhone = recipientPhone !== undefined ? normalizePhone(recipientPhone) : existing[idx].recipientPhone;
        if (!PHONE_RE.test(cleanPhone)) return fail(res, 400, "Số điện thoại không hợp lệ");

        const makeDefault = isDefault === true;
        const nextAddresses = existing.map((a, i) => {
            if (i !== idx) return makeDefault ? { ...a, isDefault: false } : a;
            return {
                ...a,
                label: label !== undefined ? String(label).trim() : a.label,
                recipientName: recipientName !== undefined ? String(recipientName).trim() : a.recipientName,
                recipientPhone: cleanPhone,
                address: address !== undefined ? String(address).trim() : a.address,
                city: city !== undefined ? String(city).trim() : a.city,
                ward: ward !== undefined ? String(ward).trim() : a.ward,
                isDefault: isDefault !== undefined ? Boolean(isDefault) : a.isDefault,
            };
        });
        const updated = await updateUser(user.id, { addresses: nextAddresses });
        return ok(res, updated.addresses);
    } catch (err) {
        return next(err);
    }
});

authRouter.patch("/addresses/:id/default", requireAuth, async (req, res, next) => {
    try {
        const user = await findUserById(req.user.sub);
        if (!user) return fail(res, 404, "Không tìm thấy user");
        const existing = user.addresses || [];
        if (!existing.some((a) => a.id === req.params.id)) return fail(res, 404, "Không tìm thấy địa chỉ");
        const nextAddresses = existing.map((a) => ({ ...a, isDefault: a.id === req.params.id }));
        const updated = await updateUser(user.id, { addresses: nextAddresses });
        return ok(res, updated.addresses);
    } catch (err) {
        return next(err);
    }
});

authRouter.delete("/addresses/:id", requireAuth, async (req, res, next) => {
    try {
        const user = await findUserById(req.user.sub);
        if (!user) return fail(res, 404, "Không tìm thấy user");
        const filtered = (user.addresses || []).filter((a) => a.id !== req.params.id);
        if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
            filtered[0].isDefault = true;
        }
        const updated = await updateUser(user.id, { addresses: filtered });
        return ok(res, updated.addresses);
    } catch (err) {
        return next(err);
    }
});
