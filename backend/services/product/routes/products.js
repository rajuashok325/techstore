const express = require("express");
const { authenticateToken, requireAdmin } = require("../middleware/auth");
const { slugify } = require("../../../shared/slugify");

const ORDER_BY = {
    name_asc: "p.name ASC",
    name_desc: "p.name DESC",
    price_asc: "summary.price ASC NULLS LAST, p.name ASC",
    price_desc: "summary.price DESC NULLS LAST, p.name ASC",
    newest: "p.created_at DESC"
};
const PRODUCT_QUERY = `
    SELECT p.id, p.slug, p.name, p.description, p.image_url AS "imageUrl",
           p.images, p.specifications, p.source_url AS "sourceUrl",
           c.name AS category, c.slug AS "categorySlug",
           summary.price, summary.stock, summary.availability,
           COALESCE(variants.items, '[]'::json) AS variants
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN LATERAL (
        SELECT MIN(v.price) AS price, MAX(i.quantity) AS stock,
               CASE
                   WHEN MAX(i.quantity) > 0 THEN 'in_stock'
                   WHEN COUNT(i.variant_id) = 0 OR BOOL_OR(i.quantity IS NULL) THEN 'unknown'
                   ELSE 'out_of_stock'
               END AS availability
        FROM product_variants v
        LEFT JOIN inventory i ON i.variant_id = v.id
        WHERE v.product_id = p.id AND v.is_active = TRUE
    ) summary ON TRUE
    LEFT JOIN LATERAL (
        SELECT JSON_AGG(JSON_BUILD_OBJECT(
            'id', v.id, 'label', v.label, 'colour', v.colour, 'storage', v.storage,
            'price', v.price, 'stock', i.quantity,
            'availability', CASE
                WHEN i.quantity > 0 THEN 'in_stock'
                WHEN i.variant_id IS NULL OR i.quantity IS NULL THEN 'unknown'
                ELSE 'out_of_stock'
            END
        ) ORDER BY v.id) AS items
        FROM product_variants v
        LEFT JOIN inventory i ON i.variant_id = v.id
        WHERE v.product_id = p.id AND v.is_active = TRUE
    ) variants ON TRUE
`;

function createProductRoutes({ db }) {
    const router = express.Router();

    async function list(req, res) {
        const values = [];
        const filters = ["p.is_active = TRUE"];
        if (typeof req.query.category === "string" && req.query.category.trim()) {
            values.push(req.query.category.trim().toLowerCase());
            filters.push(`(LOWER(c.name) = $${values.length} OR c.slug = $${values.length})`);
        }
        if (typeof req.query.q === "string" && req.query.q.trim()) {
            values.push(`%${req.query.q.trim().slice(0, 100)}%`);
            filters.push(`(p.name ILIKE $${values.length} OR p.description ILIKE $${values.length})`);
        }
        const sort = ORDER_BY[req.query.sort] || ORDER_BY.name_asc;
        const result = await db.query(
            `${PRODUCT_QUERY} WHERE ${filters.join(" AND ")} ORDER BY ${sort}`,
            values
        );
        return res.json({ success: true, count: result.rowCount, products: result.rows });
    }

    router.get("/search", async (req, res) => {
        if (typeof req.query.q !== "string" || !req.query.q.trim()) {
            return res.status(400).json({ success: false, message: "Search query q is required" });
        }
        return list(req, res);
    });

    router.get("/", list);

    router.get("/:id/variants", async (req, res) => {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) {
            return res.status(400).json({ success: false, message: "Invalid product id" });
        }
        const result = await db.query(
            `SELECT v.id, v.label, v.colour, v.storage, v.price, i.quantity AS stock,
                    CASE WHEN i.quantity > 0 THEN 'in_stock'
                         WHEN i.variant_id IS NULL OR i.quantity IS NULL THEN 'unknown'
                         ELSE 'out_of_stock' END AS availability
             FROM product_variants v
             JOIN products p ON p.id = v.product_id AND p.is_active = TRUE
             LEFT JOIN inventory i ON i.variant_id = v.id
             WHERE v.product_id = $1 AND v.is_active = TRUE ORDER BY v.id`,
            [id]
        );
        if (!result.rowCount) {
            const product = await db.query("SELECT id FROM products WHERE id = $1 AND is_active = TRUE", [id]);
            if (!product.rowCount) return res.status(404).json({ success: false, message: "Product not found" });
        }
        return res.json({ success: true, count: result.rowCount, variants: result.rows });
    });

    router.get("/:id", async (req, res) => {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) {
            return res.status(400).json({ success: false, message: "Invalid product id" });
        }
        const result = await db.query(
            `${PRODUCT_QUERY} WHERE p.id = $1 AND p.is_active = TRUE`,
            [id]
        );
        if (!result.rowCount) return res.status(404).json({ success: false, message: "Product not found" });
        return res.json({ success: true, product: result.rows[0] });
    });

    router.post("/", authenticateToken, requireAdmin, async (req, res) => {
        const { name, description, category, price, stock } = req.body || {};
        const parsedPrice = Number(price);
        const parsedStock = Number(stock);
        if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 160 ||
            typeof description !== "string" || description.trim().length < 3 || description.length > 5000 ||
            typeof category !== "string" || category.trim().length < 2 || category.trim().length > 80 ||
            !Number.isFinite(parsedPrice) || parsedPrice <= 0 ||
            !Number.isSafeInteger(parsedStock) || parsedStock < 0) {
            return res.status(400).json({ success: false, message: "Valid name, description, category, positive price and non-negative stock are required" });
        }

        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const categorySlug = slugify(category);
            await client.query(
                `INSERT INTO categories (name, slug) VALUES ($1, $2)
                 ON CONFLICT (slug) DO NOTHING`,
                [category.trim(), categorySlug]
            );
            const categoryResult = await client.query(
                "SELECT id FROM categories WHERE slug = $1",
                [categorySlug]
            );
            const productSlug = slugify(name);
            const productResult = await client.query(
                `INSERT INTO products
                    (category_id, slug, name, description, source_url, specifications)
                 VALUES ($1,$2,$3,$4,$5,'[]'::jsonb)
                 RETURNING id, name, description`,
                [categoryResult.rows[0].id, productSlug, name.trim(), description.trim(),
                    typeof req.body.sourceUrl === "string" ? req.body.sourceUrl.trim() : null]
            );
            const product = productResult.rows[0];
            const variant = await client.query(
                `INSERT INTO product_variants (product_id, variant_key, label, price)
                 VALUES ($1, 'default', 'Standard configuration', $2) RETURNING id`,
                [product.id, parsedPrice]
            );
            await client.query(
                "INSERT INTO inventory (variant_id, quantity) VALUES ($1, $2)",
                [variant.rows[0].id, parsedStock]
            );
            await client.query("COMMIT");
            return res.status(201).json({ success: true, product: { ...product, category, price: parsedPrice, stock: parsedStock } });
        } catch (error) {
            await client.query("ROLLBACK");
            if (error.code === "23505") return res.status(409).json({ success: false, message: "A product with this name already exists" });
            throw error;
        } finally {
            client.release();
        }
    });

    router.delete("/:id", authenticateToken, requireAdmin, async (req, res) => {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid product id" });
        const result = await db.query(
            "UPDATE products SET is_active = FALSE, updated_at = NOW() WHERE id = $1 AND is_active = TRUE RETURNING id",
            [id]
        );
        if (!result.rowCount) return res.status(404).json({ success: false, message: "Product not found" });
        return res.json({ success: true, message: "Product archived" });
    });

    return router;
}

function createAdminRoutes({ db }) {
    const adminRouter = express.Router();
    adminRouter.use(authenticateToken, requireAdmin);

    adminRouter.get("/dashboard", async (req, res) => {
        const [products, users, orders, sales, recent] = await Promise.all([
            db.query("SELECT COUNT(*)::int AS count FROM products WHERE is_active = TRUE"),
            db.query("SELECT COUNT(*)::int AS count FROM users"),
            db.query("SELECT COUNT(*)::int AS count FROM orders"),
            db.query("SELECT COALESCE(SUM(amount), 0)::numeric AS total FROM payments WHERE status = 'succeeded'"),
            db.query(
                `SELECT o.id, u.name AS "customerName", o.total_amount AS amount, o.status
                 FROM orders o JOIN users u ON u.id = o.user_id
                 ORDER BY o.created_at DESC LIMIT 10`
            )
        ]);
        return res.json({
            totalProducts: products.rows[0].count,
            totalUsers: users.rows[0].count,
            totalOrders: orders.rows[0].count,
            totalSales: Number(sales.rows[0].total),
            recentOrders: recent.rows
        });
    });
    return adminRouter;
}

module.exports = { createProductRoutes, createAdminRoutes, PRODUCT_QUERY };
