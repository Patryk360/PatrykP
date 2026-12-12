"use strict";
require("dotenv").config({ quiet: true });
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { Router } = require("express");
const app = Router();
module.exports = (conn, r) => {
    // Publiczny endpoint testowy /stripe/test został usunięty.
    // Prawdziwe płatności wymagają osobnego kroku: tworzenia sesji dla
    // zalogowanego użytkownika i webhooka z weryfikacją podpisu Stripe.
    const sessionStatus = async (req, res) => {
        try {
            if (!/^cs_[A-Za-z0-9_]+$/.test(req.params.id)) return res.redirect("/");
            const session = await stripe.checkout.sessions.retrieve(req.params.id);
            console.log(session.status);
        } catch (err) {
            console.error("Błąd pobierania sesji Stripe");
        }
        res.redirect("/");
    };
    app.get('/stripe/success/:id', sessionStatus);
    app.get('/stripe/cancel/:id', sessionStatus);
    return app;
}
