require("dotenv").config();

const bcrypt = require("bcryptjs");
const db = require("../db");
const { EMAIL_PATTERN } = require("../routes/auth");

async function createAdmin() {
    const name = process.env.ADMIN_NAME?.trim();
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!name || name.length < 2 || !email || !EMAIL_PATTERN.test(email) ||
        typeof password !== "string" || password.length < 12 || password.length > 128) {
        throw new Error("Provide ADMIN_NAME, ADMIN_EMAIL and an ADMIN_PASSWORD of 12 to 128 characters through a secure environment.");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await db.query(
        `INSERT INTO admins (name, email, password_hash)
         VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING
         RETURNING id, name, email`,
        [name, email, passwordHash]
    );
    if (!result.rowCount) throw new Error("An administrator with this email already exists; no record was changed.");
    console.log(`Administrator created: ${result.rows[0].email}`);
}

createAdmin()
    .catch(error => {
        console.error("Administrator provisioning failed:", error.message);
        process.exitCode = 1;
    })
    .finally(() => db.end());
