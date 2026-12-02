
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

// Temporary product catalogue.
// PostgreSQL integration will be added in the database phase.
const products = [
    {
        id: 101,
        name: "iPhone",
        category: "iPhone",
        description: "Explore Apple iPhone products.",
        price: 0,
        stock: 10
    },
    {
        id: 102,
        name: "MacBook",
        category: "Mac",
        description: "Explore Apple Mac products.",
        price: 0,
        stock: 5
    },
    {
        id: 103,
        name: "iPad",
        category: "iPad",
        description: "Explore Apple iPad products.",
        price: 0,
        stock: 8
    }
];

// Health check
app.get("/health", (req, res) => {
    res.json({
        success: true,
        service: "TechStore Product Service",
        message: "Product service is running"
    });
});

// Get all products
app.get("/api/products", (req, res) => {
    res.json({
        success: true,
        count: products.length,
        products
    });
});

// Get product by ID
app.get("/api/products/:id", (req, res) => {
    const product = products.find(
        item => item.id === Number(req.params.id)
    );

    if (!product) {
        return res.status(404).json({
            success: false,
            message: "Product not found"
        });
    }

    res.json({
        success: true,
        product
    });
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Product Service running on port ${PORT}`);
});
