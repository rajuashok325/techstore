require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const db = require("./db");
const { createAuthRoutes } = require("./routes/auth");

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.SERVICE_HOST || "127.0.0.1";
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET) < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes.");
}

const origins = (process.env.CORS_ORIGIN || "").split(",").map(value => value.trim()).filter(Boolean);
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({
    origin(origin, callback) {
        if (!origin || origins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin is not allowed by CORS"));
    }
}));
app.use(express.json({ limit: "32kb" }));

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many sign-in attempts. Try again later." }
});
const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many registration attempts. Try again later." }
});

async function health(req, res) {
    try {
        await db.query("SELECT 1");
        return res.json({ success: true, service: "authentication", database: "connected" });
    } catch (error) {
        console.error("Authentication database health check failed:", error.message);
        return res.status(503).json({ success: false, service: "authentication", database: "unavailable" });
    }
}
app.get("/health", health);
app.get("/api/auth/health", health);
app.use("/api/auth", createAuthRoutes({ db, secret: JWT_SECRET, loginLimiter, registerLimiter }));

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.too.large") {
        return res.status(413).json({ success: false, message: "Request body is too large" });
    }
    if (error.message === "Origin is not allowed by CORS") {
        return res.status(403).json({ success: false, message: "Origin is not allowed" });
    }
    console.error("Authentication request failed:", error.message);
    return res.status(500).json({ success: false, message: "Authentication service error" });
});

const server = app.listen(PORT, HOST, () => {
    console.log(`Authentication Service listening on ${HOST}:${PORT}`);
});

function shutdown() {
    server.close(() => db.end().finally(() => process.exit(0)));
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

module.exports = app;
