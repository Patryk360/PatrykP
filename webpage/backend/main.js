"use strict";
const path = require("path");
const express = require("express");
const http = require("http");
const app = express();
app.use(require("cookie-parser")());
app.set("trust proxy", 1);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));
app.use(require("helmet")({
    // Wyjątki CSP tylko dla tego, czego strona faktycznie używa:
    // Google Fonts, bootstrap-icons z jsdelivr, widget Chatbase i atrybuty style=.
    // 'unsafe-inline' dla skryptów jest potrzebne przez inline loader Chatbase
    // w stopce; docelowo warto przenieść go do pliku i usunąć ten wyjątek.
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://www.chatbase.co"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdn.jsdelivr.net"],
            fontSrc: ["'self'", "data:", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "https://www.chatbase.co", "wss://www.chatbase.co"],
            frameSrc: ["https://www.chatbase.co"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            frameAncestors: ["'self'"]
        }
    },
    // Chatbase ładuje się w iframe z innej domeny
    crossOriginEmbedderPolicy: false
}));
app.use(require("./security.js").originCheck);
app.use(require("compression")());
const server = http.createServer(app);

module.exports = (conn, r) => {
    app.engine(".html", require("ejs").__express);
    app.set("views", path.join(__dirname, "../frontend"));
    app.set("view engine", "html");

    app.get("/", (req, res) => {
        res.render("html/main.html", { token: req.cookies.token });
    });
    app.get("/voyagerzero", (req, res) => {
        res.render("html/voyagerzero.html", { token: req.cookies.token });
    });
    app.get("/offers", (req, res) => {
        res.render("html/offers.html", { token: req.cookies.token });
    });

    app.use("/", require("./blog/blog.js")(conn, r));

    app.use("/", require("./learn/words.js")());
    app.use("/", require("./portfolio/cv.js")());
    app.use("/", require("./portfolio/pmSchedule.js")());
    app.use("/", require("./fun/snake.js")());
    app.use("/", require("./fun/kaligula.js")());

    app.use("/", require("./dashboard/auth.js")(conn, r));
    app.use("/", require("./dashboard/register.js")(conn, r));
    app.use("/", require("./dashboard/profile.js")(conn, r));
    app.use("/", require("./dashboard/ytdownloader.js")(conn, r));

    app.use("/api", require("./api/stripe.js")(conn, r));
    app.use("/api", require("./api/ytdownloader.js")(conn, r));
    app.use("/map", express.static(path.join(__dirname, "../../resources/sitemap")));
    app.use("/kaligula", express.static(path.join(__dirname, "../../resources/kaligula")));
    app.use("/wordsjson", express.static(path.join(__dirname, "../../resources/words")));
    app.use("/images", express.static(path.join(__dirname, "../../resources/images")));
    app.use("/bootstrap/css", express.static(path.join(__dirname, "../../resources/bootstrap-5.3.8-dist/css")));
    app.use("/bootstrap/js", express.static(path.join(__dirname, "../../resources/bootstrap-5.3.8-dist/js")));
    app.use("/css", express.static(path.join(__dirname, "../frontend/css")));
    app.use("/js", express.static(path.join(__dirname, "../frontend/js")));
    app.use("/jquery", express.static(path.join(__dirname, "../../resources/jquery-3.6.0")));
    app.use("/ckeditor", express.static(path.join(__dirname, "../../resources/ckeditor5")));
    app.use("/particles", express.static(path.join(__dirname, "../../resources/particles.js-2.0")));

    app.use((req, res) => {
        res.status(404).render("html/httpStatus/404.html", {
            err: {
                code: "Nie znaleziono strony " + req.url
            },
            token: req.cookies.token
        });
    });

    // Handler błędów Express musi mieć 4 argumenty, inaczej nie zadziała
    app.use((error, req, res, next) => {
        console.error(error);
        res.status(500).render("html/httpStatus/500.html", {
            err: {
                url: req.url,
                code: "Błąd serwera"
            },
            token: req.cookies.token
        });
    });

    const listener = server.listen(process.env.PORT || 8080, () => {
        console.log("Panel uruchomiony na porcie " + listener.address().port);
    });
}