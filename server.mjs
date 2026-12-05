import express from "express";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
let browser,
  launchPromise,
  active = 0;
const clients = new Map();
const WINDOW = 10 * 60 * 1000,
  LIMIT = Number(process.env.RATE_LIMIT_MAX || 15);

const ALLOWED_CORS_ORIGINS = new Set([
  "https://md.forgegrowai.com",
  "https://forgegrowai.com",
  "https://www.forgegrowai.com",
]);

function isLoopbackIp(ip) {
  return /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/i.test(String(ip || ""));
}

const SAFE_DATA_URL_PREFIXES = [
  "data:font/",
  "data:application/font",
  "data:image/png",
  "data:image/jpeg",
  "data:image/webp",
  "data:image/gif",
];

function isAllowedPdfResourceUrl(rawUrl) {
  if (rawUrl === "about:blank") return true;
  const lower = String(rawUrl || "").trim().toLowerCase();
  if (lower.startsWith("data:text/html") || lower.startsWith("data:image/svg+xml")) {
    return false;
  }
  if (lower.startsWith("data:")) {
    return SAFE_DATA_URL_PREFIXES.some((prefix) => lower.startsWith(prefix));
  }
  return false;
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_CORS_ORIGINS.has(origin)) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

const rawFontsCss = readFileSync("public/fonts/fonts.css", "utf8");
const fontFaceBlocks = rawFontsCss
  .split(/(?=@font-face\s*\{)/g)
  .map((block) => block.trim())
  .filter(Boolean)
  .map((block) => ({
    css: block.replace(
      /url\((\/fonts\/[^)]+)\)/g,
      (_, p) =>
        `url(data:font/ttf;base64,${readFileSync("public" + p).toString("base64")})`,
    ),
    family:
      block.match(/font-family:\s*['"]?([^'";]+)['"]?/i)?.[1] ?? "",
  }));

const INDIC_FONT_RANGES = [
  { family: "Noto Sans Devanagari", regex: /[\u0900-\u097F]/ },
  { family: "Noto Sans Bengali", regex: /[\u0980-\u09FF]/ },
  { family: "Noto Sans Gurmukhi", regex: /[\u0A00-\u0A7F]/ },
  { family: "Noto Sans Gujarati", regex: /[\u0A80-\u0AFF]/ },
  { family: "Noto Sans Oriya", regex: /[\u0B00-\u0B7F]/ },
  { family: "Noto Sans Tamil", regex: /[\u0B80-\u0BFF]/ },
  { family: "Noto Sans Telugu", regex: /[\u0C00-\u0C7F]/ },
  { family: "Noto Sans Kannada", regex: /[\u0C80-\u0CFF]/ },
  { family: "Noto Sans Malayalam", regex: /[\u0D00-\u0D7F]/ },
];

function selectEmbeddedFonts(htmlContent) {
  const neededFamilies = new Set(["DM Sans", "IBM Plex Mono", "Manrope"]);
  for (const rule of INDIC_FONT_RANGES) {
    if (rule.regex.test(htmlContent)) {
      neededFamilies.add(rule.family);
    }
  }
  return fontFaceBlocks
    .filter((b) => neededFamilies.has(b.family))
    .map((b) => b.css)
    .join("\n");
}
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
function sanitizePdfHtml(rawHtml) {
  return String(rawHtml || "")
    .replace(/<(script|iframe|object|embed|style|link|meta|base|form)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|iframe|object|embed|style|link|meta|base|form)\b[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:text\/html|data:image\/svg\+xml)[^"']*\2/gi, '$1=$2#$2');
}
function sanitizePdfCss(rawCss) {
  return String(rawCss || "")
    .replace(/<\/style/gi, "\\3c /style")
    .replace(/@import\b[^;]*(?:;|$)/gi, "")
    .replace(/(?:url|image-set|expression)\s*\([^)]*\)/gi, "none");
}
app.get("/api/health", (_, res) =>
  res.json({ status: "ok", activeJobs: active }),
);
app.post("/api/pdf", async (req, res) => {
  const now = Date.now(),
    ip = req.ip || "unknown";
  for (const [key, v] of clients) if (v.expires < now) clients.delete(key);
  const enforceRateLimit =
    process.env.NODE_ENV === "production" ||
    process.env.ENFORCE_RATE_LIMIT === "1" ||
    !isLoopbackIp(ip);
  if (enforceRateLimit) {
    const bucket = clients.get(ip) || { count: 0, expires: now + WINDOW };
    bucket.count++;
    clients.set(ip, bucket);
    if (bucket.count > LIMIT) {
      res.set("Retry-After", String(Math.ceil((bucket.expires - now) / 1000)));
      return res.status(429).json({
        error: "Too many PDF requests. Please wait a few minutes and retry.",
      });
    }
  }
  const body = req.body;
  if (
    !body ||
    typeof body.html !== "string" ||
    typeof body.css !== "string" ||
    body.html.length > 2 * 1024 * 1024 ||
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
  if (active >= 2) {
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
    await context.route("**/*", (route) => {
      if (isAllowedPdfResourceUrl(route.request().url())) {
        return route.continue();
      }
      return route.abort();
    });
    const page = await context.newPage();
    await page.emulateMedia({ media: "print" });
    const embeddedFonts = selectEmbeddedFonts(body.html);
    const safeHtml = sanitizePdfHtml(body.html);
    const safeCss = sanitizePdfCss(body.css);
    await page.setContent(
      `<html><head><meta charset="utf-8"><style>${embeddedFonts}\n${safeCss}</style></head><body>${safeHtml}</body></html>`,
      { waitUntil: "load", timeout: 25000 },
    );
    await page.evaluate(
      () =>
        Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]),
    );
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
        "This export exceeds the 2 MB request limit. Reduce embedded image sizes.",
    });
  if (err instanceof SyntaxError)
    return res.status(400).json({ error: "Invalid JSON request." });
  next(err);
});
const STATIC_HTML_ROUTES = new Set([
  "/markdown-opener",
  "/markdown-to-pdf",
  "/ai-markdown-to-pdf",
  "/about",
]);
app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  const cleanPath = req.path.replace(/\/+$/, "");
  if (STATIC_HTML_ROUTES.has(cleanPath)) {
    const dir =
      process.env.NODE_ENV === "production" || process.argv.includes("--production")
        ? "dist"
        : "public";
    return res.sendFile(resolvePath(process.cwd(), dir, cleanPath.slice(1), "index.html"));
  }
  next();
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
