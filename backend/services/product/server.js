require("dotenv").config();
const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "OK", service: "Product Service", database: "Connected" });
    } catch (error) {
        res.status(500).json({ status: "ERROR", database: "Disconnected" });
    }
});

const productQuery = `
    SELECT
        p.id,
        p.name,
        c.name AS category,
        p.description,
        p.price,
        p.image_url,
        COALESCE(SUM(i.quantity), 0)::int AS stock
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN product_variants pv ON pv.product_id = p.id
    LEFT JOIN inventory i ON i.variant_id = pv.id
`;

app.get("/api/products", async (req, res) => {
    try {
        const result = await pool.query(`
            ${productQuery}
            GROUP BY p.id, c.name
            ORDER BY p.id
        `);

        res.json(result.rows);
    } catch (error) {
        console.error("Get products error:", error.message);
        res.status(500).json({ message: "Failed to fetch products" });
    }
});

app.get("/api/products/:id", async (req, res) => {
    try {
        const result = await pool.query(`
            ${productQuery}
            WHERE p.id = $1
            GROUP BY p.id, c.name
        `, [req.params.id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error("Get product error:", error.message);
        res.status(500).json({ message: "Failed to fetch product" });
    }
});

const PORT = process.env.PORT || 3003;

app.listen(PORT, () => {
    console.log(`Product Service running on port ${PORT}`);
});
