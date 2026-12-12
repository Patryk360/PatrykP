"use strict";
const { Router } = require("express");
const bcrypt = require("bcrypt");
const { SESSION_MS, sessionCookieOptions, rateLimit } = require("../security.js");
const app = Router();
module.exports = (conn, r) => {
    app.get("/login", async (req, res) => {
        res.render("html/dashboard/auth.html", { token: req.cookies.token });
    });
    app.post("/login/submit", rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }), async (req, res) => {
        const { username, password } = req.body || {};
        if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
            return res.redirect("/login?l=error");
        }
        const user = await r.table("Users").getAll(username, { index: "username" }).coerceTo("array").run(conn);
        if (user.length === 0) return res.redirect("/login?l=error");
        if (!user[0].verified) return res.redirect("/login?l=error");
        const compare = await bcrypt.compare(password, user[0].password);
        if (!compare) return res.redirect("/login?l=error");
        const token = await r.uuid().run(conn);
        const tokenExpired = Date.now() + SESSION_MS;
        await r.table("Users").get(user[0].id).update({ token, tokenExpired }).run(conn);
        res.cookie("token", token, sessionCookieOptions());
        res.redirect("/?l=success");
    });
    app.get("/logout", async (req, res) => {
        const token = req.cookies.token;
        if (!token) return res.redirect("/");
        await r.table("Users").getAll(token, { index: "token" }).update({ token: false, tokenExpired: false }).run(conn);
        res.clearCookie("token", { ...sessionCookieOptions(), maxAge: undefined });
        res.redirect("/");
    });
    return app;
}
