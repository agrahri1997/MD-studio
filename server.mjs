import express from "express";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "24mb" }));
let browser,
  launchPromise,
  active = 0;
const clients = new Map();
const WINDOW = 60000,
  LIMIT = 60;
const fonts = readFileSync("public/fonts/fonts.css", "utf8").replace(
  /url\((\/fonts\/[^)]+)\)/g,
  (_, p) =>
    `url(data:font/ttf;base64,${readFileSync("public" + p).toString("base64")})`,
);
async function getBrowser() {
  if (browser?.isConnected()) return browser;
  if (!launchPromise)
    launchPromise = chromium
      .launch({
        args: process.env.CHROMIUM_SANDBOX === "1" ? [] : ["--no-sandbox"],
      })
      .then((b) => {
        browser = b;
        b.on("disconnected", () => {
          if (browser === b) browser = undefined;
        });
        return b;
      })
      .finally(() => {
        launchPromise = undefined;
      });
  return launchPromise;
}
const safe = (s) =>
  String(s || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
app.get("/api/health", (_, res) =>
  res.json({ status: "ok", activeJobs: active }),
);
app.post("/api/pdf", async (req, res) => {
  const body = req.body;
  if (
    !body ||
    typeof body.html !== "string" ||
    typeof body.css !== "string" ||
    body.html.length > 20 * 1024 * 1024 ||
    body.css.length > 500000 ||
    !["A4", "Letter"].includes(body.paper) ||
    !["portrait", "landscape"].includes(body.orientation) ||
    !Number.isFinite(body.margin) ||
    body.margin < 12 ||
    body.margin > 32 ||
    typeof body.numbers !== "boolean" ||
    typeof body.header !== "string" ||
    typeof body.footer !== "string" ||
    body.header.length > 150 ||
    body.footer.length > 150
  )
    return res
      .status(400)
      .json({ error: "Invalid document or page settings." });
  const now = Date.now(),
    ip = req.ip || "unknown";
  for (const [key, v] of clients) if (v.expires < now) clients.delete(key);
  const bucket = clients.get(ip) || { count: 0, expires: now + WINDOW };
  bucket.count++;
  clients.set(ip, bucket);
  if (bucket.count > LIMIT) {
    res.set("Retry-After", String(Math.ceil((bucket.expires - now) / 1000)));
    return res.status(429).json({
      error: "Too many PDF requests. Please wait a minute and retry.",
    });
  }
  if (active >= 3) {
    res.set("Retry-After", "3");
    return res
      .status(429)
      .json({ error: "The PDF studio is busy. Please try again in a moment." });
  }
  active++;
  let context,
    cancelled = false,
    expired = false;
  const disconnect = () => {
    if (!res.writableEnded) {
      cancelled = true;
      void context?.close().catch(() => {});
    }
  };
  res.on("close", disconnect);
  const deadline = setTimeout(() => {
    expired = true;
    void context?.close().catch(() => {});
  }, 45000);
  try {
    const b = await getBrowser();
    if (cancelled || expired) throw Error("Cancelled");
    context = await b.newContext({
      javaScriptEnabled: false,
      serviceWorkers: "block",
    });
    if (cancelled || expired) throw Error("Cancelled");
    await context.route("**/*", (r) => r.abort());
    const page = await context.newPage();
    await page.emulateMedia({ media: "print" });
    await page.setContent(
      `<html><head><meta charset="utf-8"><style>${fonts}\n${body.css.replace(/<\/style/gi, "\\3c /style")}</style></head><body>${body.html}</body></html>`,
      { waitUntil: "load", timeout: 25000 },
    );
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => {
      document.querySelectorAll("details").forEach((el) => (el.open = true));
    });
    const brokenImages = await page.evaluate(() =>
      Array.from(document.images).some(
        (img) => !img.complete || img.naturalWidth === 0,
      ),
    );
    if (brokenImages) {
      res.status(422).json({
        error:
          "An image could not be rendered. Replace the broken image before exporting.",
      });
      return;
    }
    const hidden = await page.evaluate(() => {
      const article = document.querySelector(".document-body");
      if (!article) return false;
      const tree = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
      let text;
      while ((text = tree.nextNode())) {
        if (!text.textContent.trim()) continue;
        const el = text.parentElement;
        if (!el || ["STYLE", "SCRIPT"].includes(el.tagName)) continue;
        const s = getComputedStyle(el);
        if (
          parseFloat(s.fontSize) <= 1 ||
          parseFloat(s.lineHeight) === 0 ||
          /rgba\([^)]*,\s*0(?:\.0+)?\)/.test(s.color) ||
          /\/\s*0(?:\.0+)?\s*\)/.test(s.color) ||
          !el.getClientRects().length
        )
          return true;
      }
      return false;
    });
    if (hidden) {
      res.status(422).json({
        error:
          "Some document text is hidden or has zero-size type in the print layout. Adjust the custom CSS or pause it before exporting.",
      });
      return;
    }
    const m = body.margin;
    const pdf = await page.pdf({
      format: body.paper,
      landscape: body.orientation === "landscape",
      timeout: 25000,
      printBackground: true,
      tagged: true,
      outline: true,
      margin: {
        top: `${m}mm`,
        bottom: `${m}mm`,
        left: `${m}mm`,
        right: `${m}mm`,
      },
      displayHeaderFooter: true,
      headerTemplate: `<div style="font:9px sans-serif;color:#596452;width:100%;margin:0 ${m}mm">${safe(body.header)}</div>`,
      footerTemplate: `<div style="font:9px sans-serif;color:#596452;width:100%;margin:0 ${m}mm;display:flex;justify-content:space-between"><span>${safe(body.footer)}</span>${body.numbers ? '<span class="pageNumber"></span>' : ""}</div>`,
    });
    if (!cancelled && !expired)
      res.set("Cache-Control", "no-store").type("application/pdf").send(pdf);
    else if (!cancelled)
      res.status(504).json({
        error: "PDF generation timed out. Try a smaller document or retry.",
      });
  } catch (e) {
    if (!cancelled && !res.headersSent)
      res.status(expired ? 504 : 500).json({
        error: expired
          ? "PDF generation timed out. Your source is safe."
          : "PDF generation failed. Your source is safe. Retry or use browser print.",
      });
    if (!cancelled && !expired) console.error("PDF job:", e.message);
  } finally {
    clearTimeout(deadline);
    res.off("close", disconnect);
    await context?.close().catch(() => {});
    active--;
  }
});
app.use((err, req, res, next) => {
  if (err?.type === "entity.too.large")
    return res.status(413).json({
      error:
        "This export exceeds the 24 MB request limit. Reduce embedded image sizes.",
    });
  if (err instanceof SyntaxError)
    return res.status(400).json({ error: "Invalid JSON request." });
  next(err);
});
if (process.env.NODE_ENV === "production" || process.argv.includes("--production"))
  app.use(express.static("dist"));
else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true, allowedHosts: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
const server = app.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
  console.log(`MD Studio ready on port ${process.env.PORT || 3000}`),
);
server.requestTimeout = 60000;
server.on("error", (err) => {
  console.error(err);
  process.exit(1);
});
process.on("SIGTERM", async () => {
  await browser?.close();
  server.close(() => process.exit(0));
});
