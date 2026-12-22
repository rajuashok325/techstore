const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");
const { createAuthRoutes } = require("./auth");

const secret = "test-secret-with-at-least-thirty-two-bytes";
const passThrough = (req, res, next) => next();

async function createServer(db) {
    const app = express();
    app.use(express.json());
    app.use("/api/auth", createAuthRoutes({
        db,
        secret,
        loginLimiter: passThrough,
        registerLimiter: passThrough
    }));
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    return server;
}

test("login issues a JWT and omits the password hash", async t => {
    const passwordHash = await bcrypt.hash("valid-password", 4);
    const db = {
        async query(sql) {
            assert.match(sql, /SELECT id, name, email, password_hash/);
            return {
                rowCount: 1,
                rows: [{
                    id: 17,
                    name: "Casey",
                    email: "casey@example.com",
                    password_hash: passwordHash,
                    phone: null
                }]
            };
        }
    };
    const server = await createServer(db);
    t.after(() => new Promise(resolve => server.close(resolve)));

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "CASEY@example.com", password: "valid-password" })
    });
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.user.id, 17);
    assert.equal("password_hash" in data.user, false);
    assert.equal(jwt.verify(data.token, secret).role, "customer");
});

test("registration returns a conflict for a duplicate email", async t => {
    const db = {
        async query() {
            const error = new Error("duplicate key");
            error.code = "23505";
            throw error;
        }
    };
    const server = await createServer(db);
    t.after(() => new Promise(resolve => server.close(resolve)));

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "Casey",
            email: "casey@example.com",
            password: "valid-password"
        })
    });

    assert.equal(response.status, 409);
    assert.match((await response.json()).message, /already registered/);
});
