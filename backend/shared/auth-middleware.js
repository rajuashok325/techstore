function createAuthenticateToken(jwt, secret) {
    return function authenticateToken(req, res, next) {
        const header = req.get("authorization") || "";
        const match = /^Bearer ([^\s]+)$/.exec(header);
        if (!match) {
            return res.status(401).json({ success: false, message: "Bearer token is required" });
        }

        try {
            const user = jwt.verify(match[1], secret, { algorithms: ["HS256"] });
            if (!Number.isSafeInteger(Number(user.id)) || !user.email) {
                return res.status(401).json({ success: false, message: "Invalid token claims" });
            }
            req.user = { ...user, id: Number(user.id) };
            next();
        } catch {
            return res.status(401).json({ success: false, message: "Invalid or expired token" });
        }
    };
}

function createRequireAdmin(db) {
    return async function requireAdmin(req, res, next) {
        if (req.user?.role !== "admin") {
            return res.status(403).json({ success: false, message: "Administrator access is required" });
        }
        try {
            const result = await db.query(
                "SELECT id FROM admins WHERE id = $1 AND LOWER(email) = $2",
                [req.user.id, String(req.user.email).toLowerCase()]
            );
            if (!result.rowCount) {
                return res.status(403).json({ success: false, message: "Administrator access is required" });
            }
            next();
        } catch (error) {
            next(error);
        }
    };
}

module.exports = { createAuthenticateToken, createRequireAdmin };
