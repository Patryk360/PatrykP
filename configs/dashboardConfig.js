require("dotenv").config({ quiet: true });
module.exports = {
    domain: process.env.DOMAIN || "http://localhost:8080",
}
