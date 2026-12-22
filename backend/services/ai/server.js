require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { BedrockRuntimeClient } = require("@aws-sdk/client-bedrock-runtime");
const { createAssistantRoutes } = require("./routes/assistant");

const PORT = Number(process.env.PORT || 3005);
const HOST = process.env.SERVICE_HOST || "127.0.0.1";
const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "";
const config = {
    region,
    modelId: process.env.BEDROCK_MODEL_ID || "amazon.nova-lite-v1:0",
    guardrailId: process.env.BEDROCK_GUARDRAIL_ID || "",
    guardrailVersion: process.env.BEDROCK_GUARDRAIL_VERSION || ""
};
const productServiceUrl = process.env.PRODUCT_SERVICE_URL || "http://127.0.0.1:3003";
const origins = (process.env.CORS_ORIGIN || "").split(",").map(value => value.trim()).filter(Boolean);
const app = express();
const bedrock = new BedrockRuntimeClient({ region: region || undefined });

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
app.use("/api/ai", rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "AI request limit reached. Try again shortly." }
}));

app.get("/health", async (req, res) => {
    let productService = "unavailable";
    try {
        const response = await fetch(new URL("/health", productServiceUrl), {
            signal: AbortSignal.timeout(2000)
        });
        if (response.ok) productService = "connected";
    } catch (error) {
        console.error("AI Product Service health check failed:", error.message);
    }
    const bedrockReady = Boolean(config.region && config.guardrailId && config.guardrailVersion && config.modelId);
    const ready = productService === "connected" && bedrockReady;
    return res.status(ready ? 200 : 503).json({
        success: ready,
        service: "ai",
        productService,
        bedrock: bedrockReady ? "configured" : "guardrail_or_region_missing"
    });
});

app.use("/api/ai", createAssistantRoutes({ bedrock, config, productServiceUrl }));
app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.too.large") {
        return res.status(413).json({ success: false, message: "Request body is too large" });
    }
    if (error.message === "Origin is not allowed by CORS") {
        return res.status(403).json({ success: false, message: "Origin is not allowed" });
    }
    if (error.status === 503) {
        return res.status(503).json({ success: false, message: error.message });
    }
    console.error("AI request failed:", error.name || "Error");
    const message = error.message?.includes("Product Service")
        ? "Product information is temporarily unavailable"
        : "Shopping assistant is temporarily unavailable";
    return res.status(502).json({ success: false, message });
});

const server = app.listen(PORT, HOST, () => console.log(`AI Shopping Assistant listening on ${HOST}:${PORT}`));
function shutdown() {
    server.close(() => {
        bedrock.destroy();
        process.exit(0);
    });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

module.exports = app;
