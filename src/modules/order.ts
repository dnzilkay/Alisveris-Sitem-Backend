import { Router } from "express";
import cors from "cors";
import { currentUser, isAdmin, requireAuth } from "../middleware/auth";
import prisma from "../prisma";

const router = Router();

router.use(
    cors({
        origin: "http://localhost:5173", // Frontend URL
        methods: ["GET", "POST", "PUT", "DELETE"],
        credentials: true,
    })
);
type Item = {
    productId: number;
    quantity: number;
};

const CANCELLED = "İptal Edildi";
const CLOSED_STATUSES = ["Teslim Edildi", CANCELLED];

// İstemcinin düzeltebileceği sipariş hataları (400 döner)
class OrderError extends Error {}

const isValidItem = (item: any): item is Item =>
    Number.isInteger(item?.productId) && Number.isInteger(item?.quantity) && item.quantity > 0;


// Siparişleri Listeleme
// Admin tüm siparişleri, diğer kullanıcılar yalnızca kendi siparişlerini görür.
router.get("/", requireAuth, async (req, res) => {
    const user = currentUser(res)!;
    const userId = isAdmin(user) ? req.query.userId : user.id;

    try {
        const orders = await prisma.order.findMany({
            where: userId ? { userId: Number(userId) } : undefined,
            include: {
                items: {
                    include: { Product: true },
                },
                User: true,
            },
        });

        res.json(orders);
    } catch (error) {
        console.error("Tüm Siparişler Alınırken Hata:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Sipariş Detayı Getirme
//@ts-ignore
router.get("/:id", requireAuth, async (req, res) => {
    const { id } = req.params;
    const user = currentUser(res)!;

    try {
        const order = await prisma.order.findUnique({
            where: { id: Number(id) },
            include: {
                items: {
                    include: { Product: true },
                },
                User: true,
            },
        });

        // Başkasının siparişinin var olduğunu belli etmemek için 403 yerine 404
        if (!order || (order.userId !== user.id && !isAdmin(user))) {
            return res.status(404).json({ error: "Order not found" });
        }

        res.json(order);
    } catch (error) {
        console.error("Sipariş Detayı Alınırken Hata:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Yeni Sipariş Oluşturma
// Sipariş, token sahibi adına açılır; yalnızca admin başka bir userId verebilir.
// Toplam, veritabanındaki ürün fiyatlarından hesaplanır; istemcinin gönderdiği tutar yok sayılır.
//@ts-ignore
router.post("/", requireAuth, async (req, res) => {
    const { userId, items, deliveryAddress, paymentType } = req.body;
    const user = currentUser(res)!;
    const ownerId = isAdmin(user) && userId != null ? Number(userId) : user.id;

    if (!Array.isArray(items) || items.length === 0 || !items.every(isValidItem)) {
        return res.status(400).json({ error: "Invalid order items" });
    }

    try {
        // Stok düşme ve sipariş kaydı birlikte tamamlanır ya da birlikte geri alınır.
        const newOrder = await prisma.$transaction(async (tx) => {
            let total = 0;

            for (const { productId, quantity } of items) {
                const product = await tx.product.findUnique({
                    where: { id: productId },
                    select: { price: true },
                });
                if (!product) {
                    throw new OrderError(`Product with ID ${productId} not found.`);
                }

                const { count } = await tx.product.updateMany({
                    where: { id: productId, stock: { gte: quantity } },
                    data: { stock: { decrement: quantity } },
                });

                if (count === 0) {
                    throw new OrderError(`Insufficient stock for product ID: ${productId}`);
                }

                total += product.price * quantity;
            }

            return tx.order.create({
                data: {
                    userId: ownerId,
                    deliveryAddress,
                    paymentType,
                    status: "Ödeme Bekleniyor",
                    items: {
                        create: items.map(({ productId, quantity }: Item) => ({ productId, quantity })),
                    },
                    price: Math.round(total * 100) / 100,
                },
                include: {
                    items: {
                        include: { Product: true },
                    },
                },
            });
        });

        res.status(201).json(newOrder);
    } catch (error) {
        if (error instanceof OrderError) {
            return res.status(400).json({ error: error.message });
        }
        console.error("Sipariş Oluşturulurken Hata:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});


// Sipariş Durumunu Güncelleme
// Admin her duruma geçirebilir; sipariş sahibi yalnızca açık siparişini iptal edebilir.
//@ts-ignore
router.put("/:id", requireAuth, async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const user = currentUser(res)!;

    try {
        const order = await prisma.order.findUnique({ where: { id: Number(id) } });

        if (!order || (order.userId !== user.id && !isAdmin(user))) {
            return res.status(404).json({ error: "Order not found" });
        }

        const canCancel = status === CANCELLED && !CLOSED_STATUSES.includes(order.status);
        if (!isAdmin(user) && !canCancel) {
            return res.status(403).json({ error: "Access denied" });
        }

        const updatedOrder = await prisma.order.update({
            where: { id: Number(id) },
            data: { status },
        });

        res.json(updatedOrder);
    } catch (error) {
        console.error("Sipariş Durumu Güncellenirken Hata:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

export default router;
