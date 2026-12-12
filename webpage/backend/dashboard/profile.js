"use strict";
const { Router } = require("express");
const { getCurrentUser } = require("../security.js");
const app = Router();
module.exports = (conn, r) => {
    app.get("/profile", async (req, res) => {
        const user = await getCurrentUser(req, conn, r);
        if (!user) return res.redirect("/login");
        const { id, username, email } = user;
        res.render("html/dashboard/profile.html", { token: req.cookies.token, data: { id, username, email } });
    });
    app.get("/profile/edit", async (req, res) => {
        const user = await getCurrentUser(req, conn, r);
        if (!user) return res.redirect("/login");
        const { id, username, email } = user;
        res.render("html/dashboard/editprofile.html", { token: req.cookies.token, data: { id, username, email } });
    });
    return app;
}
