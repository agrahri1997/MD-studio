import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto("http://localhost:3000");
await page.locator(".cm-content").waitFor();

// 1. Check brand icon
const brandImg = page.locator(".brand-logo-img");
await brandImg.waitFor();
assert.equal(await brandImg.getAttribute("src"), "/md-icon.png");
console.log("PASS brand logo displays /md-icon.png");

// 2. Check that local-card is removed from sidebar
const localCard = page.locator(".sidebar .local-card");
assert.equal(await localCard.count(), 0);
console.log("PASS local-card removed from sidebar");

// 3. Check Workspace breadcrumb navigation to Tools Hub
await page.getByRole("button", { name: "Workspace", exact: true }).click();
await page.locator(".hub-container").waitFor();
assert.ok(await page.getByRole("heading", { name: "Tools & Publishing Hub" }).isVisible());
assert.ok(await page.getByRole("heading", { name: "MD Studio" }).isVisible());
assert.ok(await page.getByRole("heading", { name: "AI Document Drafter" }).isVisible());
assert.ok(await page.getByRole("heading", { name: "Batch PDF Publisher" }).isVisible());
assert.ok(await page.getByRole("heading", { name: "Brand & Style Vault" }).isVisible());
console.log("PASS Workspace breadcrumb opens Tools Hub with modular tools");

// 4. Check returning to editor via "Resume Editing"
await page.getByRole("button", { name: "Resume Editing" }).click();
await page.locator(".cm-content").waitFor();
assert.equal(await page.locator(".hub-container").count(), 0);
console.log("PASS Resume Editing returns to editor");

// 5. Check brand logo click opens Tools Hub
await page.locator(".brand-link").click();
await page.locator(".hub-container").waitFor();
console.log("PASS brand logo click opens Tools Hub");

// 6. Check launching via tool card "Launch Studio"
await page.getByRole("button", { name: /Launch Studio/ }).click();
await page.locator(".cm-content").waitFor();
console.log("PASS Launch Studio card button opens editor");

// 7. Check selecting a recent document from Hub
await page.getByRole("button", { name: "Workspace", exact: true }).click();
await page.locator(".hub-container").waitFor();
const firstDoc = page.locator(".hub-doc-card").first();
await firstDoc.click();
await page.locator(".cm-content").waitFor();
console.log("PASS clicking document card in Hub opens document in editor");

// 8. Capture screenshots of Hub and Editor
await page.getByRole("button", { name: "Workspace", exact: true }).click();
await page.locator(".hub-container").waitFor();
await page.screenshot({ path: "tests/tools-hub.png" });

await page.getByRole("button", { name: "Resume Editing" }).click();
await page.locator(".cm-content").waitFor();
await page.screenshot({ path: "tests/editor-with-icon.png" });

assert.deepEqual(errors, []);
console.log("PASS all Workspace Hub and Brand Icon verification tests passed!");
await browser.close();
