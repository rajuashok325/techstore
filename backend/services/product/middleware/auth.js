const jwt = require("jsonwebtoken");
const { createAuthenticateToken, createRequireAdmin } = require("../../../shared/auth-middleware");
const db = require("../db");

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes.");
}

module.exports = {
    authenticateToken: createAuthenticateToken(jwt, secret),
    requireAdmin: createRequireAdmin(db)
};
