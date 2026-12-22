const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");
const { amountToCents, centsToAmount } = require("./money");

process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-bytes";
process.env.PGHOST ||= "127.0.0.1";
process.env.PGUSER ||= "test";
process.env.DELIVERY_FEE = "0.00";
const { createCartOrderRoutes } = require("./cart-orders");

function validCheckoutData(items = [
    { id: 1, variant_id: 11, quantity: 2 },
    { id: 2, variant_id: 22, quantity: 1 }
]) {
    return {
        items,
        variants: {
            11: { id: 11, product_id: 101, price: "12.50", label: "Blue", is_active: true },
            22: { id: 22, product_id: 202, price: "9.99", label: "Black", is_active: true }
        },
        products: {
            101: { id: 101, name: "Phone One", is_active: true },
            202: { id: 202, name: "Headphones", is_active: true }
        },
        inventory: { 11: 10, 22: 10 }
    };
}

async function createCheckoutHarness(t, { data = validCheckoutData(), failAt = null } = {}) {
    const calls = [];
    let transactionSnapshot = null;
    const state = {
        cartItems: data.items.map(item => ({ ...item })),
        inventory: { ...data.inventory }
    };
    const client = {
        async query(sql, params = []) {
            const statement = sql.replace(/\s+/g, " ").trim();
            calls.push({ statement, params });
            if (failAt && statement.startsWith(failAt)) {
                throw new Error("Injected transaction failure");
            }
            if (statement === "BEGIN") {
                transactionSnapshot = {
                    cartItems: state.cartItems.map(item => ({ ...item })),
                    inventory: { ...state.inventory }
                };
                return { rowCount: null, rows: [] };
            }
            if (statement === "ROLLBACK") {
                if (transactionSnapshot) {
                    state.cartItems = transactionSnapshot.cartItems;
                    state.inventory = transactionSnapshot.inventory;
                    transactionSnapshot = null;
                }
                return { rowCount: null, rows: [] };
            }
            if (statement === "COMMIT") {
                transactionSnapshot = null;
                return { rowCount: null, rows: [] };
            }
            if (statement.startsWith("SELECT id, recipient_name")) {
                return {
                    rowCount: 1,
                    rows: [{
                        id: 5,
                        recipient_name: "Customer",
                        street_address: "1 Main Street",
                        city: "Example City",
                        region: "Example Region",
                        postal_code: "12345",
                        country: "Example Country"
                    }]
                };
            }
            if (statement.startsWith("INSERT INTO carts")) {
                return { rowCount: 1, rows: [{ id: 7 }] };
            }
            if (statement.startsWith("SELECT id, variant_id, quantity FROM cart_items")) {
                return { rowCount: state.cartItems.length, rows: state.cartItems.map(item => ({ ...item })) };
            }
            if (statement.startsWith("SELECT id, product_id, price, label, is_active FROM product_variants")) {
                const row = data.variants[params[0]];
                return { rowCount: row ? 1 : 0, rows: row ? [{ ...row }] : [] };
            }
            if (statement.startsWith("SELECT id, name, is_active FROM products")) {
                const row = data.products[params[0]];
                return { rowCount: row ? 1 : 0, rows: row ? [{ ...row }] : [] };
            }
            if (statement.startsWith("SELECT quantity FROM inventory")) {
                const quantity = state.inventory[params[0]];
                return quantity === undefined
                    ? { rowCount: 0, rows: [] }
                    : { rowCount: 1, rows: [{ quantity }] };
            }
            if (statement.startsWith("INSERT INTO orders")) {
                return {
                    rowCount: 1,
                    rows: [{ id: 91, userId: 8, totalAmount: "0.00", currency: "INR", status: "pending_payment" }]
                };
            }
            if (statement.startsWith("INSERT INTO order_items")) {
                return { rowCount: 1, rows: [] };
            }
            if (statement.startsWith("UPDATE inventory SET quantity = quantity -")) {
                const [quantity, variantId] = params;
                if (state.inventory[variantId] < quantity) return { rowCount: 0, rows: [] };
                state.inventory[variantId] -= quantity;
                return { rowCount: 1, rows: [{ quantity: state.inventory[variantId] }] };
            }
            if (statement.startsWith("INSERT INTO stock_movements") ||
                statement.startsWith("INSERT INTO payments") ||
                statement.startsWith("INSERT INTO shipments")) {
                return { rowCount: 1, rows: [] };
            }
            if (statement.startsWith("DELETE FROM cart_items")) {
                state.cartItems = [];
                return { rowCount: data.items.length, rows: [] };
            }
            throw new Error(`Unexpected query: ${statement}`);
        },
        release() {}
    };
    const app = express();
    app.use(express.json());
    const routes = createCartOrderRoutes({
        db: {
            async connect() {
                return client;
            }
        }
    });
    app.use("/api", routes.router);
    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        return res.status(500).json({ success: false, message: "Order service error" });
    });
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise(resolve => server.close(resolve)));
    const token = jwt.sign(
        { id: 8, email: "customer@example.com", role: "customer" },
        process.env.JWT_SECRET,
        { algorithm: "HS256" }
    );
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/orders/checkout`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ addressId: 5 })
    });
    return { response, calls, state };
}

test("money conversion retains decimal precision without floating point arithmetic", () => {
    assert.equal(amountToCents("1299.90"), 129990n);
    assert.equal(centsToAmount(129990n), "1299.90");
    assert.equal(amountToCents("0.05"), 5n);
});

test("money conversion rejects malformed and over-precision values", () => {
    assert.equal(amountToCents("1.999"), null);
    assert.equal(amountToCents("-4.00"), null);
    assert.equal(amountToCents("1e3"), null);
});

test("cart API rejects invalid variant identifiers before database access", async t => {
    let queries = 0;
    const app = express();
    app.use(express.json());
    const routes = createCartOrderRoutes({
        db: {
            async query() {
                queries += 1;
                throw new Error("Unexpected database access");
            },
            async connect() {
                queries += 1;
                throw new Error("Unexpected database access");
            }
        }
    });
    app.use("/api", routes.router);
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise(resolve => server.close(resolve)));
    const token = jwt.sign(
        { id: 8, email: "customer@example.com", role: "customer" },
        process.env.JWT_SECRET,
        { algorithm: "HS256" }
    );

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/cart/items`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ variantId: 0, quantity: 1 })
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /variantId/);
    assert.equal(queries, 0);
});

test("checkout creates a complete pending order from all valid cart items", async t => {
    const { response, calls, state } = await createCheckoutHarness(t);
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.order.paymentStatus, "pending");
    assert.deepEqual(body.order.items.map(item => item.variantId), [11, 22]);
    assert.equal(calls.filter(call => call.statement.startsWith("INSERT INTO order_items")).length, 2);
    assert.ok(calls.findIndex(call => call.statement.startsWith("DELETE FROM cart_items")) <
        calls.findIndex(call => call.statement === "COMMIT"));
    assert.deepEqual(state.cartItems, []);
});

test("checkout rejects one invalid item without creating a partial order", async t => {
    const data = validCheckoutData();
    data.variants[22].is_active = false;
    const { response, calls, state } = await createCheckoutHarness(t, { data });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.cartItemId, 2);
    assert.match(body.message, /Cart item 2 \(variant 22\): The product variant is inactive/);
    assert.equal(calls.some(call => call.statement.startsWith("INSERT INTO orders")), false);
    assert.equal(calls.some(call => call.statement.startsWith("DELETE FROM cart_items")), false);
    assert.deepEqual(state.cartItems, data.items);
});

test("checkout rejects a cart item with missing inventory", async t => {
    const data = validCheckoutData([{ id: 3, variant_id: 11, quantity: 1 }]);
    delete data.inventory[11];
    const { response, calls, state } = await createCheckoutHarness(t, { data });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.cartItemId, 3);
    assert.match(body.message, /inventory record is missing/);
    assert.equal(calls.some(call => call.statement.startsWith("INSERT INTO orders")), false);
    assert.deepEqual(state.cartItems, data.items);
});

test("checkout rejects an inactive product variant", async t => {
    const data = validCheckoutData([{ id: 4, variant_id: 11, quantity: 1 }]);
    data.variants[11].is_active = false;
    const { response, calls, state } = await createCheckoutHarness(t, { data });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.cartItemId, 4);
    assert.match(body.message, /product variant is inactive/);
    assert.equal(calls.some(call => call.statement.startsWith("INSERT INTO orders")), false);
    assert.deepEqual(state.cartItems, data.items);
});

test("checkout rejects an inactive product", async t => {
    const data = validCheckoutData([{ id: 6, variant_id: 11, quantity: 1 }]);
    data.products[101].is_active = false;
    const { response, calls, state } = await createCheckoutHarness(t, { data });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.cartItemId, 6);
    assert.match(body.message, /product is inactive/);
    assert.equal(calls.some(call => call.statement.startsWith("INSERT INTO orders")), false);
    assert.deepEqual(state.cartItems, data.items);
});

test("checkout rejects insufficient stock for any cart item", async t => {
    const data = validCheckoutData([{ id: 5, variant_id: 11, quantity: 4 }]);
    data.inventory[11] = 3;
    const { response, calls, state } = await createCheckoutHarness(t, { data });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.cartItemId, 5);
    assert.match(body.message, /Only 3 unit\(s\) are available/);
    assert.equal(calls.some(call => call.statement.startsWith("INSERT INTO orders")), false);
    assert.deepEqual(state.cartItems, data.items);
});

test("checkout rolls back the complete order transaction after a write failure", async t => {
    const data = validCheckoutData();
    const { response, calls } = await createCheckoutHarness(t, {
        data,
        failAt: "INSERT INTO payments"
    });

    assert.equal(response.status, 500);
    assert.equal(calls.some(call => call.statement === "ROLLBACK"), true);
    assert.equal(calls.some(call => call.statement === "COMMIT"), false);
});

test("cart items and inventory are preserved when checkout fails after reservation work", async t => {
    const data = validCheckoutData();
    const originalItems = data.items.map(item => ({ ...item }));
    const originalInventory = { ...data.inventory };
    const { response, calls, state } = await createCheckoutHarness(t, {
        data,
        failAt: "INSERT INTO payments"
    });

    assert.equal(response.status, 500);
    assert.deepEqual(state.cartItems, originalItems);
    assert.deepEqual(state.inventory, originalInventory);
    assert.equal(calls.some(call => call.statement === "ROLLBACK"), true);
    assert.equal(calls.some(call => call.statement.startsWith("DELETE FROM cart_items")), false);
});
