function databaseConfig() {
    if (process.env.DATABASE_URL) {
        return {
            connectionString: process.env.DATABASE_URL,
            ssl: process.env.DATABASE_SSL === "true"
                ? { rejectUnauthorized: true }
                : undefined,
            max: Number(process.env.PGPOOL_MAX || 10)
        };
    }

    const host = process.env.PGHOST;
    const user = process.env.PGUSER;
    const database = process.env.PGDATABASE || "techstore_db";
    if (!host || !user) {
        throw new Error("Set DATABASE_URL or PGHOST and PGUSER; no database credentials are bundled.");
    }

    return {
        host,
        port: Number(process.env.PGPORT || 5432),
        database,
        user,
        password: process.env.PGPASSWORD,
        ssl: process.env.DATABASE_SSL === "true"
            ? { rejectUnauthorized: true }
            : undefined,
        max: Number(process.env.PGPOOL_MAX || 10)
    };
}

module.exports = { databaseConfig };
