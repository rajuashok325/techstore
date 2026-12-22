const express = require("express");
const { authenticateToken, requireAdmin } = require("../middleware/auth");
const { slugify } = require("../../../shared/slugify");

function appleUrl(value, required = false) {
    if (value === undefined || value === null || value === "") {
        return required ? undefined : null;
    }
    if (typeof value !== "string" || value.length > 2048) return undefined;
    try {
        const url = new URL(value);
        if (url.protocol !== "https:" ||
            url.username || url.password ||
            (url.hostname !== "apple.com" && !url.hostname.endsWith(".apple.com"))) {
            return undefined;
        }
        return url.href;
    } catch {
        return undefined;
    }
}

function nullablePrice(value) {
    if (value === undefined || value === null || value === "") return { valid: true, value: null };
    const text = String(value).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(text) ||
        Number(text) <= 0 || Number(text) > 9999999999.99) {
        return { valid: false, value: null };
    }
    return { valid: true, value: text };
}

function nullableStock(value) {
    if (value === undefined || value === null || value === "") return { valid: true, value: null };
    const text = String(value).trim();
    if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) > 2147483647) {
        return { valid: false, value: null };
    }
    return { valid: true, value: Number(text) };
}

function productImages(value) {
    if (value === undefined) return { valid: true, value: [] };
    if (!Array.isArray(value) || value.length > 12) return { valid: false, value: [] };
    const images = value.map(image => appleUrl(image, true));
    return images.every(Boolean) ? { valid: true, value: images } : { valid: false, value: [] };
}

function productSpecifications(value) {
    if (value === undefined) return { valid: true, value: [] };
    if (!Array.isArray(value) || value.length > 80) return { valid: false, value: [] };
    const specifications = [];
    for (const item of value) {
        if (!item || typeof item !== "object" || Array.isArray(item) ||
            typeof item.title !== "string" || item.title.trim().length < 1 || item.title.trim().length > 80 ||
            typeof item.value !== "string" || item.value.trim().length < 1 || item.value.trim().length > 500) {
            return { valid: false, value: [] };
        }
        specifications.push({ title: item.title.trim(), value: item.value.trim() });
    }
    return { valid: true, value: specifications };
}

function productVariant(input, index) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        return { error: "Each variant must be an object." };
    }
    const label = typeof input.label === "string" ? input.label.trim() : "";
    const colour = input.colour == null || input.colour === "" ? null : input.colour;
    const storage = input.storage == null || input.storage === "" ? null : input.storage;
    if ((label && label.length > 160) ||
        (colour !== null && (typeof colour !== "string" || colour.trim().length > 80)) ||
        (storage !== null && (typeof storage !== "string" || storage.trim().length > 80))) {
        return { error: `Variant ${index + 1} has invalid label, colour, or storage.` };
    }
    const parsedPrice = nullablePrice(input.price);
    const parsedStock = nullableStock(input.stock);
    if (!parsedPrice.valid || !parsedStock.valid) {
        return { error: `Variant ${index + 1} has an invalid price or stock quantity.` };
    }
    const normalizedColour = colour?.trim() || null;
    const normalizedStorage = storage?.trim() || null;
    const normalizedLabel = label ||
        [normalizedColour, normalizedStorage].filter(Boolean).join(" / ") ||
        "Standard configuration";
    const key = slugify([normalizedColour, normalizedStorage, normalizedLabel].filter(Boolean).join(" ")) ||
        `variant-${index + 1}`;
    return {
        value: {
            key,
            label: normalizedLabel,
            colour: normalizedColour,
            storage: normalizedStorage,
            price: parsedPrice.value,
            stock: parsedStock.value
        }
    };
}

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
        SELECT MIN(v.price) AS price,
               CASE WHEN COUNT(v.id) = 0 OR COUNT(i.variant_id) < COUNT(v.id) OR BOOL_OR(i.quantity IS NULL)
                    THEN NULL ELSE SUM(i.quantity) END AS stock,
               CASE
                   WHEN COUNT(v.id) = 0 OR COUNT(i.variant_id) < COUNT(v.id) OR BOOL_OR(i.quantity IS NULL) THEN 'unknown'
                   WHEN SUM(i.quantity) > 0 THEN 'in_stock'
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

function createProductRoutes({
    db,
    authenticateToken: authenticate = authenticateToken,
    requireAdmin: authorizeAdmin = requireAdmin
}) {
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

    router.get("/admin", authenticate, authorizeAdmin, async (req, res) => {
        const result = await db.query(
            `SELECT p.id, p.slug, p.name, p.description, p.image_url AS "imageUrl",
                    p.images, p.specifications, p.source_url AS "sourceUrl",
                    p.is_active AS "isActive", c.name AS category,
                    COALESCE(
                        JSON_AGG(JSON_BUILD_OBJECT(
                            'id', v.id, 'label', v.label, 'colour', v.colour,
                            'storage', v.storage, 'price', v.price, 'stock', i.quantity,
                            'isActive', v.is_active,
                            'availability', CASE
                                WHEN i.quantity > 0 THEN 'in_stock'
                                WHEN i.variant_id IS NULL OR i.quantity IS NULL THEN 'unknown'
                                ELSE 'out_of_stock'
                            END
                        ) ORDER BY v.id) FILTER (WHERE v.id IS NOT NULL),
                        '[]'::json
                    ) AS variants
             FROM products p
             JOIN categories c ON c.id = p.category_id
             LEFT JOIN product_variants v ON v.product_id = p.id
             LEFT JOIN inventory i ON i.variant_id = v.id
             GROUP BY p.id, c.name
             ORDER BY p.created_at DESC, p.id DESC`
        );
        return res.json({ success: true, count: result.rowCount, products: result.rows });
    });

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

    router.post("/", authenticate, authorizeAdmin, async (req, res) => {
        const { name, description, category } = req.body || {};
        const imageUrl = appleUrl(req.body?.imageUrl);
        const sourceUrl = appleUrl(req.body?.sourceUrl);
        const images = productImages(req.body?.images);
        const specifications = productSpecifications(req.body?.specifications);
        const rawVariants = req.body?.variants === undefined
            ? [{
                label: req.body?.variantLabel,
                colour: req.body?.colour,
                storage: req.body?.storage,
                price: req.body?.price,
                stock: req.body?.stock
            }]
            : req.body.variants;
        const variants = Array.isArray(rawVariants)
            ? rawVariants.map((variant, index) => productVariant(variant, index))
            : [];
        if (imageUrl === undefined) {
            return res.status(400).json({ success: false, message: "Image URL must be an HTTPS Apple URL" });
        }
        if (sourceUrl === undefined) {
            return res.status(400).json({ success: false, message: "An official Apple source URL must use HTTPS." });
        }
        if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 160 ||
            typeof description !== "string" || description.trim().length < 3 || description.length > 5000 ||
            typeof category !== "string" || category.trim().length < 2 || category.trim().length > 80 ||
            !images.valid || !specifications.valid ||
            !Array.isArray(rawVariants) || rawVariants.length < 1 || rawVariants.length > 80 ||
            variants.some(variant => variant.error)) {
            const variantError = variants.find(variant => variant.error)?.error;
            return res.status(400).json({
                success: false,
                message: variantError || "Valid product details, images, specifications, and variants are required"
            });
        }
        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const categorySlug = slugify(category);
            if (!categorySlug) {
                await client.query("ROLLBACK");
                return res.status(400).json({ success: false, message: "Category must contain letters or numbers" });
            }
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
            if (!productSlug) {
                await client.query("ROLLBACK");
                return res.status(400).json({ success: false, message: "Product name must contain letters or numbers" });
            }
            const productResult = await client.query(
                `INSERT INTO products
                    (category_id, slug, name, description, image_url, images, source_url, specifications)
                 VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb)
                 RETURNING id, name, description, image_url AS "imageUrl", source_url AS "sourceUrl",
                           specifications`,
                [
                    categoryResult.rows[0].id, productSlug, name.trim(), description.trim(),
                    imageUrl, JSON.stringify(images.value), sourceUrl, JSON.stringify(specifications.value)
                ]
            );
            const product = productResult.rows[0];
            const createdVariants = [];
            for (const parsed of variants) {
                const variant = await client.query(
                    `INSERT INTO product_variants
                        (product_id, variant_key, label, colour, storage, price)
                     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, label, colour, storage, price`,
                    [
                        product.id, parsed.value.key, parsed.value.label,
                        parsed.value.colour, parsed.value.storage, parsed.value.price
                    ]
                );
                await client.query(
                    "INSERT INTO inventory (variant_id, quantity) VALUES ($1, $2)",
                    [variant.rows[0].id, parsed.value.stock]
                );
                createdVariants.push({ ...variant.rows[0], stock: parsed.value.stock });
            }
            await client.query("COMMIT");
            return res.status(201).json({
                success: true,
                product: { ...product, category: category.trim(), variants: createdVariants }
            });
        } catch (error) {
            await client.query("ROLLBACK");
            if (error.code === "23505") {
                return res.status(409).json({ success: false, message: "A product or variant with the same name already exists" });
            }
            throw error;
        } finally {
            client.release();
        }
    });

    router.put("/:id", authenticate, authorizeAdmin, async (req, res) => {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) {
            return res.status(400).json({ success: false, message: "Invalid product id" });
        }
        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: "A product update object is required" });
        }

        const updates = [];
        const values = [];
        const addUpdate = (column, value, cast = "") => {
            values.push(value);
            updates.push(`${column} = $${values.length}${cast}`);
        };
        if (body.name !== undefined) {
            if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 160) {
                return res.status(400).json({ success: false, message: "Product name must be 2–160 characters" });
            }
            const slug = slugify(body.name);
            if (!slug) return res.status(400).json({ success: false, message: "Product name must contain letters or numbers" });
            addUpdate("name", body.name.trim());
            addUpdate("slug", slug);
        }
        if (body.description !== undefined) {
            if (typeof body.description !== "string" || body.description.trim().length < 3 || body.description.length > 5000) {
                return res.status(400).json({ success: false, message: "Product description must be 3–5000 characters" });
            }
            addUpdate("description", body.description.trim());
        }
        if (body.category !== undefined) {
            if (typeof body.category !== "string" || body.category.trim().length < 2 || body.category.trim().length > 80) {
                return res.status(400).json({ success: false, message: "Product category must be 2–80 characters" });
            }
        }
        if (body.imageUrl !== undefined) {
            const imageUrl = appleUrl(body.imageUrl);
            if (imageUrl === undefined) return res.status(400).json({ success: false, message: "Image URL must be an HTTPS Apple URL" });
            addUpdate("image_url", imageUrl);
        }
        if (body.sourceUrl !== undefined) {
            const sourceUrl = appleUrl(body.sourceUrl, true);
            if (sourceUrl === undefined) return res.status(400).json({ success: false, message: "An official HTTPS Apple source URL is required" });
            addUpdate("source_url", sourceUrl);
        }
        if (body.images !== undefined) {
            const images = productImages(body.images);
            if (!images.valid) return res.status(400).json({ success: false, message: "Images must be up to 12 HTTPS Apple URLs" });
            addUpdate("images", JSON.stringify(images.value), "::jsonb");
        }
        if (body.specifications !== undefined) {
            const specifications = productSpecifications(body.specifications);
            if (!specifications.valid) {
                return res.status(400).json({ success: false, message: "Specifications must contain a title and value for each entry" });
            }
            addUpdate("specifications", JSON.stringify(specifications.value), "::jsonb");
        }
        if (body.category !== undefined) {
            const categorySlug = slugify(body.category);
            if (!categorySlug) return res.status(400).json({ success: false, message: "Category must contain letters or numbers" });
        }
        if (!updates.length && body.category === undefined) {
            return res.status(400).json({ success: false, message: "No editable product fields were provided" });
        }

        const client = await db.connect();
        try {
            await client.query("BEGIN");
            if (body.category !== undefined) {
                const categorySlug = slugify(body.category);
                await client.query(
                    `INSERT INTO categories (name, slug) VALUES ($1, $2)
                     ON CONFLICT (slug) DO NOTHING`,
                    [body.category.trim(), categorySlug]
                );
                const categoryResult = await client.query(
                    "SELECT id FROM categories WHERE slug = $1",
                    [categorySlug]
                );
                if (!categoryResult.rowCount) throw new Error("Category could not be resolved after insert");
                addUpdate("category_id", categoryResult.rows[0].id);
            }
            values.push(id);
            const result = await client.query(
                `UPDATE products SET ${updates.join(", ")}, updated_at = NOW()
                 WHERE id = $${values.length}
                 RETURNING id, slug, name, description, image_url AS "imageUrl",
                           images, specifications, source_url AS "sourceUrl"`,
                values
            );
            if (!result.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Product not found" });
            }
            await client.query("COMMIT");
            return res.json({ success: true, product: result.rows[0] });
        } catch (error) {
            await client.query("ROLLBACK");
            if (error.code === "23505") return res.status(409).json({ success: false, message: "A product with this name already exists" });
            throw error;
        } finally {
            client.release();
        }
    });

    router.post("/:id/variants", authenticate, authorizeAdmin, async (req, res) => {
        const productId = Number(req.params.id);
        if (!Number.isSafeInteger(productId) || productId < 1) {
            return res.status(400).json({ success: false, message: "Invalid product id" });
        }
        const parsed = productVariant(req.body, 0);
        if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });

        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const product = await client.query("SELECT id FROM products WHERE id = $1 FOR UPDATE", [productId]);
            if (!product.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Product not found" });
            }
            const variant = await client.query(
                `INSERT INTO product_variants
                    (product_id, variant_key, label, colour, storage, price)
                 VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, label, colour, storage, price`,
                [
                    productId, parsed.value.key, parsed.value.label, parsed.value.colour,
                    parsed.value.storage, parsed.value.price
                ]
            );
            await client.query(
                "INSERT INTO inventory (variant_id, quantity) VALUES ($1, $2)",
                [variant.rows[0].id, parsed.value.stock]
            );
            await client.query("COMMIT");
            return res.status(201).json({
                success: true,
                variant: { ...variant.rows[0], stock: parsed.value.stock }
            });
        } catch (error) {
            await client.query("ROLLBACK");
            if (error.code === "23505") return res.status(409).json({ success: false, message: "This product variant already exists" });
            throw error;
        } finally {
            client.release();
        }
    });

    router.put("/:id/variants/:variantId", authenticate, authorizeAdmin, async (req, res) => {
        const productId = Number(req.params.id);
        const variantId = Number(req.params.variantId);
        const body = req.body;
        if (!Number.isSafeInteger(productId) || productId < 1 ||
            !Number.isSafeInteger(variantId) || variantId < 1 ||
            !body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: "Valid product, variant, and update data are required" });
        }
        const updates = [];
        const values = [];
        const addUpdate = (column, value) => {
            values.push(value);
            updates.push(`${column} = $${values.length}`);
        };
        for (const [field, column, maxLength] of [
            ["label", "label", 160],
            ["colour", "colour", 80],
            ["storage", "storage", 80]
        ]) {
            if (body[field] === undefined) continue;
            if (field === "label" && (typeof body[field] !== "string" || !body[field].trim() || body[field].trim().length > maxLength)) {
                return res.status(400).json({ success: false, message: "Variant label must be 1–160 characters" });
            }
            if (field !== "label" && body[field] !== null &&
                (typeof body[field] !== "string" || body[field].trim().length > maxLength)) {
                return res.status(400).json({ success: false, message: `Variant ${field} must be at most ${maxLength} characters` });
            }
            addUpdate(column, typeof body[field] === "string" ? body[field].trim() || null : body[field]);
        }
        if (body.price !== undefined) {
            const price = nullablePrice(body.price);
            if (!price.valid) return res.status(400).json({ success: false, message: "Variant price must be a positive amount or unconfirmed" });
            addUpdate("price", price.value);
        }
        if (body.isActive !== undefined) {
            if (typeof body.isActive !== "boolean") {
                return res.status(400).json({ success: false, message: "Variant isActive must be a boolean" });
            }
            addUpdate("is_active", body.isActive);
        }
        if (!updates.length) return res.status(400).json({ success: false, message: "No editable variant fields were provided" });

        values.push(variantId, productId);
        try {
            const result = await db.query(
                `UPDATE product_variants SET ${updates.join(", ")}
                 WHERE id = $${values.length - 1} AND product_id = $${values.length}
                 RETURNING id, label, colour, storage, price, is_active AS "isActive"`,
                values
            );
            if (!result.rowCount) return res.status(404).json({ success: false, message: "Product variant not found" });
            return res.json({ success: true, variant: result.rows[0] });
        } catch (error) {
            if (error.code === "23505") return res.status(409).json({ success: false, message: "This product variant already exists" });
            throw error;
        }
    });

    router.patch("/:id/variants/:variantId/stock", authenticate, authorizeAdmin, async (req, res) => {
        const productId = Number(req.params.id);
        const variantId = Number(req.params.variantId);
        const stock = nullableStock(req.body?.quantity);
        if (!Number.isSafeInteger(productId) || productId < 1 ||
            !Number.isSafeInteger(variantId) || variantId < 1 ||
            req.body?.quantity === undefined || !stock.valid) {
            return res.status(400).json({ success: false, message: "A valid stock quantity or null is required" });
        }
        const client = await db.connect();
        try {
            await client.query("BEGIN");
            const variant = await client.query(
                "SELECT id FROM product_variants WHERE id = $1 AND product_id = $2 FOR UPDATE",
                [variantId, productId]
            );
            if (!variant.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Product variant not found" });
            }
            const current = await client.query(
                "SELECT quantity FROM inventory WHERE variant_id = $1 FOR UPDATE",
                [variantId]
            );
            await client.query(
                `INSERT INTO inventory (variant_id, quantity) VALUES ($1, $2)
                 ON CONFLICT (variant_id) DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = NOW()`,
                [variantId, stock.value]
            );
            const previousStock = current.rows[0]?.quantity;
            if (stock.value !== null && previousStock !== null && previousStock !== undefined &&
                stock.value !== previousStock) {
                await client.query(
                    `INSERT INTO stock_movements (variant_id, quantity_delta, reason)
                     VALUES ($1,$2,'admin_adjustment')`,
                    [variantId, stock.value - previousStock]
                );
            }
            await client.query("COMMIT");
            return res.json({ success: true, variantId, stock: stock.value });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    });

    router.patch("/:id/status", authenticate, authorizeAdmin, async (req, res) => {
        const id = Number(req.params.id);
        const isActive = req.body?.isActive;
        if (!Number.isSafeInteger(id) || id < 1 || typeof isActive !== "boolean") {
            return res.status(400).json({ success: false, message: "A valid product id and isActive boolean are required" });
        }
        const result = await db.query(
            "UPDATE products SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING id, is_active AS \"isActive\"",
            [isActive, id]
        );
        if (!result.rowCount) return res.status(404).json({ success: false, message: "Product not found" });
        return res.json({ success: true, product: result.rows[0] });
    });

    router.delete("/:id", authenticate, authorizeAdmin, async (req, res) => {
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

function createAdminRoutes({
    db,
    authenticateToken: authenticate = authenticateToken,
    requireAdmin: authorizeAdmin = requireAdmin
}) {
    const adminRouter = express.Router();
    adminRouter.use(authenticate, authorizeAdmin);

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
