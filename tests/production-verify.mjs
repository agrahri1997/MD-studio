import { chromium } from "playwright";
import fs from "node:fs/promises";
import assert from "node:assert/strict";

const PROD_URL = "https://md-studio-pink.vercel.app";
console.log(`Starting Production Verification against ${PROD_URL}...`);

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });

const consoleErrors = [];
const failedRequests = [];

page.on("pageerror", (e) => consoleErrors.push(e.message));
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("requestfailed", (req) => {
  failedRequests.push(`${req.url()} (${req.failure()?.errorText})`);
});

// 1. Visit production page
const response = await page.goto(PROD_URL, { waitUntil: "networkidle" });
assert.equal(response?.status(), 200, "Production homepage returned 200");
console.log("✓ Production homepage loaded successfully (200 OK)");

// 2. Metadata & Brand Assets
const ogTitle = await page.locator('meta[property="og:title"]').getAttribute("content");
assert.ok(ogTitle && ogTitle.includes("MD Studio"), "OpenGraph title is present");

const manifest = await page.locator('link[rel="manifest"]').getAttribute("href");
assert.equal(manifest, "/manifest.webmanifest", "Web App Manifest link present");

const favicon = await page.locator('link[rel="icon"]').first().getAttribute("href");
assert.ok(favicon && favicon.includes("favicon.png"), "Favicon link present");

const brandLogo = page.locator(".brand-logo-img");
await brandLogo.waitFor();
assert.equal(await brandLogo.getAttribute("src"), "/md-icon.png", "Brand logo uses /md-icon.png");
console.log("✓ Brand logo, favicon, manifest, and OpenGraph metadata verified");

// 3. Workspace Hub Navigation
await page.getByRole("button", { name: "Workspace", exact: true }).click();
await page.locator(".hub-container").waitFor();
assert.ok(await page.getByRole("heading", { name: "Tools & Publishing Hub" }).isVisible(), "Hub heading visible");
assert.ok(await page.getByRole("heading", { name: "MD Studio" }).isVisible(), "MD Studio active tool card visible");
assert.ok(await page.getByRole("heading", { name: "AI Document Drafter" }).isVisible(), "Upcoming tool 1 visible");
assert.ok(await page.getByRole("heading", { name: "Batch PDF Publisher" }).isVisible(), "Upcoming tool 2 visible");
assert.ok(await page.getByRole("heading", { name: "Brand & Style Vault" }).isVisible(), "Upcoming tool 3 visible");
console.log("✓ Workspace Tools Hub verified with active & modular tools");

// 4. Return to Editor & Write Content with Hindi/Devanagari, Table, Code, Pagebreak
await page.getByRole("button", { name: "Resume Editing" }).click();
await page.locator(".cm-content").waitFor();

const productionSource = `# MD Studio v1.0 Production Release

नमस्ते दुनिया! यह फोर्जफ्लो एआई (ForgeFlow AI) द्वारा संचालित एमडी स्टूडियो का आधिकारिक दस्तावेज़ है।

A distraction-free publishing studio for turning raw Markdown into publication-grade documents.

## Key Features

- Two-column editorial layouts with custom CSS sandboxing
- High-fidelity PDF typesetting with tagged text & Unicode support
- Conflict-safe IndexedDB autosave & version snapshots

## Specifications

| Feature | Production Capability | Status |
| :--- | :--- | :--- |
| Framework | Vite + CodeMirror 6 + React 19 | Live |
| PDF Backend | Node 22 + Chromium (Render) | Live |
| Storage | IndexedDB Local-first | Confirmed |
| Typography | Noto Sans, Manrope, IBM Plex | Loaded |

\`\`\`javascript
// Live production test script
function verifySystem() {
  return { status: "ready", timestamp: Date.now() };
}
console.log(verifySystem());
\`\`\`

<!-- pagebreak -->

# Page 2: Production Certification

This page confirms page break handling across printed sheets.

> "A little less friction. A little more flow." — ForgeFlow AI
`;

// Clear and insert production content
await page.locator(".cm-content").click();
await page.keyboard.press("Control+A");
await page.keyboard.insertText(productionSource);
await page.waitForTimeout(1000);

// Verify live preview rendered
assert.ok((await page.locator(".paper .doc-content").innerText()).includes("नमस्ते दुनिया"), "Hindi text rendered in preview");
console.log("✓ Editor input, Hindi/Devanagari rendering, and live preview verified");

// 5. Test Export PDF through Render backend via Vercel rewrite
console.log("Testing Production PDF export via Render backend...");
await page.getByRole("button", { name: "Export document", exact: true }).click();
const downloadPromise = page.waitForEvent("download", { timeout: 90000 });
await page.getByRole("button", { name: /PDF document/ }).click();

const download = await downloadPromise;
const pdfFilename = download.suggestedFilename();
const pdfPath = `tests/production-verified.pdf`;
await download.saveAs(pdfPath);

const pdfBuffer = await fs.readFile(pdfPath);
assert.ok(pdfBuffer.length > 5000, `PDF size is valid: ${pdfBuffer.length} bytes`);
assert.equal(pdfBuffer.subarray(0, 4).toString(), "%PDF", "PDF header magic bytes '%PDF' verified");
console.log(`✓ Real production PDF successfully generated and downloaded (${pdfBuffer.length} bytes): ${pdfFilename}`);

// 6. Test Malformed Request Rejection on /api/pdf
const malformedRes = await fetch(`${PROD_URL}/api/pdf`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ invalid: true }),
});
assert.equal(malformedRes.status, 400, "Malformed request correctly rejected with 400 Bad Request");
console.log("✓ Malformed PDF request correctly rejected (400 Bad Request)");

// 7. Dark/Light Theme Switching
await page.getByRole("button", { name: "Switch to dark mode" }).click();
assert.equal(await page.locator("html").getAttribute("data-theme"), "dark", "Dark theme applied");
await page.getByRole("button", { name: "Switch to light mode" }).click();
assert.equal(await page.locator("html").getAttribute("data-theme"), "light", "Light theme restored");
console.log("✓ Theme toggling verified on production");

// 8. Mobile Layout Verification (390×844)
const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
await mobilePage.goto(PROD_URL, { waitUntil: "networkidle" });
await mobilePage.locator(".cm-content").waitFor();
assert.equal(await mobilePage.locator(".sidebar").isVisible(), false, "Sidebar hidden by default on mobile");
assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth), 390, "No horizontal overflow on mobile");
await mobilePage.screenshot({ path: "tests/production-mobile.png" });
console.log("✓ Mobile responsive viewport verified (390×844) with zero horizontal overflow");

// 9. Take Desktop Production Screenshots
await page.screenshot({ path: "tests/production-desktop.png" });
await page.getByRole("button", { name: "Workspace", exact: true }).click();
await page.locator(".hub-container").waitFor();
await page.screenshot({ path: "tests/production-hub.png" });

// Assert no critical console errors (filter non-breaking browser warnings)
const criticalErrors = consoleErrors.filter((e) => !e.includes("favicon") && !e.includes("manifest"));
assert.deepEqual(criticalErrors, [], `No critical console errors: ${criticalErrors.join(", ")}`);
console.log("✓ Zero console errors on production");

await browser.close();
console.log("🎉 ALL PRODUCTION VERIFICATION TESTS PASSED SUCCESSFULLY!");
