const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function issueToken(row, role, secret) {
    return jwt.sign(
        { id: row.id, email: row.email, role },
        secret,
        { algorithm: "HS256", expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
    );
}

function normalizeEmail(value) {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function createAuthRoutes({ db, secret, loginLimiter, registerLimiter }) {
    const router = express.Router();

    router.post("/register", registerLimiter, async (req, res, next) => {
        const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
        const email = normalizeEmail(req.body?.email);
        const password = req.body?.password;

        if (name.length < 2 || name.length > 120 || !EMAIL_PATTERN.test(email) ||
            typeof password !== "string" || password.length < 8 || password.length > 128) {
            return res.status(400).json({
                success: false,
                message: "Provide a name, valid email and password of 8 to 128 characters"
            });
        }

        try {
            const passwordHash = await bcrypt.hash(password, 12);
            const result = await db.query(
                `INSERT INTO users (name, email, password_hash)
                 VALUES ($1, $2, $3)
                 RETURNING id, name, email, phone, created_at`,
                [name, email, passwordHash]
            );
            const user = result.rows[0];
            return res.status(201).json({
                success: true,
                message: "Registration successful",
                user
            });
        } catch (error) {
            if (error.code === "23505") {
                return res.status(409).json({ success: false, message: "Email is already registered" });
            }
            return next(error);
        }
    });

    router.post("/login", loginLimiter, async (req, res, next) => {
        const email = normalizeEmail(req.body?.email);
        const password = req.body?.password;
        if (!EMAIL_PATTERN.test(email) || typeof password !== "string" || !password || password.length > 128) {
            return res.status(400).json({ success: false, message: "Valid email and password are required" });
        }

        try {
            const result = await db.query(
                `SELECT id, name, email, password_hash, phone, created_at
                 FROM users WHERE LOWER(email) = $1 LIMIT 1`,
                [email]
            );
            const user = result.rows[0];
            if (!user || !(await bcrypt.compare(password, user.password_hash))) {
                return res.status(401).json({ success: false, message: "Invalid email or password" });
            }
            const { password_hash: _passwordHash, ...safeUser } = user;
            return res.json({
                success: true,
                message: "Login successful",
                token: issueToken(user, "customer", secret),
                user: { ...safeUser, role: "customer" }
            });
        } catch (error) {
            return next(error);
        }
    });

    router.post("/admin/login", loginLimiter, async (req, res, next) => {
        const email = normalizeEmail(req.body?.email);
        const password = req.body?.password;
        if (!EMAIL_PATTERN.test(email) || typeof password !== "string" || !password || password.length > 128) {
            return res.status(400).json({ success: false, message: "Valid email and password are required" });
        }

        try {
            const result = await db.query(
                "SELECT id, name, email, password_hash FROM admins WHERE LOWER(email) = $1 LIMIT 1",
                [email]
            );
            const admin = result.rows[0];
            if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
                return res.status(401).json({ success: false, message: "Invalid admin email or password" });
            }
            return res.json({
                success: true,
                token: issueToken(admin, "admin", secret),
                user: { id: admin.id, name: admin.name, email: admin.email, role: "admin" }
            });
        } catch (error) {
            return next(error);
        }
    });

    return router;
}

module.exports = { createAuthRoutes, normalizeEmail, EMAIL_PATTERN };
