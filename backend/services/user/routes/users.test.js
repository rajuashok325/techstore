const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");

process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-bytes";
process.env.PGHOST = "127.0.0.1";
process.env.PGUSER = "test";
const { createUserRoutes } = require("./users");
const secret = process.env.JWT_SECRET;

async function createServer(db) {
    const app = express();
    app.use(express.json());
    const routes = createUserRoutes({ db });
    app.use("/api/users", routes.router);
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    return server;
}

function token() {
    return jwt.sign(
        { id: 42, email: "customer@example.com", role: "customer" },
        secret,
        { algorithm: "HS256" }
    );
}

test("address creation inserts the authenticated user's address", async t => {
    const statements = [];
    const db = {
        async connect() {
            return {
                async query(sql, params = []) {
                    statements.push({ sql, params });
                    if (sql.includes("INSERT INTO user_addresses")) {
                        return {
                            rowCount: 1,
                            rows: [{ id: 8, recipientName: "Taylor", isDefault: true }]
                        };
                    }
                    return { rowCount: 1, rows: [] };
                },
                release() {}
            };
        }
    };
    const server = await createServer(db);
    t.after(() => new Promise(resolve => server.close(resolve)));

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/users/addresses`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token()}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            recipientName: "Taylor",
            streetAddress: "1 Main Street",
            city: "Example City",
            region: "Example Region",
            postalCode: "12345",
            country: "Example Country",
            isDefault: true
        })
    });

    assert.equal(response.status, 201);
    assert.equal((await response.json()).address.id, 8);
    assert.equal(statements.some(statement => statement.sql.includes("SELECT id FROM user_addresses")), false);
    const insert = statements.find(statement => statement.sql.includes("INSERT INTO user_addresses"));
    assert.equal(insert.params[0], 42);
    assert.equal(insert.params[1], "Taylor");
    assert.equal(insert.params[2], null);
});

test("updating an address owned by another user returns not found and rolls back", async t => {
    const statements = [];
    const db = {
        async connect() {
            return {
                async query(sql) {
                    statements.push(sql);
                    return { rowCount: sql.startsWith("UPDATE user_addresses SET recipient_name") ? 0 : 1, rows: [] };
                },
                release() {}
            };
        }
    };
    const server = await createServer(db);
    t.after(() => new Promise(resolve => server.close(resolve)));

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/users/addresses/999`, {
        method: "PUT",
        headers: {
            Authorization: `Bearer ${token()}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ recipientName: "Taylor" })
    });

    assert.equal(response.status, 404);
    assert.ok(statements.includes("ROLLBACK"));
    assert.equal(statements.at(-1), "ROLLBACK");
});
