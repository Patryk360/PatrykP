"use strict";
const { Router } = require("express");
const { rateLimit } = require("../security.js");
const app = Router();

const services = {
    druk3d: "Druk 3D",
    dev: "Programowanie",
    embedded: "Systemy Embedded",
    drone: "Nagrywanie dronem"
};

module.exports = (conn, r) => {
    app.get("/offers", (req, res) => {
        res.render("html/offers.html", { token: req.cookies.token });
    });

    app.get("/contact", (req, res) => {
        const service = typeof req.query.service === "string" && services[req.query.service] ? req.query.service : "";
        res.render("html/contact.html", {
            token: req.cookies.token,
            services,
            service,
            sent: req.query.sent === "1",
            error: req.query.error === "1"
        });
    });

    app.post("/contact/submit", rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }), async (req, res) => {
        const { name, email, service, message } = req.body || {};
        const validName = typeof name === "string" && name.trim().length >= 2 && name.length <= 64;
        const validEmail = typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        const validService = typeof service === "string" && Boolean(services[service]);
        const validMessage = typeof message === "string" && message.trim().length >= 10 && message.length <= 2000;
        if (!validName || !validEmail || !validService || !validMessage) {
            const fallback = validService ? service : "";
            return res.redirect("/contact?error=1" + (fallback ? "&service=" + fallback : ""));
        }
        const id = await r.uuid().run(conn);
        await r.table("Offers").insert({
            id,
            name: name.trim(),
            email,
            service: services[service],
            serviceKey: service,
            message: message.trim(),
            status: "new",
            createdAt: Date.now()
        }).run(conn);
        res.redirect("/contact?sent=1&service=" + service);
    });

    return app;
}
