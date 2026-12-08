import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { db } from "./db.js";
import { ensureCollections, saveDb } from "./repositories/dataStore.js";

const DEFAULT_CATEGORIES = [
    {
        id: "cat-1",
        name: "Bàn làm việc nâng hạ",
        slug: "ban-lam-viec",
        description: "Bàn nâng hạ thông minh điều chỉnh độ cao, tối ưu tư thế làm việc.",
        image: "https://picsum.photos/seed/deskcat1/600/400",
        isFeatured: true,
    },
    {
        id: "cat-2",
        name: "Ghế công thái học",
        slug: "ghe-cong-thai-hoc",
        description: "Ghế lưới ergonomic nâng đỡ cột sống suốt 8+ giờ làm việc.",
        image: "https://picsum.photos/seed/chaircat2/600/400",
        isFeatured: true,
    },
    {
        id: "cat-3",
        name: "Phụ kiện màn hình",
        slug: "phu-kien-man-hinh",
        description: "Arm màn hình, giá nâng và giải pháp bố trí góc nhìn chuẩn.",
        image: "https://picsum.photos/seed/monitorcat3/600/400",
        isFeatured: true,
    },
    {
        id: "cat-4",
        name: "Thiết bị công nghệ",
        slug: "thiet-bi-cong-nghe",
        description: "Bàn phím cơ, chuột silent, tai nghe và phụ kiện sạc nhanh.",
        image: "https://picsum.photos/seed/techcat4/600/400",
        isFeatured: true,
    },
    {
        id: "cat-5",
        name: "Lưu trữ & Decor",
        slug: "luu-tru-decor",
        description: "Balo chống nước, khay quản lý dây cáp và phụ kiện bàn gọn gàng.",
        image: "https://picsum.photos/seed/decorcat5/600/400",
        isFeatured: false,
    },
    {
        id: "cat-6",
        name: "Phong cách sống",
        slug: "phong-cach-song",
        description: "Bình giữ nhiệt, áo thun cotton và vật dụng hàng ngày tối giản.",
        image: "https://picsum.photos/seed/lifecat6/600/400",
        isFeatured: false,
    },
];

const EXTRA_PRODUCTS = [
    {
        id: "SP011",
        sku: "DF-DESK-01",
        ten: "Bàn Nâng Hạ Điện Dual-Motor Pro",
        gia: 7900000,
        salePrice: 6890000,
        brand: "DeskFlow",
        categorySlug: "ban-lam-viec",
        mo_ta: "Bàn nâng hạ 2 động cơ êm ái dưới 45dB, mặt gỗ sồi phủ Melamine chống trầy 140x70cm, lưu 4 vị trí độ cao.",
        hinh_anh: "https://picsum.photos/seed/deskpro1/600/600",
        images: [
            "https://picsum.photos/seed/deskpro1/600/600",
            "https://picsum.photos/seed/deskpro2/600/600",
            "https://picsum.photos/seed/deskpro3/600/600",
        ],
        ton_kho: 24,
        isFeatured: true,
        isNew: true,
        isBestseller: true,
        soldCount: 86,
        rating: 4.9,
        reviewCount: 2,
        specs: { "Kích thước": "140 x 70 cm", "Độ cao": "70 - 120 cm", "Tải trọng": "120 kg", "Bảo hành": "36 tháng" },
        variants: [
            { id: "v-desk-walnut", name: "Gỗ Óc Chó - Khung Đen", price: 6890000, stock: 14 },
            { id: "v-desk-oak", name: "Gỗ Sồi Sáng - Khung Trắng", price: 6990000, stock: 10 },
        ],
    },
    {
        id: "SP012",
        sku: "DF-CHAIR-01",
        ten: "Ghế Công Thái Học AeroMesh X5",
        gia: 5400000,
        salePrice: 4690000,
        brand: "DeskFlow",
        categorySlug: "ghe-cong-thai-hoc",
        mo_ta: "Lưới Wintex Hàn Quốc thoáng khí, tựa lưng 2 mảnh ôm sát thắt lưng, kê tay 4D, ngả lưng 135 độ.",
        hinh_anh: "https://picsum.photos/seed/chairx5a/600/600",
        images: [
            "https://picsum.photos/seed/chairx5a/600/600",
            "https://picsum.photos/seed/chairx5b/600/600",
        ],
        ton_kho: 18,
        isFeatured: true,
        isNew: true,
        isBestseller: true,
        soldCount: 112,
        rating: 4.8,
        reviewCount: 1,
        specs: { "Chất liệu": "Lưới thoáng khí + Hợp kim nhôm", "Kê tay": "4D điều chỉnh đa hướng", "Piston": "Class 4 BIFMA", "Bảo hành": "36 tháng" },
        variants: [
            { id: "v-chair-black", name: "Đen Obsidian", price: 4690000, stock: 12 },
            { id: "v-chair-grey", name: "Xám Titan", price: 4790000, stock: 6 },
        ],
    },
    {
        id: "SP013",
        sku: "DF-ARM-01",
        ten: "Arm Màn Hình Khí Nén FlexArm G1",
        gia: 1350000,
        salePrice: 1090000,
        brand: "DeskFlow",
        categorySlug: "phu-kien-man-hinh",
        mo_ta: "Tay nâng màn hình trợ lực khí nén phù hợp màn 17–34 inch, chuẩn VESA 75x75 / 100x100, giấu dây gọn gàng.",
        hinh_anh: "https://picsum.photos/seed/flexarm1/600/600",
        images: ["https://picsum.photos/seed/flexarm1/600/600", "https://picsum.photos/seed/flexarm2/600/600"],
        ton_kho: 42,
        isFeatured: true,
        isNew: false,
        isBestseller: true,
        soldCount: 150,
        rating: 4.9,
        reviewCount: 0,
        specs: { "Kích thước màn": "17 - 34 inch", "Tải trọng": "2 - 9 kg", "Chuẩn VESA": "75x75 / 100x100 mm" },
        variants: [],
    },
    {
        id: "SP014",
        sku: "DF-LAMP-01",
        ten: "Đèn Treo Màn Hình Chống Chói ProBar",
        gia: 980000,
        salePrice: 790000,
        brand: "LumiDesk",
        categorySlug: "phu-kien-man-hinh",
        mo_ta: "Chiếu sáng bất đối xứng không hắt bóng màn hình, điều chỉnh nhiệt độ màu 2700K–6500K bằng núm xoay không dây.",
        hinh_anh: "https://picsum.photos/seed/lightbar1/600/600",
        images: ["https://picsum.photos/seed/lightbar1/600/600"],
        ton_kho: 36,
        isFeatured: false,
        isNew: true,
        isBestseller: false,
        soldCount: 44,
        rating: 4.7,
        reviewCount: 0,
        specs: { "CRI": "Ra > 95", "Nguồn": "USB-C 5V", "Chiều dài": "45 cm" },
        variants: [],
    },
];

function inferCategorySlug(product) {
    if (product.categorySlug) return product.categorySlug;
    const name = String(product.ten || "").toLowerCase();
    if (name.includes("bàn") && !name.includes("phím")) return "ban-lam-viec";
    if (name.includes("ghế")) return "ghe-cong-thai-hoc";
    if (name.includes("màn hình") || name.includes("arm") || name.includes("đèn")) return "phu-kien-man-hinh";
    if (name.includes("balo") || name.includes("lưu trữ")) return "luu-tru-decor";
    if (name.includes("áo") || name.includes("bình")) return "phong-cach-song";
    return "thiet-bi-cong-nghe";
}

function enrichProduct(p, idx, categories) {
    const categorySlug = inferCategorySlug(p);
    const cat = categories.find((c) => c.slug === categorySlug) || categories[0];
    const basePrice = Number(p.gia || p.price || 0);
    return {
        ...p,
        sku: p.sku || `SKU-${String(p.id).toUpperCase()}`,
        brand: p.brand || (idx % 2 === 0 ? "DeskFlow" : "TechCraft"),
        categorySlug,
        categoryName: cat ? cat.name : "Thiết bị công nghệ",
        gia: basePrice,
        salePrice: p.salePrice ?? (idx % 3 === 0 && basePrice > 200000 ? Math.round(basePrice * 0.85) : null),
        images: Array.isArray(p.images) && p.images.length > 0 ? p.images : [p.hinh_anh || `https://picsum.photos/seed/${p.id}/600/600`],
        specs: p.specs || { "Thương hiệu": p.brand || "DeskFlow", "Bảo hành": "12 tháng chính hãng" },
        variants: Array.isArray(p.variants) ? p.variants : [],
        isFeatured: p.isFeatured ?? idx < 6,
        isNew: p.isNew ?? idx >= 5,
        isBestseller: p.isBestseller ?? idx % 2 === 0,
        rating: p.rating ?? 4.8,
        reviewCount: p.reviewCount ?? 0,
        soldCount: p.soldCount ?? (idx + 1) * 12,
        createdAt: p.createdAt || new Date(Date.now() - idx * 86400000).toISOString(),
    };
}

export async function ensureSeedEcommerce() {
    ensureCollections();
    let changed = false;

    if (db.data.categories.length === 0) {
        db.data.categories = DEFAULT_CATEGORIES;
        changed = true;
    }

    const categories = db.data.categories;
    const existingIds = new Set((db.data.products || []).map((p) => p.id));
    for (const extra of EXTRA_PRODUCTS) {
        if (!existingIds.has(extra.id)) {
            db.data.products.push(extra);
            changed = true;
        }
    }

    db.data.products = db.data.products.map((p, idx) => {
        if (!p.categorySlug || !p.sku || !p.images) {
            changed = true;
        }
        return enrichProduct(p, idx, categories);
    });

    if (db.data.vouchers.length === 0) {
        const now = Date.now();
        db.data.vouchers = [
            {
                id: "v-welcome10",
                code: "WELCOME10",
                name: "Ưu đãi thành viên mới 10%",
                discountType: "percent",
                discountValue: 10,
                minOrderAmount: 300000,
                maxDiscountAmount: 250000,
                startsAt: new Date(now - 86400000).toISOString(),
                endsAt: new Date(now + 180 * 86400000).toISOString(),
                usageLimit: 500,
                usedCount: 12,
                isActive: true,
            },
            {
                id: "v-desk50k",
                code: "DESK50K",
                name: "Giảm trực tiếp 50.000đ",
                discountType: "fixed",
                discountValue: 50000,
                minOrderAmount: 500000,
                maxDiscountAmount: 50000,
                startsAt: new Date(now - 86400000).toISOString(),
                endsAt: new Date(now + 180 * 86400000).toISOString(),
                usageLimit: 300,
                usedCount: 5,
                isActive: true,
            },
            {
                id: "v-freeship",
                code: "FREESHIP",
                name: "Miễn phí vận chuyển",
                discountType: "fixed",
                discountValue: 30000,
                minOrderAmount: 400000,
                maxDiscountAmount: 60000,
                startsAt: new Date(now - 86400000).toISOString(),
                endsAt: new Date(now + 180 * 86400000).toISOString(),
                usageLimit: 1000,
                usedCount: 24,
                isActive: true,
            },
        ];
        changed = true;
    }

    if (db.data.rewardCatalog.length === 0) {
        db.data.rewardCatalog = [
            { id: "rw-1", title: "Voucher giảm 50.000đ", pointsCost: 100, discountValue: 50000, minOrderAmount: 300000, description: "Đổi 100 điểm lấy mã giảm 50.000đ cho đơn từ 300.000đ." },
            { id: "rw-2", title: "Voucher giảm 150.000đ", pointsCost: 280, discountValue: 150000, minOrderAmount: 800000, description: "Đổi 280 điểm lấy mã giảm 150.000đ cho đơn từ 800.000đ." },
            { id: "rw-3", title: "Voucher giảm 350.000đ VIP", pointsCost: 600, discountValue: 350000, minOrderAmount: 1500000, description: "Đổi 600 điểm lấy mã giảm 350.000đ cho đơn từ 1.500.000đ." },
        ];
        changed = true;
    }

    if (db.data.blogs.length === 0) {
        db.data.blogs = [
            {
                id: "blog-1",
                slug: "huong-dan-setup-goc-lam-viec-cong-thai-hoc",
                title: "Hướng dẫn setup góc làm việc công thái học chuẩn 90-90-90",
                category: "Công thái học",
                author: "DeskFlow Editorial",
                coverImage: "https://picsum.photos/seed/blogergo1/900/500",
                excerpt: "Điều chỉnh độ cao bàn, ghế và khoảng cách màn hình đúng chuẩn giúp giảm đau mỏi vai gáy khi ngồi 8 tiếng mỗi ngày.",
                content: "<p>Tư thế ngồi chuẩn bắt đầu từ việc giữ khuỷu tay và đầu gối ở góc 90 độ. Mép trên màn hình nên ngang tầm mắt và cách mắt khoảng 50–70cm.</p><p>Kết hợp bàn nâng hạ điện giúp bạn xen kẽ 45 phút ngồi và 15 phút đứng để tăng tuần hoàn máu và sự tập trung.</p>",
                comments: [],
                publishedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
            },
            {
                id: "blog-2",
                slug: "5-meo-quan-ly-day-cap-gon-gang",
                title: "5 mẹo quản lý dây cáp gọn gàng cho bàn làm việc tối giản",
                category: "Setup & Decor",
                author: "Minh Quân",
                coverImage: "https://picsum.photos/seed/blogcable2/900/500",
                excerpt: "Biến mớ dây sạc và dây nguồn chằng chịt thành góc làm việc sạch đẹp chỉ với khay giấu dây và dây rút Velcro.",
                content: "<p>Một chiếc bàn gọn gàng giúp giảm nhiễu thị giác và tăng năng suất rõ rệt. Hãy bắt đầu bằng việc gắn ổ điện dưới gầm bàn và đi dây dọc theo chân bàn.</p>",
                comments: [],
                publishedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
            },
            {
                id: "blog-3",
                slug: "chon-ban-phim-co-phu-hop-van-phong",
                title: "Chọn bàn phím cơ phù hợp cho môi trường văn phòng yên tĩnh",
                category: "Thiết bị công nghệ",
                author: "DeskFlow Lab",
                coverImage: "https://picsum.photos/seed/blogkb3/900/500",
                excerpt: "So sánh switch Linear, Tactile và Silent để gõ êm tay suốt cả ngày mà không ảnh hưởng đồng nghiệp.",
                content: "<p>Switch Silent hoặc Linear có đệm giảm âm là lựa chọn tối ưu cho không gian làm việc chung, kết hợp keycap PBT chống bóng dầu.</p>",
                comments: [],
                publishedAt: new Date(Date.now() - 86400000).toISOString(),
            },
        ];
        changed = true;
    }

    if (db.data.policies.length === 0) {
        db.data.policies = [
            {
                slug: "shipping",
                title: "Chính sách giao hàng",
                content: "<p>Giao hàng tiêu chuẩn toàn quốc trong 2–4 ngày làm việc (miễn phí cho đơn từ 1.000.000đ, phí 30.000đ cho đơn dưới 1.000.000đ).</p><p>Giao hàng nhanh nội thành HN & HCM trong 2–4 giờ với mức phí 60.000đ.</p>",
            },
            {
                slug: "returns",
                title: "Chính sách đổi trả & bảo hành",
                content: "<p>Đổi trả miễn phí trong 15 ngày nếu sản phẩm có lỗi kỹ thuật từ nhà sản xuất. Bảo hành chính hãng 12–36 tháng tùy dòng sản phẩm.</p>",
            },
            {
                slug: "privacy",
                title: "Chính sách bảo mật",
                content: "<p>Mọi thông tin cá nhân, địa chỉ giao hàng và mật khẩu đều được mã hóa và bảo vệ, cam kết không chia sẻ cho bên thứ ba ngoài đơn vị vận chuyển.</p>",
            },
            {
                slug: "terms",
                title: "Điều khoản sử dụng",
                content: "<p>Khi đặt hàng trên hệ thống, khách hàng đồng ý cung cấp thông tin người nhận chính xác để đảm bảo quá trình giao nhận đúng hẹn.</p>",
            },
        ];
        changed = true;
    }

    // Ensure demo admin & customer exist without overwriting existing users
    const users = db.data.users || [];
    const emails = new Set(users.map((u) => u.email));
    if (!emails.has("admin@example.com")) {
        users.push({
            id: randomUUID(),
            email: "admin@example.com",
            name: "Quản trị viên DeskFlow",
            phone: "0901234567",
            passwordHash: await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || "admin123", 10),
            role: "admin",
            status: "active",
            points: 500,
            tier: "Silver",
            addresses: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });
        changed = true;
    }
    if (!emails.has("user@example.com")) {
        users.push({
            id: randomUUID(),
            email: "user@example.com",
            name: "Nguyễn Văn A",
            phone: "0912345678",
            passwordHash: await bcrypt.hash(process.env.SEED_USER_PASSWORD || "user123", 10),
            role: "user",
            status: "active",
            points: 150,
            tier: "Bronze",
            addresses: [
                {
                    id: randomUUID(),
                    label: "Văn phòng",
                    recipientName: "Nguyễn Văn A",
                    recipientPhone: "0912345678",
                    address: "123 Nguyễn Huệ",
                    city: "TP. Hồ Chí Minh",
                    ward: "Phường Bến Nghé",
                    isDefault: true,
                },
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });
        changed = true;
    }
    db.data.users = users;

    if (changed) {
        await saveDb();
    }
}

if (process.argv[1] && process.argv[1].endsWith("seed-ecommerce.js")) {
    ensureSeedEcommerce()
        .then(() => {
            console.log("Seed ecommerce thành công.");
        })
        .catch((err) => {
            console.error("Seed ecommerce lỗi:", err);
            process.exit(1);
        });
}
