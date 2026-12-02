
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3004;
const JWT_SECRET =
    process.env.JWT_SECRET || "temporary-development-secret";

app.use(cors());
app.use(express.json());

// Temporary in-memory order storage.
// PostgreSQL integration will be added later.
const orders = [];
let nextOrderId = 1;

// Verify login token
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Access token is required"
        });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({
                success: false,
                message: "Invalid or expired token"
            });
        }

        req.user = user;
        next();
    });
}

// Health check
app.get("/health", (req, res) => {
    res.json({
        success: true,
        service: "TechStore Order Service",
        message: "Order service is running"
    });
});

// Create order
app.post("/api/orders", authenticateToken, (req, res) => {
    const { items, totalAmount, shippingAddress } = req.body;

    if (
        !Array.isArray(items) ||
        items.length === 0 ||
        typeof totalAmount !== "number" ||
        totalAmount <= 0 ||
        !shippingAddress
    ) {
        return res.status(400).json({
            success: false,
            message: "Valid items, totalAmount and shippingAddress are required"
        });
    }

    const order = {
        id: nextOrderId++,
        userId: req.user.id,
        items,
        totalAmount,
        shippingAddress,
        status: "Pending",
        createdAt: new Date().toISOString()
    };

    orders.push(order);

    res.status(201).json({
        success: true,
        message: "Order created successfully",
        order
    });
});

// Get logged-in user's orders
app.get("/api/orders/my-orders", authenticateToken, (req, res) => {
    const userOrders = orders.filter(
        order => order.userId === req.user.id
    );

    res.json({
        success: true,
        count: userOrders.length,
        orders: userOrders
    });
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Order Service running on port ${PORT}`);
});
