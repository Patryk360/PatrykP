"use strict";
const { Router } = require("express");
const app = Router();
const multer = require('multer');
const { getCurrentUser, sanitizeBlogContent, detectImageType } = require("../security.js");
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }
});

module.exports = (conn, r) => {
    // Autoryzacja PRZED przyjęciem pliku przez multer
    const requireUser = async (req, res, next) => {
        try {
            const user = await getCurrentUser(req, conn, r);
            if (!user) return res.status(401).json({ error: "Nieautoryzowany" });
            req.user = user;
            next();
        } catch (err) {
            res.status(500).json({ error: "Błąd serwera" });
        }
    };

    const uploadSingle = (field) => (req, res, next) => {
        upload.single(field)(req, res, (err) => {
            if (err) return res.status(400).json({ error: "Błąd pliku (dozwolone obrazy do 5 MB)" });
            next();
        });
    };

    const saveImage = async (req, blogId) => {
        const mimetype = detectImageType(req.file.buffer);
        if (!mimetype) return null;
        const result = await r.table("Data").insert({
            type: "image",
            blogId,
            data: req.file.buffer,
            mimetype,
            createdAt: r.now()
        }).run(conn);
        req.file.buffer = null;
        return result.generated_keys[0];
    };

    app.get("/blogs", async (req, res) => {
        try {
            const blogs = await r.table("Data").filter({ type: "blog" }).run(conn);
            const blogsArray = await blogs.toArray();
            res.render("html/blog/blogs.html", { token: req.cookies.token, blogs: blogsArray });
        } catch (err) {
            res.status(500).send("Błąd bazy danych");
        }
    });

    app.get("/makeblog", async (req, res) => {
        const user = await getCurrentUser(req, conn, r);
        if (!user) return res.redirect("/login");
        res.render("html/blog/makeBlog.html", { token: req.cookies.token });
    });

    app.get("/blog/:id", async (req, res) => {
        try {
            const blog = await r.table("Data").get(req.params.id).run(conn);
            if (!blog || blog.type !== "blog") return res.status(404).send("Nie znaleziono posta");

            // Sanitizacja także przy renderze, żeby stare posty też były bezpieczne
            blog.content = sanitizeBlogContent(blog.content);
            res.render("html/blog/blog.html", {
                token: req.cookies.token,
                blog: blog
            });
        } catch (err) {
            res.status(500).send("Błąd bazy danych");
        }
    });

    app.post('/makeblog/upload/:blogId', requireUser, uploadSingle('upload'), async (req, res) => {
        if (!req.file) return res.status(400).json({ error: 'Błąd pliku' });
        try {
            const imageId = await saveImage(req, req.params.blogId);
            if (!imageId) return res.status(400).json({ error: 'Dozwolone formaty: PNG, JPEG, GIF, WebP' });
            res.json({ url: `/blog/image/${imageId}` });
        } catch (err) {
            res.status(500).json({ error: "Błąd zapisu obrazu" });
        }
    });

    app.get('/blog/image/:id', async (req, res) => {
        try {
            const image = await r.table("Data").get(req.params.id).run(conn);

            if (image && image.type === "image") {
                const allowed = ["image/png", "image/jpeg", "image/gif", "image/webp"];
                res.set('Content-Type', allowed.includes(image.mimetype) ? image.mimetype : "application/octet-stream");
                res.set('X-Content-Type-Options', 'nosniff');
                res.set('Content-Disposition', 'inline');
                res.send(image.data);
            } else {
                res.status(404).send('Nie znaleziono');
            }
        } catch (err) {
            res.status(500).send("Błąd serwera");
        }
    });

    app.post('/blog/save', requireUser, uploadSingle('thumbnail'), async (req, res) => {
        const { title, description, content } = req.body || {};

        if (typeof title !== "string" || typeof content !== "string" || !title.trim() || !content.trim()
            || title.length > 200 || content.length > 200000
            || (description !== undefined && (typeof description !== "string" || description.length > 1000))) {
            return res.status(400).json({ error: 'Tytuł i treść są wymagane.' });
        }

        try {
            let thumbnailUrl = '/images/default-blog.png';

            if (req.file) {
                const imageId = await saveImage(req, req.body.blogId);
                if (!imageId) return res.status(400).json({ error: 'Dozwolone formaty: PNG, JPEG, GIF, WebP' });
                thumbnailUrl = `/blog/image/${imageId}`;
            }

            const newBlog = {
                type: "blog",
                title,
                image: thumbnailUrl,
                blogId: req.body.blogId,
                description: description || (title.substring(0, 50) + "..."),
                content: sanitizeBlogContent(content),
                author: req.user.username,
                createdAt: new Date().toISOString().split('T')[0]
            };

            const result = await r.table("Data").insert(newBlog).run(conn);
            const blogId = result.generated_keys[0];

            res.status(200).json({ id: blogId });
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Błąd zapisu posta" });
        }
    });

    app.post('/blog/delete/:id', requireUser, async (req, res) => {
        const status = await r.table("Data").getAll(req.params.id, { index: "blogId" }).filter({ type: "blog" }).coerceTo('array').run(conn);
        if (!status.length) return res.json({ error: "Nie znaleziono bloga" });
        if (status[0].author !== req.user.username) return res.status(403).json({ error: "Nie masz uprawnień do usunięcia tego bloga" });
        await r.table("Data").getAll(req.params.id, { index: "blogId" }).delete().run(conn);

        res.json({ status: "Usunięto blog" });
    });

    return app;
}
