"use strict";
const { Router } = require("express");
const { getCurrentUser, rateLimit } = require("../security.js");
const app = Router();
module.exports = (conn, r) => {
    app.get("/profile", async (req, res) => {
        const user = await getCurrentUser(req, conn, r);
        if (!user) return res.redirect("/login");
        const { id, username, email, bio, isAdmin } = user;
        res.render("html/dashboard/profile.html", { token: req.cookies.token, saved: req.query.saved === "1", data: { id, username, email, bio: bio || "", isAdmin: isAdmin === true } });
    });
    app.get("/profile/edit", async (req, res) => {
        const user = await getCurrentUser(req, conn, r);
        if (!user) return res.redirect("/login");
        const { id, username, email, bio } = user;
        res.render("html/dashboard/editprofile.html", { token: req.cookies.token, error: typeof req.query.error === "string" ? req.query.error : "", data: { id, username, email, bio: bio || "" } });
    });
    app.post("/profile/edit/submit", rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }), async (req, res) => {
        const user = await getCurrentUser(req, conn, r);
        if (!user) return res.redirect("/login");
        const { username, email, bio } = req.body || {};
        const validUsername = typeof username === "string" && /^[A-Za-z0-9_.-]{3,32}$/.test(username);
        const validEmail = typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        const validBio = bio === undefined || (typeof bio === "string" && bio.length <= 300);
        if (!validUsername || !validEmail || !validBio) {
            return res.redirect("/profile/edit?error=invalid");
        }
        const sameUsername = await r.table("Users").getAll(username, { index: "username" }).coerceTo("array").run(conn);
        if (sameUsername.some((entry) => entry.id !== user.id)) {
            return res.redirect("/profile/edit?error=taken");
        }
        const sameEmail = await r.table("Users").filter({ email }).coerceTo("array").run(conn);
        if (sameEmail.some((entry) => entry.id !== user.id)) {
            return res.redirect("/profile/edit?error=taken");
        }
        await r.table("Users").get(user.id).update({ username, email, bio: typeof bio === "string" ? bio.trim() : "" }).run(conn);
        res.redirect("/profile?saved=1");
    });
    return app;
}
