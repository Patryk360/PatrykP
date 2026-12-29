"use strict";
const { Router } = require("express");
const app = Router();

module.exports = (conn, r) => {
    app.get('/ytdownloader', async (req, res) => {
        res.render("html/portfolio/ytdownloader.html", { token: req.cookies.token });
    });
    return app;
}
