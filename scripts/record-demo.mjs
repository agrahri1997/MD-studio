import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const TARGET_ORIGIN = process.env.DEMO_URL || "https://md.forgegrowai.com";
const RAW_DIR = path.resolve("demos/raw");
const OUT_DIR = path.resolve("demos");
const FONT_BOLD = "public/fonts/font-10.ttf";
const FONT_REGULAR = "public/fonts/font-2.ttf";

const EXECUTIVE_MARKDOWN = `# Q3 Product Architecture & AI Rollout

## Executive Summary

MD Studio unifies Markdown authoring, curated editorial themes, and Chromium print typesetting into a local-first browser workspace—eliminating cloud lock-in and formatting rework.

> "Treat technical writing as a first-class engineering artifact: source-faithful in git, publication-grade in every PDF."

## Release Milestones & Owners

| Workstream | Delivery Target | Owner | Verification Gate |
| --- | --- | --- | --- |
| Local-First IndexedDB Sync | Week 2 | Platform Core | Zero data loss across tabs |
| Editorial Theme Engine | Week 4 | Design Systems | 18 themes · WCAG AA contrast |
| Hardened PDF Microservice | Week 6 | Infrastructure | No JS execution · SSRF blocked |
| Public Apache-2.0 Release | Week 8 | Developer Relations | Full E2E + Axe verification |

## Engineering Rollout Checklist

- [x] Transactional IndexedDB autosave with 20 snapshot checkpoints
- [x] Bidirectional Editor ↔ Preview scroll synchronization & H1 auto-sync
- [x] Focus Mode segmented layout (\`Write | Split | Preview\`)
- [ ] Publish launch walkthrough & interactive opener landing pages

## System Notes

1. **Zero Server Persistence**: All Markdown parsing and custom CSS compilation run locally in browser memory.
2. **Selectable Print PDFs**: Output retains copyable text, clickable TOC anchors, and repeating \`<thead>\` headers.
`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function runCmd(cmd, args, label) {
  const res = spawnSync(cmd, args, {
    stdio: "pipe",
    encoding: "utf8",
  });
  if (res.status !== 0) {
    throw new Error(
      `${label} failed (exit ${res.status}):\n${res.stderr || res.stdout}`,
    );
  }
  return res.stdout;
}

function hasFfmpeg() {
  const res = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" });
  return res.status === 0;
}

async function movePointer(page, locator, state) {
  await locator.waitFor({ state: "visible", timeout: 15000 });
  const box = await locator.boundingBox();
  if (!box) return;
  const tx = box.x + box.width / 2;
  const ty = box.y + box.height / 2;
  await page.mouse.move(tx, ty, { steps: 16 });
  state.x = tx;
  state.y = ty;
  await sleep(160);
  await locator.click();
}

async function smoothScrollContainer(page, selector, toBottom = true) {
  await page.evaluate(
    async ({ sel, down }) => {
      const el = document.querySelector(sel);
      if (!el) return;
      const max = Math.max(0, el.scrollHeight - el.clientHeight);
      const start = el.scrollTop;
      const target = down ? max : 0;
      const steps = 28;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        el.scrollTop = start + (target - start) * ease;
        await new Promise((r) => requestAnimationFrame(r));
      }
    },
    { sel: selector, down: toBottom },
  );
}

async function main() {
  await fs.mkdir(RAW_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Clear previous raw recordings so we pick up the clean single file
  for (const f of await fs.readdir(RAW_DIR)) {
    if (f.endsWith(".webm")) {
      await fs.unlink(path.join(RAW_DIR, f));
    }
  }

  console.log("Pre-warming Render PDF engine...");
  await fetch("https://md-studio-pdf-service.onrender.com/api/health").catch(
    () => {},
  );

  console.log(`Recording live demo of ${TARGET_ORIGIN}...`);
  const browser = await chromium.launch({
    args: ["--no-sandbox"],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    recordVideo: {
      dir: RAW_DIR,
      size: { width: 1920, height: 1080 },
    },
  });

  // Render a subtle cursor ring so mouse trajectories read cleanly in headless capture
  await context.addInitScript(() => {
    window.addEventListener("DOMContentLoaded", () => {
      const dot = document.createElement("div");
      dot.id = "__demo-cursor";
      Object.assign(dot.style, {
        position: "fixed",
        left: "-40px",
        top: "-40px",
        width: "16px",
        height: "16px",
        borderRadius: "999px",
        border: "2px solid #F04E23",
        background: "rgba(240, 78, 35, 0.22)",
        boxShadow: "0 2px 8px rgba(20, 40, 29, 0.25)",
        pointerEvents: "none",
        transform: "translate(-50%, -50%)",
        transition: "transform 110ms ease",
        zIndex: "2147483647",
      });
      document.body.appendChild(dot);
      window.addEventListener(
        "mousemove",
        (e) => {
          dot.style.left = `${e.clientX}px`;
          dot.style.top = `${e.clientY}px`;
        },
        { passive: true },
      );
      window.addEventListener(
        "mousedown",
        () => {
          dot.style.transform = "translate(-50%, -50%) scale(0.75)";
        },
        { passive: true },
      );
      window.addEventListener(
        "mouseup",
        () => {
          dot.style.transform = "translate(-50%, -50%) scale(1)";
        },
        { passive: true },
      );
    });
  });

  const page = await context.newPage();
  const pointer = { x: 720, y: 450 };
  const recordStartMs = Date.now();
  let trimStartSec = 0;

  try {
    // Scene 1 (0:00-0:04 — Markdown Opener)
    await page.goto(`${TARGET_ORIGIN}/markdown-opener`, {
      waitUntil: "networkidle",
    });
    await page.locator("#md-paste-input").waitFor({ state: "visible" });
    trimStartSec = Math.max(0, (Date.now() - recordStartMs) / 1000 - 0.15);

    await sleep(550);
    await movePointer(page, page.locator("#md-paste-input"), pointer);
    await page.locator("#md-paste-input").fill(EXECUTIVE_MARKDOWN);
    await sleep(650);
    await movePointer(page, page.locator("#md-open-btn"), pointer);

    // Scene 2 (0:04-0:09 — Auto-Title Sync & Scroll Sync)
    await page
      .locator(".studio-doc-title")
      .filter({ hasText: "Q3 Product Architecture" })
      .waitFor({ timeout: 20000 });
    await page.locator(".paper .doc-content table").waitFor();
    await sleep(1000);

    await smoothScrollContainer(page, ".cm-scroller", true);
    await sleep(650);
    await smoothScrollContainer(page, ".cm-scroller", false);
    await sleep(500);

    // Scene 3 (0:09-0:14 — 18 Themes & Custom ForgeSelect Dropdown)
    await movePointer(
      page,
      page.getByRole("button", { name: /^Design/ }),
      pointer,
    );
    await sleep(550);
    await movePointer(
      page,
      page.getByRole("button", { name: "Academic", exact: true }),
      pointer,
    );
    await sleep(650);
    await movePointer(
      page,
      page.getByRole("button", { name: "Portfolio", exact: true }),
      pointer,
    );
    await sleep(650);

    await movePointer(
      page,
      page.getByRole("tab", { name: "Layout", exact: true }),
      pointer,
    );
    await sleep(450);
    await movePointer(
      page,
      page.getByRole("combobox", { name: "Font family", exact: true }),
      pointer,
    );
    await sleep(700);
    await page.keyboard.press("ArrowDown");
    await sleep(450);
    await page.keyboard.press("Escape");
    await sleep(350);
    await movePointer(
      page,
      page.getByRole("button", { name: "Editor", exact: true }),
      pointer,
    );
    await sleep(450);

    // Scene 4 (0:14-0:17 — Dark Mode & Focus Mode Preview)
    await movePointer(
      page,
      page.getByRole("button", { name: "Switch to dark mode", exact: true }),
      pointer,
    );
    await sleep(600);
    await movePointer(
      page,
      page.getByRole("button", { name: "Enter focus mode", exact: true }),
      pointer,
    );
    await sleep(550);
    await movePointer(
      page,
      page.getByRole("button", { name: "Split", exact: true }),
      pointer,
    );
    await sleep(650);
    await movePointer(
      page,
      page.getByRole("button", { name: "Preview", exact: true }),
      pointer,
    );
    await sleep(750);
    await movePointer(
      page,
      page.getByRole("button", { name: /Exit focus/ }),
      pointer,
    );
    await sleep(450);
    await movePointer(
      page,
      page.getByRole("button", { name: "Switch to light mode", exact: true }),
      pointer,
    );
    await sleep(450);

    // Scene 5 (0:17-0:21 — Export Dropdown & PDF Proof)
    await movePointer(
      page,
      page.getByRole("button", { name: "Export document", exact: true }),
      pointer,
    );
    await sleep(850);
    await page.keyboard.press("Escape");
    await sleep(250);
    await movePointer(
      page,
      page.getByRole("button", { name: "PDF proof", exact: true }),
      pointer,
    );
    await page
      .locator(".pdf-canvas-stage canvas")
      .waitFor({ timeout: 60000 });
    await page.waitForFunction(
      () => !document.querySelector(".pdf-render-status"),
      { timeout: 30000 },
    );
    await sleep(2200);
  } finally {
    await context.close();
    await browser.close();
  }

  const rawFiles = (await fs.readdir(RAW_DIR)).filter((f) =>
    f.endsWith(".webm"),
  );
  if (!rawFiles.length) {
    throw new Error("Playwright did not produce a raw .webm video file.");
  }
  const rawWebm = path.join(RAW_DIR, rawFiles[0]);
  console.log(`Raw recording captured: ${rawWebm}`);

  if (!hasFfmpeg()) {
    console.warn(
      "FFmpeg is not available on PATH. Install it with:\n  winget install Gyan.FFmpeg\nRaw capture kept at: " +
        rawWebm,
    );
    return;
  }

  const introMp4 = path.join(RAW_DIR, "intro.mp4");
  const mainMp4 = path.join(RAW_DIR, "main.mp4");
  const outroMp4 = path.join(RAW_DIR, "outro.mp4");
  const out16x9 = path.join(OUT_DIR, "md-studio-demo-16x9.mp4");
  const out9x16 = path.join(OUT_DIR, "md-studio-demo-9x16.mp4");
  const outGif = path.join(OUT_DIR, "md-studio-hero.gif");
  const palettePng = path.join(RAW_DIR, "palette.png");

  console.log("Rendering 1.5s Intro Card...");
  runCmd(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=#FAF7F1:s=1920x1080:r=30:d=1.5",
      "-vf",
      [
        `drawtext=fontfile='${FONT_BOLD}':text='MD Studio':fontcolor=#14281D:fontsize=96:x=(w-text_w)/2:y=(h-text_h)/2-44`,
        `drawtext=fontfile='${FONT_REGULAR}':text='Markdown to Boardroom PDF — Free & Open Source':fontcolor=#F04E23:fontsize=36:x=(w-text_w)/2:y=(h-text_h)/2+58`,
        "fade=t=in:st=0:d=0.25",
      ].join(","),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      introMp4,
    ],
    "Intro card",
  );

  console.log("Rendering 2.5s Outro Card...");
  runCmd(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=#171310:s=1920x1080:r=30:d=2.5",
      "-vf",
      [
        `drawtext=fontfile='${FONT_BOLD}':text='md.forgegrowai.com':fontcolor=#F3EDE4:fontsize=78:x=(w-text_w)/2:y=(h-text_h)/2-38`,
        `drawtext=fontfile='${FONT_REGULAR}':text='Apache-2.0 Open Source · Zero Signup · ForgeGrow AI':fontcolor=#FF6B3D:fontsize=32:x=(w-text_w)/2:y=(h-text_h)/2+56`,
      ].join(","),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      outroMp4,
    ],
    "Outro card",
  );

  console.log(
    `Trimming initial load (${trimStartSec.toFixed(2)}s), cropping exact 1440x900 viewport cleanly, and pacing at 1.1x...`,
  );
  // Playwright renders 1440x900 at top-left (0,0) inside 1920x1080; crop exact viewport, scale cleanly, and frame on Warm Oat Cream
  runCmd(
    "ffmpeg",
    [
      "-y",
      "-ss",
      trimStartSec.toFixed(2),
      "-i",
      rawWebm,
      "-vf",
      "crop=1440:900:0:0,scale=1728:1080:flags=lanczos,pad=1920:1080:96:0:#FAF7F1,setpts=PTS/1.1,fps=30",
      "-c:v",
      "libx264",
      "-crf",
      "18",
      "-pix_fmt",
      "yuv420p",
      mainMp4,
    ],
    "Main demo clip normalization",
  );

  const probeDuration = (file) =>
    parseFloat(
      runCmd(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "format=duration",
          "-of",
          "default=noprint_wrappers=1:nokey=1",
          file,
        ],
        `Probe ${file}`,
      ).trim(),
    );

  const dIntro = probeDuration(introMp4);
  const dMain = probeDuration(mainMp4);
  const fade = 0.3;
  const offset1 = Math.max(0.1, dIntro - fade);
  const offset2 = Math.max(0.2, offset1 + dMain - fade);

  console.log("Concatenating Intro + Demo + Outro into 16:9 master MP4...");
  runCmd(
    "ffmpeg",
    [
      "-y",
      "-i",
      introMp4,
      "-i",
      mainMp4,
      "-i",
      outroMp4,
      "-filter_complex",
      `[0:v][1:v]xfade=transition=fade:duration=${fade}:offset=${offset1.toFixed(3)}[v01];[v01][2:v]xfade=transition=fade:duration=${fade}:offset=${offset2.toFixed(3)}[vout]`,
      "-map",
      "[vout]",
      "-r",
      "30",
      "-c:v",
      "libx264",
      "-crf",
      "19",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      out16x9,
    ],
    "16:9 export",
  );

  console.log("Exporting 9:16 vertical video for Shorts/Reels...");
  runCmd(
    "ffmpeg",
    [
      "-y",
      "-i",
      out16x9,
      "-filter_complex",
      [
        "[0:v]crop=1728:1080:96:0,scale=1040:650:flags=lanczos[fg]",
        "color=c=#FAF7F1:s=1080x1920:r=30[bg]",
        `[bg][fg]overlay=(W-w)/2:(H-h)/2:shortest=1,drawtext=fontfile='${FONT_BOLD}':text='Stop paying for Markdown -> PDF':fontcolor=#14281D:fontsize=54:x=(w-text_w)/2:y=320,drawtext=fontfile='${FONT_REGULAR}':text='md.forgegrowai.com · Free & Open Source':fontcolor=#CE3B13:fontsize=34:x=(w-text_w)/2:y=1540`,
      ].join(";"),
      "-r",
      "30",
      "-c:v",
      "libx264",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      out9x16,
    ],
    "9:16 export",
  );

  console.log("Exporting 12s README hero GIF (palettegen/paletteuse)...");
  runCmd(
    "ffmpeg",
    [
      "-y",
      "-ss",
      "1.4",
      "-t",
      "12",
      "-i",
      out16x9,
      "-vf",
      "crop=1728:1080:96:0,fps=15,scale=960:-1:flags=lanczos,palettegen",
      palettePng,
    ],
    "GIF palettegen",
  );
  runCmd(
    "ffmpeg",
    [
      "-y",
      "-ss",
      "1.4",
      "-t",
      "12",
      "-i",
      out16x9,
      "-i",
      palettePng,
      "-lavfi",
      "crop=1728:1080:96:0,fps=15,scale=960:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3",
      outGif,
    ],
    "GIF paletteuse",
  );

  console.log("\n=== Generated Demo Assets ===");
  for (const asset of [out16x9, out9x16, outGif]) {
    const stat = await fs.stat(asset);
    const dur = probeDuration(asset);
    const mb = (stat.size / (1024 * 1024)).toFixed(2);
    console.log(
      `${asset} — duration: ${dur.toFixed(2)}s, size: ${mb} MB (${stat.size} bytes)`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
