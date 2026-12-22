const express = require("express");
const { authenticateToken, requireAdmin } = require("../middleware/auth");

const addressFields = [
    ["recipientName", "recipient_name", 120],
    ["phone", "phone", 40],
    ["streetAddress", "street_address", 240],
    ["city", "city", 100],
    ["region", "region", 100],
    ["postalCode", "postal_code", 32],
    ["country", "country", 100]
];

function addressInput(body, partial = false) {
    const values = {};
    for (const [input, column, maxLength] of addressFields) {
        const value = body?.[input];
        if (input === "phone" && (value === undefined || value === null)) {
            if (!partial || value === null) values[column] = null;
            continue;
        }
        if (value === undefined && partial) continue;
        if (typeof value !== "string" || (input !== "phone" && !value.trim()) || value.length > maxLength) {
            return { error: `${input} is required and must be no longer than ${maxLength} characters` };
        }
        values[column] = value.trim();
    }
    if (body?.isDefault !== undefined && typeof body.isDefault !== "boolean") {
        return { error: "isDefault must be a boolean" };
    }
    if (body?.isDefault !== undefined) values.is_default = body.isDefault;
    return { values };
}

function createUserRoutes({ db }) {
    const router = express.Router();
    const adminRouter = express.Router();

    router.get("/profile", authenticateToken, async (req, res) => {
        const result = await db.query(
            "SELECT id, name, email, phone, created_at FROM users WHERE id = $1",
            [req.user.id]
        );
        if (!result.rowCount) {
            return res.status(404).json({ success: false, message: "User profile not found" });
        }
        return res.json({ success: true, user: result.rows[0] });
    });

    router.put("/profile", authenticateToken, async (req, res) => {
        const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
        const phone = req.body?.phone;
        if (name.length < 2 || name.length > 120 ||
            (phone !== undefined && (typeof phone !== "string" || phone.length > 40))) {
            return res.status(400).json({ success: false, message: "A valid name and phone number are required" });
        }
        const result = await db.query(
            `UPDATE users SET name = $1, phone = COALESCE($2, phone), updated_at = NOW()
             WHERE id = $3 RETURNING id, name, email, phone, created_at`,
            [name, phone === undefined ? null : phone.trim(), req.user.id]
        );
        if (!result.rowCount) {
            return res.status(404).json({ success: false, message: "User profile not found" });
        }
        return res.json({ success: true, message: "Profile updated successfully", user: result.rows[0] });
    });

    router.get("/addresses", authenticateToken, async (req, res) => {
        const result = await db.query(
            `SELECT id, recipient_name AS "recipientName", phone, street_address AS "streetAddress",
                    city, region, postal_code AS "postalCode", country, is_default AS "isDefault",
                    created_at AS "createdAt"
             FROM user_addresses WHERE user_id = $1 ORDER BY is_default DESC, id DESC`,
            [req.user.id]
        );
        return res.json({ success: true, count: result.rowCount, addresses: result.rows });
    });

    router.post("/addresses", authenticateToken, async (req, res) => {
        const parsed = addressInput(req.body);
        if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });
        const values = parsed.values;
        const client = await db.connect();
        try {
            await client.query("BEGIN");
            if (values.is_default) {
                await client.query("UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1", [req.user.id]);
            }
            const result = await client.query(
                `INSERT INTO user_addresses
                    (user_id, recipient_name, phone, street_address, city, region, postal_code, country, is_default)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                 RETURNING id, recipient_name AS "recipientName", phone, street_address AS "streetAddress",
                           city, region, postal_code AS "postalCode", country, is_default AS "isDefault"`,
                [
                    req.user.id, values.recipient_name, values.phone || null,
                    values.street_address, values.city, values.region,
                    values.postal_code, values.country, Boolean(values.is_default)
                ]
            );
            await client.query("COMMIT");
            return res.status(201).json({ success: true, address: result.rows[0] });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    });

    router.put("/addresses/:id", authenticateToken, async (req, res) => {
        const addressId = Number(req.params.id);
        if (!Number.isSafeInteger(addressId) || addressId < 1) {
            return res.status(400).json({ success: false, message: "Invalid address id" });
        }
        const parsed = addressInput(req.body, true);
        if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });
        const values = parsed.values;
        const columns = Object.keys(values);
        if (!columns.length) return res.status(400).json({ success: false, message: "No address fields provided" });

        const client = await db.connect();
        try {
            await client.query("BEGIN");
            if (values.is_default) {
                await client.query("UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1", [req.user.id]);
            }
            const assignments = columns.map((column, index) => `${column} = $${index + 1}`);
            assignments.push("updated_at = NOW()");
            const result = await client.query(
                `UPDATE user_addresses SET ${assignments.join(", ")}
                 WHERE id = $${columns.length + 1} AND user_id = $${columns.length + 2}
                 RETURNING id, recipient_name AS "recipientName", phone, street_address AS "streetAddress",
                           city, region, postal_code AS "postalCode", country, is_default AS "isDefault"`,
                [...columns.map(column => values[column]), addressId, req.user.id]
            );
            if (!result.rowCount) {
                await client.query("ROLLBACK");
                return res.status(404).json({ success: false, message: "Address not found" });
            }
            await client.query("COMMIT");
            return res.json({ success: true, address: result.rows[0] });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    });

    router.delete("/addresses/:id", authenticateToken, async (req, res) => {
        const addressId = Number(req.params.id);
        if (!Number.isSafeInteger(addressId) || addressId < 1) {
            return res.status(400).json({ success: false, message: "Invalid address id" });
        }
        const result = await db.query(
            "DELETE FROM user_addresses WHERE id = $1 AND user_id = $2 RETURNING id",
            [addressId, req.user.id]
        );
        if (!result.rowCount) return res.status(404).json({ success: false, message: "Address not found" });
        return res.status(204).end();
    });

    const listUsers = async (req, res) => {
        const result = await db.query(
            `SELECT id, name, email, phone, 'customer' AS role, created_at
             FROM users ORDER BY created_at DESC`
        );
        return res.json({ success: true, count: result.rowCount, users: result.rows });
    };
    router.get("/admin/users", authenticateToken, requireAdmin, listUsers);
    adminRouter.use(authenticateToken, requireAdmin);
    adminRouter.get("/users", listUsers);

    return { router, adminRouter };
}

module.exports = { createUserRoutes, addressInput };
