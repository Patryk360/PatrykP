"use strict";
const { Router } = require("express");
const nodemailer = require("nodemailer");
const { rateLimit, requireAdmin } = require("../security.js");
const app = Router();

const services = {
    druk3d: "Druk 3D",
    dev: "Programowanie",
    embedded: "Systemy Embedded",
    drone: "Nagrywanie dronem"
};

let mailTransporter = null;
let mailTransporterChecked = false;

const getMailTransporter = () => {
    if (mailTransporterChecked) return mailTransporter;
    mailTransporterChecked = true;
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass || !process.env.NOTIFY_EMAIL) return null;
    const port = Number(process.env.SMTP_PORT) || 587;
    mailTransporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
    });
    return mailTransporter;
};

const sendOfferNotification = (offer) => {
    const transporter = getMailTransporter();
    if (!transporter) return;
    transporter.sendMail({
        from: `"PatrykP" <${process.env.SMTP_USER}>`,
        to: process.env.NOTIFY_EMAIL,
        subject: "Nowe zgłoszenie z ofert: " + offer.service,
        text: "Nowe zgłoszenie z formularza ofert.\n\nUsługa: " + offer.service + "\nImię lub nick: " + offer.name + "\nAdres e-mail: " + offer.email + "\n\nOpis:\n" + offer.message
    }).catch((error) => {
        console.error("Błąd wysyłki powiadomienia o zgłoszeniu:", error);
    });
};

module.exports = (conn, r) => {
    const adminOnly = requireAdmin(conn, r);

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
        const offer = {
            id,
            name: name.trim(),
            email,
            service: services[service],
            serviceKey: service,
            message: message.trim(),
            status: "new",
            createdAt: Date.now()
        };
        await r.table("Offers").insert(offer).run(conn);
        sendOfferNotification(offer);
        res.redirect("/contact?sent=1&service=" + service);
    });

    app.get("/admin/offers", adminOnly, async (req, res) => {
        const offers = await r.table("Offers").orderBy(r.desc("createdAt")).coerceTo("array").run(conn);
        res.render("html/admin/offers.html", { token: req.cookies.token, offers });
    });

    app.post("/admin/offers/:id/done", adminOnly, async (req, res) => {
        await r.table("Offers").get(req.params.id).update({ status: "done" }).run(conn);
        res.redirect("/admin/offers");
    });

    app.post("/admin/offers/:id/delete", adminOnly, async (req, res) => {
        await r.table("Offers").get(req.params.id).delete().run(conn);
        res.redirect("/admin/offers");
    });

    return app;
}
