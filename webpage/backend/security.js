"use strict";
const sanitizeHtml = require("sanitize-html");

const SESSION_MS = 7 * 24 * 60 * 60 * 1000; // 7 dni

const sessionCookieOptions = () => ({
    httpOnly: true,
    sameSite: "lax",
    // secure tylko w produkcji (HTTPS); lokalnie http://localhost musi działać
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MS,
    path: "/"
});

// Zwraca użytkownika dla ważnego tokenu sesji albo null.
// Token po czasie wygaśnięcia jest czyszczony w bazie i nie działa.
const getCurrentUser = async (req, conn, r) => {
    const token = req.cookies && req.cookies.token;
    if (!token || typeof token !== "string") return null;
    const users = await r.table("Users").getAll(token, { index: "token" }).coerceTo("array").run(conn);
    const user = users[0];
    if (!user) return null;
    if (!user.tokenExpired || user.tokenExpired <= Date.now()) {
        await r.table("Users").get(user.id).update({ token: false, tokenExpired: false }).run(conn);
        return null;
    }
    return user;
};

const requireAdmin = (conn, r) => async (req, res, next) => {
    const user = await getCurrentUser(req, conn, r);
    if (!user) return res.redirect("/login");
    if (user.isAdmin !== true) return res.status(403).send("Forbidden");
    req.currentUser = user;
    next();
};

// Prosty rate limit w pamięci procesu (per IP i ścieżka).
const rateLimit = ({ windowMs, max }) => {
    const hits = new Map();
    return (req, res, next) => {
        const key = req.ip + ":" + req.path;
        const now = Date.now();
        const entry = hits.get(key);
        if (!entry || entry.resetAt <= now) {
            hits.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }
        entry.count += 1;
        if (entry.count > max) {
            return res.status(429).send("Zbyt wiele prób. Spróbuj ponownie za kilka minut.");
        }
        next();
    };
};

// Ochrona CSRF: żądania zmieniające stan z obcego Origin/Referera są odrzucane.
// Razem z ciasteczkiem sameSite=lax chroni formularze i fetch() z własnej strony.
const normalizeHost = (value) => {
    if (!value || typeof value !== "string") return null;
    const candidate = value.includes("://") ? value : "http://" + value;
    try { return new URL(candidate).hostname.toLowerCase(); } catch (e) { return null; }
};

const originCheck = (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const fetchSite = req.get("sec-fetch-site");
    if (fetchSite === "same-origin") return next();
    if (fetchSite && !["same-site", "none"].includes(fetchSite)) {
        return res.status(403).send("Forbidden");
    }
    const origin = req.get("origin") || req.get("referer");
    if (origin) {
        const originHost = normalizeHost(origin);
        const requestHost = normalizeHost(req.get("host"));
        const domainHost = process.env.DOMAIN ? normalizeHost(process.env.DOMAIN) : null;
        if (!originHost || (originHost !== requestHost && originHost !== domainHost)) {
            return res.status(403).send("Forbidden");
        }
    }
    next();
};

// Allowlista HTML dla treści bloga (CKEditor): formatowanie tak, skrypty nie.
const sanitizeBlogContent = (html) => sanitizeHtml(String(html || ""), {
    allowedTags: [
        "p", "br", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
        "blockquote", "code", "pre", "h2", "h3", "h4", "img", "figure", "figcaption",
        "table", "thead", "tbody", "tr", "th", "td", "span", "div"
    ],
    allowedAttributes: {
        a: ["href", "title", "target", "rel"],
        img: ["src", "alt", "title", "width", "height"],
        "*": ["class"]
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    transformTags: {
        a: (tagName, attribs) => ({
            tagName,
            attribs: { ...attribs, rel: "noopener noreferrer" }
        })
    }
});

// Rozpoznaje format obrazu po sygnaturze pliku, nie po deklaracji klienta.
const detectImageType = (buffer) => {
    if (!buffer || buffer.length < 12) return null;
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return "image/png";
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
    if (buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a") return "image/gif";
    if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
    return null;
};

module.exports = {
    SESSION_MS,
    sessionCookieOptions,
    getCurrentUser,
    requireAdmin,
    rateLimit,
    originCheck,
    sanitizeBlogContent,
    detectImageType
};
