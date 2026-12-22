const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const { slugify } = require("../../../shared/slugify");

process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-bytes";
process.env.PGHOST ||= "127.0.0.1";
process.env.PGUSER ||= "test";
const { createProductRoutes } = require("./products");

async function createAdminServer(t, db) {
    const app = express();
    app.use(express.json());
    app.use("/api/products", createProductRoutes({
        db,
        requireAdmin(req, res, next) {
            next();
        }
    }));
    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        return res.status(500).json({ success: false, message: "Product service error" });
    });
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise(resolve => server.close(resolve)));
    const token = jwt.sign(
        { id: 8, email: "admin@example.com", role: "admin" },
        process.env.JWT_SECRET,
        { algorithm: "HS256" }
    );
    return {
        token,
        url: `http://127.0.0.1:${server.address().port}/api/products`
    };
}

test("product slug normalization is stable for names and punctuation", () => {
    assert.equal(slugify("Studio Display"), "studio-display");
    assert.equal(slugify(" iPhone 18 Pro "), "iphone-18-pro");
    assert.equal(slugify("MacBook (M5) / Air"), "macbook-m5-air");
});

test("product search rejects an empty query without accessing the database", async t => {
    let queries = 0;
    const app = express();
    app.use("/api/products", createProductRoutes({
        db: {
            async query() {
                queries += 1;
                throw new Error("Unexpected database access");
            }
        }
    }));
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise(resolve => server.close(resolve)));

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/products/search`);

    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /query q is required/);
    assert.equal(queries, 0);
});

test("admin catalogue query includes archived products and their variants", async t => {
    const statements = [];
    const { token, url } = await createAdminServer(t, {
        async query(sql) {
            statements.push(sql);
            return { rowCount: 1, rows: [{ id: 7, isActive: false, variants: [] }] };
        }
    });
    const response = await fetch(`${url}/admin`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.products[0].isActive, false);
    assert.match(statements[0], /LEFT JOIN product_variants/);
    assert.match(statements[0], /p\.is_active/);
});

test("product creation accepts unconfirmed values and saves verified source details atomically", async t => {
    const calls = [];
    let variantId = 20;
    const client = {
        async query(sql, params = []) {
            const statement = sql.replace(/\s+/g, " ").trim();
            calls.push({ statement, params });
            if (statement.startsWith("INSERT INTO categories")) return { rowCount: 1, rows: [] };
            if (statement === "SELECT id FROM categories WHERE slug = $1") return { rowCount: 1, rows: [{ id: 3 }] };
            if (statement.startsWith("INSERT INTO products")) return {
                rowCount: 1,
                rows: [{ id: 9, name: "Phone", description: "Original description", sourceUrl: "https://www.apple.com/iphone/" }]
            };
            if (statement.startsWith("INSERT INTO product_variants")) return {
                rowCount: 1,
                rows: [{ id: variantId++, label: params[2], colour: params[3], storage: params[4], price: params[5] }]
            };
            if (statement.startsWith("INSERT INTO inventory")) return { rowCount: 1, rows: [] };
            return { rowCount: null, rows: [] };
        },
        release() {}
    };
    const { token, url } = await createAdminServer(t, { async connect() { return client; } });
    const response = await fetch(url, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            name: "Phone",
            description: "Original description",
            category: "iPhone",
            sourceUrl: "https://www.apple.com/iphone/",
            imageUrl: "https://www.apple.com/image.jpg",
            images: ["https://www.apple.com/image.jpg"],
            specifications: [{ title: "Display", value: "Verified display details" }],
            variants: [
                { label: "256 GB", colour: "Blue", storage: "256 GB", price: null, stock: null },
                { label: "512 GB", colour: "Blue", storage: "512 GB", price: "1299.00", stock: 5 }
            ]
        })
    });
    const data = await response.json();

    assert.equal(response.status, 201);
    assert.equal(data.product.variants.length, 2);
    assert.equal(data.product.variants[0].price, null);
    assert.equal(data.product.variants[0].stock, null);
    assert.equal(calls.filter(call => call.statement.startsWith("INSERT INTO product_variants")).length, 2);
    assert.equal(calls.at(-1).statement, "COMMIT");
    assert.deepEqual(calls.find(call => call.statement.startsWith("INSERT INTO products")).params.slice(4), [
        "https://www.apple.com/image.jpg",
        JSON.stringify(["https://www.apple.com/image.jpg"]),
        "https://www.apple.com/iphone/",
        JSON.stringify([{ title: "Display", value: "Verified display details" }])
    ]);
});

test("product creation rejects non-Apple source URLs before database access", async t => {
    let connections = 0;
    const { token, url } = await createAdminServer(t, {
        async connect() {
            connections += 1;
            throw new Error("Unexpected database access");
        }
    });
    const response = await fetch(url, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            name: "Phone",
            description: "Original description",
            category: "iPhone",
            sourceUrl: "https://example.com/product"
        })
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /official Apple source URL/);
    assert.equal(connections, 0);
});

test("product edits update verified specifications and category in one transaction", async t => {
    const calls = [];
    const client = {
        async query(sql, params = []) {
            const statement = sql.replace(/\s+/g, " ").trim();
            calls.push({ statement, params });
            if (statement === "SELECT id FROM categories WHERE slug = $1") {
                return { rowCount: 1, rows: [{ id: 3 }] };
            }
            if (statement.startsWith("UPDATE products")) {
                return { rowCount: 1, rows: [{ id: 9, name: "Phone Pro" }] };
            }
            return { rowCount: null, rows: [] };
        },
        release() {}
    };
    const { token, url } = await createAdminServer(t, { async connect() { return client; } });
    const response = await fetch(`${url}/9`, {
        method: "PUT",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            name: "Phone Pro",
            category: "iPhone",
            sourceUrl: "https://www.apple.com/iphone/",
            images: ["https://www.apple.com/image.jpg"],
            specifications: [{ title: "Camera", value: "Verified camera details" }]
        })
    });

    assert.equal(response.status, 200);
    const update = calls.find(call => call.statement.startsWith("UPDATE products"));
    assert.match(update.statement, /images = \$4::jsonb/);
    assert.match(update.statement, /specifications = \$5::jsonb/);
    assert.equal(update.params[3], JSON.stringify(["https://www.apple.com/image.jpg"]));
    assert.equal(update.params[4], JSON.stringify([{ title: "Camera", value: "Verified camera details" }]));
    assert.equal(calls[0].statement, "BEGIN");
    assert.equal(calls.at(-1).statement, "COMMIT");
});

test("admin product status can archive or reactivate a product", async t => {
    let update;
    const { token, url } = await createAdminServer(t, {
        async query(sql, params) {
            update = { sql, params };
            return { rowCount: 1, rows: [{ id: 9, isActive: false }] };
        }
    });
    const response = await fetch(`${url}/9/status`, {
        method: "PATCH",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ isActive: false })
    });

    assert.equal(response.status, 200);
    assert.deepEqual(update.params, [false, 9]);
});

test("admin can add a colour and storage variant with unconfirmed pricing", async t => {
    const calls = [];
    const client = {
        async query(sql, params = []) {
            const statement = sql.replace(/\s+/g, " ").trim();
            calls.push({ statement, params });
            if (statement.startsWith("SELECT id FROM products")) return { rowCount: 1, rows: [{ id: 9 }] };
            if (statement.startsWith("INSERT INTO product_variants")) {
                return { rowCount: 1, rows: [{ id: 20, label: params[2], colour: params[3], storage: params[4], price: params[5] }] };
            }
            return { rowCount: null, rows: [] };
        },
        release() {}
    };
    const { token, url } = await createAdminServer(t, { async connect() { return client; } });
    const response = await fetch(`${url}/9/variants`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            label: "Blue, 1 TB",
            colour: "Blue",
            storage: "1 TB",
            price: null,
            stock: null
        })
    });
    const data = await response.json();

    assert.equal(response.status, 201);
    assert.equal(data.variant.colour, "Blue");
    assert.equal(data.variant.storage, "1 TB");
    assert.equal(data.variant.price, null);
    assert.equal(data.variant.stock, null);
    assert.ok(calls.some(call => call.statement.startsWith("INSERT INTO inventory") && call.params[1] === null));
    assert.equal(calls.at(-1).statement, "COMMIT");
});

test("admin stock endpoint rejects malformed stock without connecting", async t => {
    let connections = 0;
    const { token, url } = await createAdminServer(t, {
        async connect() {
            connections += 1;
            throw new Error("Unexpected database access");
        }
    });
    const response = await fetch(`${url}/9/variants/20/stock`, {
        method: "PATCH",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ quantity: -1 })
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /stock quantity/);
    assert.equal(connections, 0);
});

test("admin stock updates are transactional and record known stock adjustments", async t => {
    const calls = [];
    const client = {
        async query(sql, params = []) {
            const statement = sql.replace(/\s+/g, " ").trim();
            calls.push({ statement, params });
            if (statement.startsWith("SELECT id FROM product_variants")) return { rowCount: 1, rows: [{ id: 20 }] };
            if (statement.startsWith("SELECT quantity FROM inventory")) return { rowCount: 1, rows: [{ quantity: 3 }] };
            return { rowCount: null, rows: [] };
        },
        release() {}
    };
    const { token, url } = await createAdminServer(t, { async connect() { return client; } });
    const response = await fetch(`${url}/9/variants/20/stock`, {
        method: "PATCH",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ quantity: 5 })
    });
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.stock, 5);
    const movement = calls.find(call => call.statement.startsWith("INSERT INTO stock_movements"));
    assert.deepEqual(movement.params, [20, 2]);
    assert.equal(calls.at(-1).statement, "COMMIT");
});
