require("dotenv").config();

const fs = require("fs");
const vm = require("vm");
const path = require("path");
const pool = require("./db");

async function seedProducts() {
    const sourcePath = path.join(__dirname, "../../../frontend/js/products.js");
    const source = fs.readFileSync(sourcePath, "utf8");

    const productsMatch = source.match(/(?:const|let) products\s*=\s*(\[[\s\S]*?\]);/);
    const imagesMatch = source.match(/const productImages\s*=\s*(\{[\s\S]*?\});/);

    if (!productsMatch || !imagesMatch) {
        throw new Error("Product catalogue or image mapping not found");
    }

    const products = vm.runInNewContext("(" + productsMatch[1] + ")");
    const productImages = vm.runInNewContext("(" + imagesMatch[1] + ")");

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        for (const product of products) {
            const categoryResult = await client.query(
                `INSERT INTO categories (name)
                 VALUES ($1)
                 ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
                 RETURNING id`,
                [product.category]
            );

            const categoryId = categoryResult.rows[0].id;
            const imageUrl = productImages[product.category] || null;

            await client.query(
                `INSERT INTO products
                 (id, category_id, name, description, price, image_url)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (id) DO UPDATE SET
                    category_id = EXCLUDED.category_id,
                    name = EXCLUDED.name,
                    image_url = EXCLUDED.image_url`,
                [
                    product.id,
                    categoryId,
                    product.name,
                    null,
                    0,
                    imageUrl
                ]
            );
        }

        await client.query(`
            SELECT setval(
                pg_get_serial_sequence('products', 'id'),
                GREATEST(COALESCE((SELECT MAX(id) FROM products), 1), 1)
            )
        `);

        await client.query("COMMIT");

        console.log(`Successfully seeded ${products.length} products`);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

seedProducts().catch(error => {
    console.error("Product seed failed:", error.message);
    pool.end();
    process.exitCode = 1;
});
