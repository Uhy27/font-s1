import nodemailer from "nodemailer";

let customTransporter = null;

export function setMailTransporter(transporter) {
    customTransporter = transporter;
}

export function isMailConfigured() {
    if (customTransporter) return true;
    return Boolean(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

function getTransporter() {
    if (customTransporter) return customTransporter;
    const port = Number(process.env.EMAIL_PORT || 587);
    return nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port,
        secure: port === 465,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });
}

export async function sendOtpEmail({ to, name, otp }) {
    if (!isMailConfigured()) {
        const err = new Error("Hệ thống Email SMTP chưa được cấu hình (thiếu EMAIL_HOST, EMAIL_USER, EMAIL_PASS trong server/.env).");
        err.code = "MAIL_NOT_CONFIGURED";
        throw err;
    }

    const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
    const transporter = getTransporter();

    await transporter.sendMail({
        from,
        to,
        subject: "[DeskFlow] Mã OTP đặt lại mật khẩu",
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
                <h2 style="margin-top: 0; color: #18181b;">Đặt lại mật khẩu DeskFlow</h2>
                <p>Xin chào <strong>${name || "bạn"}</strong>,</p>
                <p>Mã OTP xác thực của bạn là:</p>
                <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 14px 20px; background: #f7f7f5; border-radius: 8px; text-align: center; color: #e8590c;">
                    ${otp}
                </div>
                <p style="margin-top: 16px; color: #64748b; font-size: 13px;">
                    Mã có hiệu lực trong <strong>5 phút</strong> và chỉ sử dụng được một lần. Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email.
                </p>
            </div>
        `,
    });
}

export async function sendWelcomeEmail({ to, name }) {
    if (!isMailConfigured()) return false;
    try {
        const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
        await getTransporter().sendMail({
            from,
            to,
            subject: "Chào mừng bạn đến với DeskFlow",
            html: `<p>Xin chào <strong>${name}</strong>, tài khoản DeskFlow của bạn đã được tạo thành công.</p>`,
        });
        return true;
    } catch {
        return false;
    }
}
