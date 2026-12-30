const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authentication token required"
        });
    }

    try {
        req.user = jwt.verify(
            authHeader.split(" ")[1],
            process.env.JWT_SECRET
        );
        next();
    } catch (error) {
        return res.status(403).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
}

app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({
            success: true,
            service: "TechStore User Service",
            database: "connected"
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            database: "disconnected"
        });
    }
});

app.get("/api/users/profile", authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT id, name, email, created_at FROM users WHERE id = $1",
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User profile not found"
            });
        }

        res.json({
            success: true,
            user: result.rows[0]
        });
    } catch (error) {
        console.error("Profile error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to get profile"
        });
    }
});

app.put("/api/users/profile", authenticateToken, async (req, res) => {
    try {
        const { name } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Name is required"
            });
        }

        const result = await pool.query(
            `UPDATE users
             SET name = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING id, name, email, created_at`,
            [name.trim(), req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User profile not found"
            });
        }

        res.json({
            success: true,
            message: "Profile updated successfully",
            user: result.rows[0]
        });
    } catch (error) {
        console.error("Profile update error:", error.message);
        res.status(500).json({
            success: false,
            message: "Profile update failed"
        });
    }
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(`User Service running on port ${PORT}`);
});
