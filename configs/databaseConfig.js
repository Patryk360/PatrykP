require("dotenv").config({ quiet: true });
module.exports = {
    database: {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT) || 28015,
        db: process.env.DB_NAME || "PatrykP_dev",
        user: process.env.DB_USER,
        password: process.env.DB_PASS
    }
}
