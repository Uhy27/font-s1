import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok } from "../utils/response.js";

export const contentRouter = Router();

contentRouter.get("/policies", (_req, res) => {
    return ok(res, getCollection("policies"));
});

contentRouter.get("/about", (_req, res) => {
    return ok(res, {
        brandName: "DeskFlow Studio",
        tagline: "Thiết kế không gian làm việc công thái học chuẩn mực",
        story: "DeskFlow ra đời với sứ mệnh giúp người làm việc tri thức tại Việt Nam cải thiện sức khỏe cột sống, nâng cao sự tập trung thông qua bàn nâng hạ, ghế công thái học và phụ kiện tối giản.",
        metrics: [
            { label: "Khách hàng tin dùng", value: "12.000+" },
            { label: "Doanh nghiệp đối tác", value: "350+" },
            { label: "Bảo hành chính hãng", value: "36 tháng" },
            { label: "Tỷ lệ hài lòng", value: "98.6%" },
        ],
        showrooms: [
            { city: "TP. Hồ Chí Minh", address: "123 Nguyễn Huệ, Quận 1", phone: "1900 6868" },
            { city: "Hà Nội", address: "68 Trần Duy Hưng, Cầu Giấy", phone: "1900 6868" },
        ],
    });
});

contentRouter.post("/contact", async (req, res, next) => {
    try {
        const { name, email, phone = "", subject, message } = req.body || {};
        if (!name || String(name).trim().length < 2) return fail(res, 400, "Vui lòng nhập họ tên");
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) return fail(res, 400, "Email không hợp lệ");
        if (!message || String(message).trim().length < 10) return fail(res, 400, "Nội dung liên hệ tối thiểu 10 ký tự");

        const entry = {
            id: randomUUID(),
            name: String(name).trim(),
            email: String(email).trim().toLowerCase(),
            phone: String(phone).trim(),
            subject: String(subject || "Tư vấn sản phẩm").trim(),
            message: String(message).trim(),
            createdAt: new Date().toISOString(),
        };
        getCollection("contacts").unshift(entry);
        await saveDb();
        return ok(res, { message: "Cảm ơn bạn đã liên hệ! Chúng tôi sẽ phản hồi trong vòng 24 giờ.", entry }, 201);
    } catch (err) {
        return next(err);
    }
});

contentRouter.post("/newsletter", async (req, res, next) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, "Email đăng ký không hợp lệ");

        const list = getCollection("newsletters");
        if (!list.some((n) => n.email === email)) {
            list.push({ id: randomUUID(), email, createdAt: new Date().toISOString() });
            await saveDb();
        }
        return ok(res, { message: "Đăng ký nhận bản tin ưu đãi thành công!" }, 201);
    } catch (err) {
        return next(err);
    }
});
