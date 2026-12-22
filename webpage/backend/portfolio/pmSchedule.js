"use strict";
const { Router } = require("express");
const app = Router();
const healthUrl = "https://api.patrykp.com.pl/health";
const cacheTtlMs = 60 * 1000;
let cachedVersion = null;
let cachedAt = 0;

const fetchVersion = async () => {
    const response = await fetch(healthUrl, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(3000)
    });
    if (!response.ok) {
        throw new Error("PM Dojazd API responded with " + response.status);
    }
    const data = await response.json();
    return {
        appVersion: typeof data.appVersion === "string" ? data.appVersion : null,
        appApkAvailable: data.appApkAvailable === true,
        appApkSizeBytes: Number.isFinite(data.appApkSizeBytes) ? data.appApkSizeBytes : null
    };
};

module.exports = () => {
    app.get("/pm-schedule", (req, res) => {
        res.redirect(301, "/pm-dojazd");
    });

    app.get("/pm-dojazd", (req, res) => {
        res.render("html/portfolio/pm-schedule.html", { token: req.cookies.token });
    });

    app.get("/api/pm-schedule/version", async (req, res) => {
        try {
            if (!cachedVersion || Date.now() - cachedAt > cacheTtlMs) {
                cachedVersion = await fetchVersion();
                cachedAt = Date.now();
            }
            res.set("Cache-Control", "public, max-age=60");
            res.json(cachedVersion);
        } catch (error) {
            res.status(502).json({ error: "version_unavailable" });
        }
    });

    return app;
};
