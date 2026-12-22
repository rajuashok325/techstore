require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const db = require("./db");
const { createUserRoutes } = require("./routes/users");

const PORT = Number(process.env.PORT || 3002);
const HOST = process.env.SERVICE_HOST || "127.0.0.1";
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
app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false
}));

async function health(req, res) {
    try {
        await db.query("SELECT 1");
        return res.json({ success: true, service: "user", database: "connected" });
    } catch (error) {
        console.error("User database health check failed:", error.message);
        return res.status(503).json({ success: false, service: "user", database: "unavailable" });
    }
}
app.get("/health", health);
const routes = createUserRoutes({ db });
app.use("/api/users", routes.router);
app.use("/api/admin", routes.adminRouter);

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.too.large") {
        return res.status(413).json({ success: false, message: "Request body is too large" });
    }
    if (error.message === "Origin is not allowed by CORS") {
        return res.status(403).json({ success: false, message: "Origin is not allowed" });
    }
    console.error("User request failed:", error.message);
    return res.status(500).json({ success: false, message: "User service error" });
});

const server = app.listen(PORT, HOST, () => console.log(`User Service listening on ${HOST}:${PORT}`));
function shutdown() {
    server.close(() => db.end().finally(() => process.exit(0)));
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

module.exports = app;
