# MD Studio · ForgeGrow AI

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-14281D.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-md.forgegrowai.com-F04E23.svg)](https://md.forgegrowai.com)

![MD Studio Demo](demos/md-studio-hero.gif)

A local-first Markdown opener, split-pane editor, and document-design studio built with React, TypeScript, CodeMirror 6, Vite, Marked, DOMPurify, and a hardened Express/Chromium print microservice. Open `.md` files directly in your browser or convert Markdown to publication-grade A4/Letter PDFs with zero signup or watermarks.

**Built by [ForgeGrow AI](https://forgegrowai.com)** — open-source under the Apache License 2.0.

---

## Highlights

- **Free Online Markdown Opener (`/markdown-opener`)**: Drag, drop, or paste `.md`, `.markdown`, or `.txt` files for instant browser viewing with zero cloud uploads.
- **18 Editorial Print Themes & Custom Layouts**: Single-column and two-column magazine layouts, A4/Letter paper, portrait/landscape orientation, cover pages, linked Tables of Contents, and sandboxed custom CSS.
- **H1 Auto-Sync & Focus Mode Preview**: Automatically syncs document titles from your `# H1` on `.md` import, full-document paste, or heading edits (with `Undo`), and lets you cycle **Write | Split | Preview** (`⌘⇧P` / `Ctrl+Shift+P`) inside Focus Mode.
- **Editor ↔ Preview Scroll Sync & Collapsible Outline**: Scroll-synchronized panes plus active-heading tracking across collapsible `H1–H4` sections.
- **Local-First Persistence**: Transactional IndexedDB storage, cross-tab conflict copies, recently-deleted recovery, and bounded version checkpoints (20 snapshots per document).
- **Flexible Exports**: Download print-ready selectable PDFs, standalone HTML, unaltered Markdown, Copy Markdown / Copy HTML, or complete lossless project ZIP bundles, plus an interactive in-app **PDF proof** viewer.

---

## Quick Start

Node.js 20.19+ is required.

```sh
git clone https://github.com/agrahri1997/MD-studio.git
cd MD-studio
npm ci
npm run setup     # installs Playwright Chromium and OS dependencies
npm run dev       # starts Express + Vite at http://localhost:3000
```

For a production build & server:

```sh
npm run build
npm start
```

---

## Self-Hosting the PDF Engine

`server.mjs` binds to `0.0.0.0:3000` (configurable via `PORT`). No API keys or third-party databases are required; a `Dockerfile` and `render.yaml` are included.

- PDF jobs execute transiently in memory using headless Chromium with `javaScriptEnabled: false`, `serviceWorkers: "block"`, and strict subresource routing that aborts `file:`, `localhost`, metadata/private IP ranges, `data:text/html`, `data:image/svg+xml`, and external HTTP(S) subresources (permitting only `about:blank` and safe inlined image/font `data:` URIs).
- Requests enforce strict JSON schema validation, `2 MB` payload limits, a maximum of `2` concurrent Chromium PDF jobs (`429` retryable), a 45-second per-job deadline, disconnect cancellation cleanup, and an in-memory per-IP rate limit of `15` requests per 10 minutes (`ENFORCE_RATE_LIMIT=1` / `NODE_ENV=production`).
- Chromium runs with `--no-sandbox` by default for container compatibility (`CHROMIUM_SANDBOX=1` opts into the Chromium OS sandbox).

---

## Verification & Testing

With the server running on port 3000 (or using an ephemeral test runner):

```sh
npm run build
npm test
```

The test suite exercises multi-file import/export, CRLF/BOM source fidelity, H1 auto-sync, `ForgeSelect` keyboard navigation, outline/scroll sync, 10 responsive viewports (`320×640` through `1920×1080` + `844×390`), TOC injection hardening, transactional IndexedDB recovery, 15 `@axe-core/playwright` WCAG A/AA states, PDF service limits/SSRF hardening, and `/markdown-opener` handoff.

---

## Security & License

- **License:** [Apache License 2.0](LICENSE) — see [NOTICE](NOTICE). All runtime dependencies are permissively licensed (`MIT`, `Apache-2.0`, `BSD`, `ISC`).
- **Security Disclosures:** Please report vulnerabilities responsibly per [SECURITY.md](SECURITY.md) (`admin@forgegrowai.com`).
- **Contributing:** See [CONTRIBUTING.md](CONTRIBUTING.md).
