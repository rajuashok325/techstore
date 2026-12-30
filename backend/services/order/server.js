require("dotenv").config();
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const pool = require("./db");

const app = express();

app.use(cors());
app.use(express.json());

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({ message: "Access token required" });
    }

    jwt.verify(token, process.env.JWT_SECRET, (error, user) => {
        if (error) {
            return res.status(403).json({ message: "Invalid token" });
        }

        req.user = user;
        next();
    });
}

app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "OK", service: "Order Service", database: "Connected" });
    } catch (error) {
        res.status(500).json({ status: "ERROR", database: "Disconnected" });
    }
});

app.post("/api/orders", authenticateToken, async (req, res) => {
    const { items, totalAmount, shippingAddress } = req.body;

    if (!Array.isArray(items) || items.length === 0 ||
        !Number.isFinite(Number(totalAmount)) || Number(totalAmount) <= 0 ||
        !shippingAddress) {
        return res.status(400).json({ message: "Invalid order details" });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const orderResult = await client.query(
            `INSERT INTO orders (user_id, total_amount, shipping_address, status)
             VALUES ($1, $2, $3, $4) RETURNING *`,
            [req.user.id, Number(totalAmount), shippingAddress, "pending"]
        );

        const order = orderResult.rows[0];

        for (const item of items) {
            const productId = Number(item.productId);
            const quantity = Number(item.quantity);
            const price = Number(item.price);

            if (!Number.isInteger(productId) || productId <= 0 ||
                !Number.isInteger(quantity) || quantity <= 0 ||
                !Number.isFinite(price) || price <= 0) {
                throw new Error("Invalid order item");
            }

            const productResult = await client.query(
                "SELECT name FROM products WHERE id = $1",
                [productId]
            );

            if (productResult.rows.length === 0) {
                throw new Error(`Product ${productId} not found`);
            }

            await client.query(
                `INSERT INTO order_items
                 (order_id, product_name, quantity, unit_price)
                 VALUES ($1, $2, $3, $4)`,
                [order.id, productResult.rows[0].name, quantity, price]
            );
        }

        await client.query("COMMIT");

        res.status(201).json({
            message: "Order placed successfully",
            order
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Create order error:", error.message);
        res.status(400).json({ message: error.message });
    } finally {
        client.release();
    }
});

app.get("/api/orders/my-orders", authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT o.*,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'productName', oi.product_name,
                            'quantity', oi.quantity,
                            'price', oi.unit_price
                        )
                    ) FILTER (WHERE oi.id IS NOT NULL),
                    '[]'
                ) AS items
             FROM orders o
             LEFT JOIN order_items oi ON oi.order_id = o.id
             WHERE o.user_id = $1
             GROUP BY o.id
             ORDER BY o.created_at DESC`,
            [req.user.id]
        );

        res.json(result.rows);
    } catch (error) {
        console.error("Get orders error:", error.message);
        res.status(500).json({ message: "Failed to fetch orders" });
    }
});

const PORT = process.env.PORT || 3004;

app.listen(PORT, () => {
    console.log(`Order Service running on port ${PORT}`);
});
