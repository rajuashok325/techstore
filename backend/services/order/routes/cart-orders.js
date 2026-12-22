const express = require("express");
const { authenticateToken, requireAdmin } = require("../middleware/auth");
const { amountToCents, centsToAmount } = require("./money");

function deliveryFeeCents() {
    if (process.env.DELIVERY_FEE === undefined || process.env.DELIVERY_FEE === "") return null;
    return amountToCents(process.env.DELIVERY_FEE);
}

async function ensureCart(db, userId, client = db) {
    const result = await client.query(
        `INSERT INTO carts (user_id) VALUES ($1)
         ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
         RETURNING id`,
        [userId]
    );
    return result.rows[0].id;
}

async function readCart(db, userId) {
    const cartResult = await db.query("SELECT id FROM carts WHERE user_id = $1", [userId]);
    if (!cartResult.rowCount) {
        return { items: [], subtotal: "0.00", deliveryFee: deliveryFeeCents() === null ? null : centsToAmount(deliveryFeeCents()), total: null };
    }

    const cartId = cartResult.rows[0].id;
    const [itemsResult, totalsResult] = await Promise.all([
        db.query(
            `SELECT ci.id AS "cartItemId", ci.quantity, p.id AS "productId", p.name,
                    c.name AS category, p.image_url AS image, v.id AS "variantId",
                    v.label AS "variantLabel", v.colour AS colour, v.storage AS storage,
                    v.price::text AS price, i.quantity AS "availableStock",
                    CASE WHEN i.quantity > 0 THEN 'in_stock'
                         WHEN i.variant_id IS NULL OR i.quantity IS NULL THEN 'unknown'
                         ELSE 'out_of_stock' END AS availability
             FROM cart_items ci
             JOIN product_variants v ON v.id = ci.variant_id
             JOIN products p ON p.id = v.product_id
             JOIN categories c ON c.id = p.category_id
             JOIN inventory i ON i.variant_id = v.id
             WHERE ci.cart_id = $1
             ORDER BY ci.id`,
            [cartId]
        ),
        db.query(
            `SELECT CASE WHEN COUNT(*) = COUNT(v.price) THEN COALESCE(SUM(v.price * ci.quantity), 0)::text
                         ELSE NULL END AS subtotal
             FROM cart_items ci
             JOIN product_variants v ON v.id = ci.variant_id
             WHERE ci.cart_id = $1`,
            [cartId]
        )
    ]);

    const fee = deliveryFeeCents();
    const subtotal = totalsResult.rows[0].subtotal;
    const total = subtotal !== null && fee !== null
        ? centsToAmount(amountToCents(subtotal) + fee)
        : null;
    return {
        items: itemsResult.rows,
        subtotal,
        deliveryFee: fee === null ? null : centsToAmount(fee),
        total
    };
}

function createCartOrderRoutes({ db }) {
    const router = express.Router();
    const adminRouter = express.Router();

    router.get("/cart", authenticateToken, async (req, res) => {
        const cart = await readCart(db, req.user.id);
        return res.json({ success: true, cart });
    });

    router.post("/cart/items", authenticateToken, async (req, res) => {
        const variantId = Number(req.body?.variantId);
        const quantity = Number(req.body?.quantity ?? 1);
        if (!Number.isSafeInteger(variantId) || variantId < 1 ||
            !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
            return res.status(400).json({ success: false, message: "A valid variantId and quantity from 1 to 99 are required" });
        }

        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const variant = await client.query(
                `SELECT v.id, v.price, i.quantity AS stock
                 FROM product_variants v
                 JOIN products p ON p.id = v.product_id AND p.is_active = TRUE
                 JOIN inventory i ON i.variant_id = v.id
                 WHERE v.id = $1 AND v.is_active = TRUE
                 FOR UPDATE OF v, i`,
                [variantId]
            );
            if (!variant.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Product variant not found" });
            }
            const selected = variant.rows[0];
            if (selected.price === null || selected.stock === null) {
                await client.query("ROLLBACK");
                return res.status(409).json({ success: false, message: "Verified price and stock are not available for this variant" });
            }
            if (selected.stock < quantity) {
                await client.query("ROLLBACK");
                return res.status(409).json({ success: false, message: "Requested quantity is not available" });
            }

            const cartId = await ensureCart(db, req.user.id, client);
            const current = await client.query(
                `SELECT quantity FROM cart_items WHERE cart_id = $1 AND variant_id = $2 FOR UPDATE`,
                [cartId, variantId]
            );
            const nextQuantity = (current.rows[0]?.quantity || 0) + quantity;
            if (nextQuantity > selected.stock) {
                await client.query("ROLLBACK");
                return res.status(409).json({ success: false, message: "Requested quantity exceeds available stock" });
            }
            await client.query(
                `INSERT INTO cart_items (cart_id, variant_id, quantity)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (cart_id, variant_id)
                 DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = NOW()`,
                [cartId, variantId, nextQuantity]
            );
            await client.query("COMMIT");
            return res.status(current.rowCount ? 200 : 201).json({
                success: true,
                cart: await readCart(db, req.user.id)
            });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    });

    router.put("/cart/items/:id", authenticateToken, async (req, res) => {
        const itemId = Number(req.params.id);
        const quantity = Number(req.body?.quantity);
        if (!Number.isSafeInteger(itemId) || itemId < 1 ||
            !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
            return res.status(400).json({ success: false, message: "A valid item id and quantity from 1 to 99 are required" });
        }
        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const item = await client.query(
                `SELECT ci.id, v.id AS variant_id, i.quantity AS stock
                 FROM cart_items ci JOIN carts c ON c.id = ci.cart_id
                 JOIN product_variants v ON v.id = ci.variant_id
                 JOIN inventory i ON i.variant_id = v.id
                 WHERE ci.id = $1 AND c.user_id = $2
                 FOR UPDATE OF ci, i`,
                [itemId, req.user.id]
            );
            if (!item.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Cart item not found" });
            }
            if (item.rows[0].stock === null || item.rows[0].stock < quantity) {
                await client.query("ROLLBACK");
                return res.status(409).json({ success: false, message: "Requested quantity is not available" });
            }
            await client.query(
                "UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2",
                [quantity, itemId]
            );
            await client.query("COMMIT");
            return res.json({ success: true, cart: await readCart(db, req.user.id) });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    });

    router.delete("/cart/items/:id", authenticateToken, async (req, res) => {
        const itemId = Number(req.params.id);
        if (!Number.isSafeInteger(itemId) || itemId < 1) {
            return res.status(400).json({ success: false, message: "Invalid cart item id" });
        }
        const result = await db.query(
            `DELETE FROM cart_items ci USING carts c
             WHERE ci.cart_id = c.id AND c.user_id = $1 AND ci.id = $2
             RETURNING ci.id`,
            [req.user.id, itemId]
        );
        if (!result.rowCount) return res.status(404).json({ success: false, message: "Cart item not found" });
        return res.json({ success: true, cart: await readCart(db, req.user.id) });
    });

    router.delete("/cart", authenticateToken, async (req, res) => {
        await db.query(
            "DELETE FROM cart_items ci USING carts c WHERE ci.cart_id = c.id AND c.user_id = $1",
            [req.user.id]
        );
        return res.json({ success: true, cart: await readCart(db, req.user.id) });
    });

    async function checkout(req, res) {
        const addressId = Number(req.body?.addressId);
        if (!Number.isSafeInteger(addressId) || addressId < 1) {
            return res.status(400).json({ success: false, message: "A saved delivery address is required" });
        }
        const fee = deliveryFeeCents();
        if (fee === null) {
            return res.status(503).json({ success: false, message: "Delivery pricing is not configured" });
        }

        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const addressResult = await client.query(
                `SELECT id, recipient_name, phone, street_address, city, region, postal_code, country
                 FROM user_addresses WHERE id = $1 AND user_id = $2 FOR SHARE`,
                [addressId, req.user.id]
            );
            if (!addressResult.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Delivery address not found" });
            }

            const cartId = await ensureCart(db, req.user.id, client);
            const cartItems = await client.query(
                `SELECT id, variant_id, quantity
                 FROM cart_items
                 WHERE cart_id = $1
                 ORDER BY variant_id NULLS FIRST, id
                 FOR UPDATE`,
                [cartId]
            );
            if (!cartItems.rowCount) {
                await client.query("ROLLBACK");
                return res.status(400).json({ success: false, message: "Your cart is empty" });
            }

            const validatedItems = [];
            for (const cartItem of cartItems.rows) {
                const itemLabel = `Cart item ${cartItem.id}`;
                const rejectItem = async reason => {
                    await client.query("ROLLBACK");
                    return res.status(409).json({
                        success: false,
                        message: `${itemLabel} (variant ${cartItem.variant_id ?? "unknown"}): ${reason}`,
                        cartItemId: cartItem.id,
                        variantId: cartItem.variant_id
                    });
                };
                if (!Number.isSafeInteger(cartItem.id) || cartItem.id < 1 ||
                    !Number.isSafeInteger(cartItem.quantity) || cartItem.quantity < 1) {
                    return await rejectItem("The cart item has an invalid identifier or quantity.");
                }
                if (!Number.isSafeInteger(cartItem.variant_id) || cartItem.variant_id < 1) {
                    return await rejectItem("The cart item has an invalid product variant.");
                }

                const variantResult = await client.query(
                    `SELECT id, product_id, price, label, is_active
                     FROM product_variants WHERE id = $1 FOR UPDATE`,
                    [cartItem.variant_id]
                );
                if (!variantResult.rowCount) {
                    return await rejectItem("The product variant no longer exists.");
                }
                const variant = variantResult.rows[0];
                if (!variant.is_active) {
                    return await rejectItem("The product variant is inactive.");
                }

                const productResult = await client.query(
                    "SELECT id, name, is_active FROM products WHERE id = $1 FOR UPDATE",
                    [variant.product_id]
                );
                if (!productResult.rowCount) {
                    return await rejectItem("The product no longer exists.");
                }
                const product = productResult.rows[0];
                if (!product.is_active) {
                    return await rejectItem("The product is inactive.");
                }

                const inventoryResult = await client.query(
                    "SELECT quantity FROM inventory WHERE variant_id = $1 FOR UPDATE",
                    [cartItem.variant_id]
                );
                if (!inventoryResult.rowCount) {
                    return await rejectItem("The inventory record is missing.");
                }
                const stock = inventoryResult.rows[0].quantity;
                const unitPrice = amountToCents(variant.price);
                if (unitPrice === null) {
                    return await rejectItem("A verified product price is unavailable.");
                }
                if (!Number.isSafeInteger(stock) || stock < 0) {
                    return await rejectItem("The inventory quantity is invalid.");
                }
                if (stock < cartItem.quantity) {
                    return await rejectItem(`Only ${stock} unit(s) are available.`);
                }

                validatedItems.push({
                    ...cartItem,
                    price: String(variant.price),
                    unitPrice,
                    label: variant.label,
                    product_id: product.id,
                    product_name: product.name,
                    stock
                });
            }

            const subtotal = validatedItems.reduce((sum, item) => {
                return sum + item.unitPrice * BigInt(item.quantity);
            }, 0n);
            const total = subtotal + fee;
            const address = addressResult.rows[0];
            const shippingAddress = {
                recipientName: address.recipient_name,
                phone: address.phone,
                streetAddress: address.street_address,
                city: address.city,
                region: address.region,
                postalCode: address.postal_code,
                country: address.country
            };
            const currency = process.env.CURRENCY || "INR";
            const orderResult = await client.query(
                `INSERT INTO orders
                    (user_id, address_id, shipping_address, currency, subtotal_amount, delivery_fee, total_amount, status)
                 VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,'pending_payment')
                 RETURNING id, user_id AS "userId", total_amount AS "totalAmount",
                           currency, status, created_at AS "createdAt"`,
                [
                    req.user.id, addressId, JSON.stringify(shippingAddress), currency,
                    centsToAmount(subtotal), centsToAmount(fee), centsToAmount(total)
                ]
            );
            const order = orderResult.rows[0];
            for (const item of validatedItems) {
                await client.query(
                    `INSERT INTO order_items
                        (order_id, product_id, variant_id, product_name, variant_label, unit_price, quantity, line_total)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
                    [
                        order.id, item.product_id, item.variant_id, item.product_name,
                        item.label, centsToAmount(item.unitPrice), item.quantity,
                        centsToAmount(item.unitPrice * BigInt(item.quantity))
                    ]
                );
                const updated = await client.query(
                    `UPDATE inventory SET quantity = quantity - $1, updated_at = NOW()
                     WHERE variant_id = $2 AND quantity >= $1 RETURNING quantity`,
                    [item.quantity, item.variant_id]
                );
                if (!updated.rowCount) throw new Error("Inventory changed during order creation");
                await client.query(
                    "INSERT INTO stock_movements (variant_id, order_id, quantity_delta, reason) VALUES ($1,$2,$3,'order_reservation')",
                    [item.variant_id, order.id, -item.quantity]
                );
            }
            await client.query(
                "INSERT INTO payments (order_id, amount, currency, status) VALUES ($1,$2,$3,'pending')",
                [order.id, centsToAmount(total), currency]
            );
            await client.query(
                "INSERT INTO shipments (order_id, status) VALUES ($1,'pending')",
                [order.id]
            );
            await client.query("DELETE FROM cart_items WHERE cart_id = $1", [cartId]);
            await client.query("COMMIT");
            return res.status(201).json({
                success: true,
                message: "Order recorded; payment is still pending",
                order: { ...order, paymentStatus: "pending", items: validatedItems.map(item => ({
                    productId: item.product_id,
                    productName: item.product_name,
                    variantId: item.variant_id,
                    variant: item.label,
                    quantity: item.quantity,
                    unitPrice: item.price
                })) }
            });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }

    router.post("/orders/checkout", authenticateToken, checkout);
    router.post("/orders", authenticateToken, checkout);

    router.get("/orders/my-orders", authenticateToken, async (req, res) => {
        const result = await db.query(
            `SELECT o.id, o.total_amount AS "totalAmount", o.currency, o.status,
                    o.created_at AS "createdAt", pay.status AS "paymentStatus",
                    COALESCE(items.data, '[]'::json) AS items
             FROM orders o
             LEFT JOIN LATERAL (
                 SELECT status FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1
             ) pay ON TRUE
             LEFT JOIN LATERAL (
                 SELECT JSON_AGG(JSON_BUILD_OBJECT(
                     'productId', oi.product_id, 'name', oi.product_name,
                     'variant', oi.variant_label, 'quantity', oi.quantity,
                     'unitPrice', oi.unit_price, 'lineTotal', oi.line_total
                 ) ORDER BY oi.id) AS data
                 FROM order_items oi WHERE oi.order_id = o.id
             ) items ON TRUE
             WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
            [req.user.id]
        );
        return res.json({ success: true, count: result.rowCount, orders: result.rows });
    });

    router.get("/orders/:id", authenticateToken, async (req, res) => {
        const orderId = Number(req.params.id);
        if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ success: false, message: "Invalid order id" });
        const result = await db.query(
            `SELECT o.id, o.total_amount AS "totalAmount", o.subtotal_amount AS "subtotalAmount",
                    o.delivery_fee AS "deliveryFee", o.currency, o.status,
                    o.shipping_address AS "shippingAddress", o.created_at AS "createdAt",
                    pay.status AS "paymentStatus", COALESCE(items.data, '[]'::json) AS items
             FROM orders o
             LEFT JOIN LATERAL (
                 SELECT status FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1
             ) pay ON TRUE
             LEFT JOIN LATERAL (
                 SELECT JSON_AGG(JSON_BUILD_OBJECT(
                     'productId', oi.product_id, 'name', oi.product_name,
                     'variant', oi.variant_label, 'quantity', oi.quantity,
                     'unitPrice', oi.unit_price, 'lineTotal', oi.line_total
                 ) ORDER BY oi.id) AS data
                 FROM order_items oi WHERE oi.order_id = o.id
             ) items ON TRUE
             WHERE o.id = $1 AND o.user_id = $2`,
            [orderId, req.user.id]
        );
        if (!result.rowCount) return res.status(404).json({ success: false, message: "Order not found" });
        return res.json({ success: true, order: result.rows[0] });
    });

    adminRouter.use(authenticateToken, requireAdmin);
    adminRouter.get("/orders", async (req, res) => {
        const result = await db.query(
            `SELECT o.id, o.user_id, u.name AS customer_name, o.total_amount,
                    o.status, o.created_at,
                    COALESCE(pay.status, 'pending') AS payment_status
             FROM orders o JOIN users u ON u.id = o.user_id
             LEFT JOIN LATERAL (
                 SELECT status FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1
             ) pay ON TRUE
             ORDER BY o.created_at DESC`
        );
        return res.json({ success: true, count: result.rowCount, orders: result.rows });
    });

    adminRouter.patch("/orders/:id/status", async (req, res) => {
        const orderId = Number(req.params.id);
        const status = req.body?.status;
        const allowed = new Set(["processing", "shipped", "completed", "cancelled"]);
        if (!Number.isSafeInteger(orderId) || orderId < 1 || !allowed.has(status)) {
            return res.status(400).json({ success: false, message: "Invalid order id or status" });
        }
        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const orderResult = await client.query(
                `SELECT id, status FROM orders WHERE id = $1 FOR UPDATE`,
                [orderId]
            );
            if (!orderResult.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Order not found" });
            }
            const currentStatus = orderResult.rows[0].status;
            if (status !== "cancelled") {
                const payment = await client.query(
                    "SELECT 1 FROM payments WHERE order_id = $1 AND status = 'succeeded' LIMIT 1",
                    [orderId]
                );
                if (!payment.rowCount) {
                    await client.query("ROLLBACK");
                    return res.status(409).json({ success: false, message: "Order cannot be fulfilled until payment is confirmed" });
                }
            }
            if (status === "cancelled" && currentStatus !== "cancelled") {
                if (currentStatus !== "pending_payment") {
                    await client.query("ROLLBACK");
                    return res.status(409).json({ success: false, message: "Only unpaid pending orders can be cancelled this way" });
                }
                const items = await client.query(
                    "SELECT variant_id, quantity FROM order_items WHERE order_id = $1 FOR UPDATE",
                    [orderId]
                );
                for (const item of items.rows) {
                    await client.query(
                        "UPDATE inventory SET quantity = quantity + $1, updated_at = NOW() WHERE variant_id = $2",
                        [item.quantity, item.variant_id]
                    );
                    await client.query(
                        "INSERT INTO stock_movements (variant_id, order_id, quantity_delta, reason) VALUES ($1,$2,$3,'order_cancellation')",
                        [item.variant_id, orderId, item.quantity]
                    );
                }
                await client.query(
                    "UPDATE payments SET status = 'cancelled', updated_at = NOW() WHERE order_id = $1 AND status = 'pending'",
                    [orderId]
                );
                await client.query(
                    "UPDATE shipments SET status = 'cancelled', updated_at = NOW() WHERE order_id = $1",
                    [orderId]
                );
            }
            const updated = await client.query(
                "UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status",
                [status, orderId]
            );
            await client.query("COMMIT");
            return res.json({ success: true, order: updated.rows[0] });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    });

    return { router, adminRouter };
}

module.exports = { createCartOrderRoutes, readCart };
