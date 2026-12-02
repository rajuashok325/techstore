
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

// Temporary user profile storage.
// PostgreSQL integration will be added in the database phase.
const users = [];

// JWT authentication middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authentication token required"
        });
    }

    const token = authHeader.split(" ")[1];

    try {
        req.user = jwt.verify(
            token,
            process.env.JWT_SECRET || "temporary-development-secret"
        );

        next();
    } catch (error) {
        return res.status(403).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
}

// Health check
app.get("/health", (req, res) => {
    res.json({
        success: true,
        service: "TechStore User Service",
        message: "User service is running"
    });
});

// Get logged-in user's profile
app.get("/api/users/profile", authenticateToken, (req, res) => {
    const user = users.find(
        item => item.id === req.user.id
    );

    if (!user) {
        return res.status(404).json({
            success: false,
            message: "User profile not found"
        });
    }

    res.json({
        success: true,
        user
    });
});

// Update logged-in user's profile
app.put("/api/users/profile", authenticateToken, (req, res) => {
    const { name } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: "Name is required"
        });
    }

    let user = users.find(
        item => item.id === req.user.id
    );

    if (!user) {
        user = {
            id: req.user.id,
            email: req.user.email,
            name: ""
        };

        users.push(user);
    }

    user.name = name.trim();

    res.json({
        success: true,
        message: "Profile updated successfully",
        user
    });
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
    console.log(`User Service running on port ${PORT}`);
});
