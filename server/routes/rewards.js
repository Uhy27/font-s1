import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth } from "../auth/middleware.js";
import { computeTier, findUserById, updateUser } from "../auth/userStore.js";
import { getCollection, saveDb } from "../repositories/dataStore.js";
import { fail, ok } from "../utils/response.js";

export const rewardsRouter = Router();
rewardsRouter.use(requireAuth);

rewardsRouter.get("/", async (req, res) => {
    const user = await findUserById(req.user.sub);
    if (!user) return fail(res, 404, "Không tìm thấy tài khoản");

    const history = getCollection("rewardsHistory").filter((h) => h.userId === user.id);
    const catalog = getCollection("rewardCatalog");
    const personalVouchers = getCollection("vouchers").filter((v) => v.targetUserId === user.id && v.isActive);

    return ok(res, {
        points: Number(user.points || 0),
        tier: user.tier || computeTier(Number(user.points || 0)),
        history,
        catalog,
        personalVouchers,
        rules: {
            earnRate: "1 điểm cho mỗi 10.000 ₫ giá trị đơn hàng hoàn tất (Delivered)",
            tiers: [
                { name: "Bronze", minPoints: 0 },
                { name: "Silver", minPoints: 500 },
                { name: "Gold", minPoints: 2000 },
            ],
        },
    });
});

rewardsRouter.post("/redeem", async (req, res, next) => {
    try {
        const { rewardId } = req.body || {};
        const reward = getCollection("rewardCatalog").find((r) => r.id === rewardId);
        if (!reward) return fail(res, 404, "Phần thưởng không tồn tại");

        const user = await findUserById(req.user.sub);
        if (!user) return fail(res, 404, "Không tìm thấy tài khoản");

        const currentPoints = Number(user.points || 0);
        if (currentPoints < reward.pointsCost) {
            return fail(res, 400, `Bạn cần ${reward.pointsCost} điểm để đổi phần thưởng này (hiện có ${currentPoints} điểm)`);
        }

        const nextPoints = currentPoints - reward.pointsCost;
        await updateUser(user.id, { points: nextPoints, tier: computeTier(nextPoints) });

        const code = `RW${randomUUID().slice(0, 6).toUpperCase()}`;
        const vouchers = getCollection("vouchers");
        const newVoucher = {
            id: `v-${randomUUID().slice(0, 8)}`,
            code,
            name: reward.title,
            discountType: "fixed",
            discountValue: reward.discountValue,
            minOrderAmount: reward.minOrderAmount || 0,
            maxDiscountAmount: reward.discountValue,
            startsAt: new Date().toISOString(),
            endsAt: new Date(Date.now() + 60 * 86400000).toISOString(),
            usageLimit: 1,
            usedCount: 0,
            targetUserId: user.id,
            isActive: true,
        };
        vouchers.unshift(newVoucher);

        const history = getCollection("rewardsHistory");
        history.unshift({
            id: randomUUID(),
            userId: user.id,
            type: "redeem",
            points: -reward.pointsCost,
            note: `Đổi ${reward.title} (Mã: ${code})`,
            createdAt: new Date().toISOString(),
        });

        await saveDb();
        return ok(res, { points: nextPoints, voucher: newVoucher }, 201);
    } catch (err) {
        return next(err);
    }
});
