# MD Studio · ForgeGrow AI

A local-first Markdown editor and document-design workspace by [ForgeGrow AI](https://forgegrowai.com) built with React, TypeScript, CodeMirror 6, Vite, Marked, DOMPurify, and a small Express/Chromium PDF service.

Version 1.2 adds conflict-safe IndexedDB persistence, version history and recovery, direct project-ZIP import, a command palette, focus mode, and cancellable exports. The 18 themes, responsive layouts, two-column PDFs, and custom-CSS workflow remain intact.

## Run

Node.js 20.19+ is required.

```sh
npm ci
npm run setup     # installs Chromium and its Linux system libraries
npm run dev       # http://localhost:3000
```

For a production build:

```sh
npm run build
npm start
```

The server binds to `0.0.0.0:3000`. The frontend uses relative API URLs and works behind a reverse proxy. No API keys or paid services are required. Browser binaries and system dependencies must be installed on each new host. A Dockerfile is included for a reproducible deployment.

## Features

- Multi-file `.md`, `.markdown`, and `.txt` import; drag and drop; original Markdown download and reimport.
- CodeMirror editor with Markdown highlighting, find/replace, undo/redo, formatting actions, keyboard shortcuts, resizable panels, outline navigation, and word/character statistics.
- Transactional IndexedDB autosave, legacy migration, cross-tab conflict copies, persistent save-failure warnings/retry, document search, rename, duplicate, recoverable deletion, light/dark mode, and responsive mobile views.
- Version history with manual checkpoints, Markdown/design comparisons, pre-restore recovery snapshots, and bounded retention (20 snapshots per document within a 16 MiB history budget).
- Ctrl/⌘K command palette, focus mode with previous-layout restoration, and export progress/cancel controls.
- Eighteen curated design presets, typography controls, color accents, table and heading styles, A4/Letter paper, portrait/landscape orientation, margins, cover, linked contents, headers, footers, and page numbers.
- One- or two-column layouts with adjustable gutters, optional dividers, full-width opening titles, and optionally full-width tables.
- A document-scoped CSS editor with syntax highlighting, live updates, pause/resume, validation, stylesheet import/download, and original-source preservation.
- GFM tables, ordered/unordered/task lists, fenced code, blockquotes, links, images, highlights (`==text==`), and footnotes.
- Download original Markdown, tagged/selectable-text PDF, a Markdown + CSS source ZIP, or a complete ZIP containing Markdown, PDF, CSS, and reusable design settings.
- Continuous live preview and a separate **PDF proof** action for exact PDF pagination using a lazy-loaded PDF.js page reader (no browser PDF plug-in required).
- Heading hierarchy, unclosed-code-fence, missing local anchor, and image-loading checks.

## Adaptive workspace

- Above 1100px: docked document sidebar, resizable left/right workspace, and inline document designer.
- From 900–1100px: drawer navigation and a left/right workspace that keeps room for editing.
- From 601–899px: vertically resizable top/bottom editing and preview. The designer gets the full width, with a View document action. Short landscape viewports use side-by-side panels instead.
- Up to 600px: labeled Editor, Design, and Preview views, a touch-friendly formatting strip, and a bottom-sheet export menu.
- Preview fit uses ResizeObserver and physical page dimensions; it updates on resizing, orientation changes, sidebar changes, and paper selection. Manual zoom disables automatic fit until Fit is clicked again.
- Inputs, touch targets, viewport safe areas, short landscape screens, and menu/dialog scrolling have dedicated responsive treatment. PDFs retain the selected paper layout regardless of the screen size.

## Markdown + CSS workflow

1. Import `report.md` and `report.css` together. Matching basenames are paired automatically. A single CSS file can style several Markdown files in the same import. Multiple unmatched stylesheets are reported, not silently attached to the wrong document.
2. Or open **Design → Custom CSS**, then import or write your stylesheet. Importing one CSS file without Markdown attaches it to the current document.
3. Use **Design → Layout** for one/two columns, margins, paper orientation, typography, and document extras. Theme cards marked Two columns apply an editorial preset; layout controls can override it.
4. Choose **Export → Markdown + CSS** for a local-only source ZIP. **Markdown + PDF** adds the generated PDF to the same complete bundle.
5. Import the exported ZIP directly to restore its source, stylesheet, theme, and layout. Extracting and importing the `.md`, `.css`, and `.studio.json` files together also works. Project ZIPs contain the selected document, not workspace history or trash. The `.css` contains the original custom stylesheet, not generated theme CSS; the JSON records the base presentation settings.

### CSS support and safeguards

Write ordinary selectors such as `h1`, `p`, `blockquote`, and `.document-body`. `:root`, `html`, and `body` refer to the document root. Colors, fonts, spacing, borders, text decoration, custom properties, list styles, table styling, and print breaks are supported. `@media print`, `@media screen`, and `@media all` rules are supported. All rules are scoped to the rendered document, never the editor/sidebar.

PostCSS validates and transforms the stylesheet. For print reliability and isolation, remote `@import`, `@font-face`, `url()`, executable values, nested selectors, hidden content, absolute/fixed positioning, overflow clipping, transforms, and explicit width/height changes are not applied. The editor lists every filtered rule/property. Use Layout for paper dimensions and columns. Raw imported CSS is retained unchanged even when a rule is not applied. Syntax errors are shown with a location and block PDF export until corrected or CSS is paused. Custom CSS is advanced styling, so final contrast, spacing, and pagination should still be inspected in PDF Preview.

## Fidelity and privacy

The stored Markdown string is independent of presentation settings. PDF export never writes back to that string. CRLF round-trip fidelity is covered by the smoke test. Explicit text edits and the table-formatting action change the source. Browser storage is not a backup: download important documents, especially before clearing browser data.

Rendered HTML is sanitized. Executable HTML, inline styling, scripts, iframes, and forms are intentionally not rendered. Their original source remains in the Markdown file. This is a Markdown document studio, not an arbitrary HTML execution environment.

Normal editing, rendering, design, and Markdown exports run in the browser. PDF generation sends rendered content to the app's own service. PDFs are produced in memory; the service does not write user documents to disk. Chromium has JavaScript disabled and outbound requests blocked. Fonts are embedded from bundled local files. Three simultaneous PDF jobs are permitted; further requests receive a retryable response. The service has request validation, a 45-second job deadline, cancellation cleanup, and a 60-requests/IP/minute application limit. The client has a 60-second PDF request timeout. For a public deployment, also configure infrastructure-level limits, proxy-aware rate limiting, TLS, authentication if required, monitoring, and container isolation. Chromium runs with `--no-sandbox` by default for this environment; `CHROMIUM_SANDBOX=1` requests its sandbox but requires suitable host configuration. Neither setting is a public-deployment security certification.

The source import limit is 8 MiB per Markdown file and 100 KiB per stylesheet. ZIP import is bounded to 12 MiB compressed, 100 entries, and 32 MiB expanded, with path validation and streamed expansion limits. Manifests are limited to 300 KiB. Design manifests are validated against supported settings before applying them.

Remote images are loaded from their hosts for live preview. For PDF export they must be readable with browser CORS permissions so they can be embedded. Data-URI images work without an image host. Remote image embedding has a 10-second timeout and a 12 MiB size guard. If an image cannot be embedded, export fails with an explanation rather than silently omitting it. Relative image files referenced by an imported `.md` file are not available unless separately hosted; replace those paths with accessible URLs or data URIs. Browser print is available as a fallback.

Link validation checks local destinations and basic syntax. External URL availability is **not** claimed to be verified: browser CORS rules prevent reliable arbitrary link checks.

## PDF behavior

PDFs use Chromium's print engine, not canvas screenshots. They retain searchable text, links, tagged content, and document outlines. CSS handles repeated table headers, print-safe margins, widow/orphan control, page-safe images, and wrapping code. A title page adapts to the selected paper size and margin. Long paragraphs and code blocks can continue onto subsequent pages instead of being clipped. Browser print follows the selected paper settings but its own header/footer preferences apply.

For a manual page break:

```html
<div class="page-break"></div>
```

Collapsed details are expanded for PDF output. Broken embedded images and detected hidden text produce an explicit export error. These checks do not prove that arbitrary custom CSS has readable contrast or perfect pagination.

Footnotes render as linked endnotes. The contents page has heading links, not calculated page-number references. The live preview is continuous rather than a simulated pagination algorithm; use PDF Preview to inspect real page breaks.

Local Noto fonts cover Devanagari, Bengali, Gujarati, Gurmukhi, Tamil, Telugu, Kannada, Malayalam, and Odia scripts. Hindi text was checked in the generated PDF's text layer. Other scripts still depend on glyph coverage and should be reviewed in PDF Preview.

## Tests

With the app running on port 3000:

```sh
npm test
```

`tests/smoke.mjs` exercises multi-file imports, source fidelity, editing, live preview, autosave/reload, Unicode, tables/lists/code/images, PDF/ZIP export, covers/TOC/Letter paper, a 70-section long document, dark mode, mobile layout, and browser errors.

`tests/interactions.mjs` exercises outline navigation, find/replace panel, task lists, new/rename/duplicate/delete, browser print from editor-only view, ZIP contents, exported Markdown reimport, and the mobile sidebar.

`tests/upgrades.mjs` checks matching Markdown/CSS imports, unmodified stylesheet downloads, new themes/search, two-column and landscape PDFs, CSS isolation, unsupported-rule notices, syntax errors, CSS autosave, and lossless source-bundle reimport.

`tests/responsive.mjs` tests editing, navigation, themes, orientation/fit, drawers, and document overflow at 320×640, 390×844, 600×960, 768×1024, 820×1180, 1024×768, 1280×800, 1440×960, 1920×1080, and 844×390. It tests the actual PDF reader and page navigation on mobile and desktop sizes.

Optional WebKit checks (browser-engine emulation, not physical-device certification):

```sh
npx playwright install --with-deps webkit
npm run test:webkit
```

The WebKit suite passed at 390×844, 820×1180, and 1440×960, including mobile PDF rendering. The test PDFs were inspected with PyMuPDF: a 9-page two-column A4 document and a 15-page landscape Letter document retained all 16 entries, code snippets, table rows, the footnote, and Hindi content. Both used the print-only CSS heading color. A manual page break and embedded image were also checked in a two-column PDF. Automated viewport and browser-engine tests cannot guarantee every physical device or older browser version.

The long-document PDF was additionally inspected using PyMuPDF: 59 pages, all 70 section headings, all 490 code lines, and all 420 table rows were present. The cover/TOC/content fixture produced three Letter pages without an extra blank page. PDFs and screenshots in `tests/` are generated fixtures, not user documents.

## Reliability and accessibility QA

The default suite also includes `release.mjs` (history, recovery, ZIP safety, stale-tab conflicts, blocked storage, quota failure/retry, dialog shortcuts and cancellation), `migration.mjs` (legacy migration and retention), `accessibility.mjs` (14 UI states), `service.mjs` (invalid requests, hidden text, broken images, concurrency and cancellation cleanup), and `pagebreak.mjs` (BOM/CRLF fidelity and a details/page-break/image fixture).

Additional checks:

```sh
node tests/audit.mjs            # accessibility and edge-case evidence
python3 -m pip install pymupdf  # optional PDF text inspection dependency
python3 tests/pdf-fidelity.py   # run after npm test creates the PDF fixtures
```

See `QA-REPORT.md` for final results and `MD-STUDIO-AUDIT.md` for the original audit with its remediation status. Automated accessibility scans found zero violations in the tested states; this is not WCAG certification or a substitute for assistive-technology testing.

## Local-data and deployment limitations

History and trash live only in this browser profile. Project ZIPs do not include them; download important current sources before clearing site data. There is no cloud sync, asset manager, permanent-delete UI, PWA installation, or guaranteed offline reload. Storage capacity is browser-dependent; a temporary session and downloads remain available when storage is blocked.

The built-in PDF proof reader renders canvases without a selectable/accessibility text layer. Use the downloaded PDF in an accessible reader; the exported PDF itself has selectable/searchable text. The app is not a complete arbitrary-HTML renderer. Custom CSS remains intentionally restricted, and complex user styling still needs visual proofing.

Core persistence, import/export, and workflow code is now separated into modules, but the main workspace component and layered CSS still warrant further refactoring. Build output retains nonfatal large-chunk and third-party directive warnings.
