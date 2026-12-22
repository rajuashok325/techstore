require("dotenv").config();

const fs = require("node:fs/promises");
const path = require("node:path");
const db = require("./db");

async function migrate() {
    const migrationPath = path.resolve(__dirname, "../../migrations/001_initial_schema.sql");
    const sql = await fs.readFile(migrationPath, "utf8");
    await db.query(sql);
    console.log("Applied idempotent additive migration 001_initial_schema.sql.");
}

migrate()
    .catch(error => {
        console.error("Migration failed:", error.message);
        process.exitCode = 1;
    })
    .finally(() => db.end());
