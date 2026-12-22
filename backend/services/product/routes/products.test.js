const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { once } = require("node:events");
const { slugify } = require("../../../shared/slugify");

process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-bytes";
process.env.PGHOST ||= "127.0.0.1";
process.env.PGUSER ||= "test";
const { createProductRoutes } = require("./products");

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
