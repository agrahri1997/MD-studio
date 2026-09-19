# MD Studio — Code & UX Audit

## v1.2 remediation status — 19 September 2026

The implementation and final QA are complete for the approved scope. See `QA-REPORT.md` for evidence and remaining limitations. The original review below is retained as a historical baseline, not a current list of unfixed defects.

- **Fixed and regression-tested:** stale-tab overwrite, blocked storage initialization, persistent quota/retry handling, shortcut leakage through dialogs, automated contrast/ARIA findings, and unsafe generated TOC attributes.
- **Implemented:** IndexedDB migration and transactional revisions; conflict copies; bounded history/checkpoints/diff/restore; deleted-document recovery; direct ZIP reimport with limits; command palette; focus mode; clearer PDF proof naming; export progress and cancellation.
- **PDF service improved:** shared browser launch, reconnect handling, request validation, rate/concurrency limits, deadlines, cancellation cleanup, hidden-text guards, broken-image rejection and expanded details.
- **Partially addressed:** modularity (workspace, workflow, import and export modules extracted); further main-component/CSS cleanup remains useful. Print checks catch important failures but cannot prove arbitrary CSS contrast/overflow correctness.
- **Still open:** production deployment isolation and sandbox validation, manual assistive-technology/device testing, PDF-reader text layer, and the optional future enhancements listed in the original roadmap.

---

## Original audit baseline

**Reviewed:** 19 September 2026  
**Verdict:** A strong, functional document workspace—not yet a fully hardened public-release product. Prioritize data safety, accessibility, and validation before expanding the feature count.

## What was checked

- React/TypeScript workspace, document state, autosave, import/export, Markdown rendering, custom CSS compilation, theme configuration, responsive styles, PDF reader, and Express/Chromium service.
- Production build, TypeScript checks, production dependency audit, and all existing Chromium and WebKit test suites.
- Desktop and mobile screenshots, light/dark editor views, theme/layout/CSS panels, and the rename dialog.
- Additional axe-core accessibility scans and targeted tests for blocked storage, multiple tabs, keyboard shortcuts inside a dialog, custom CSS readability, and generated table-of-contents links.

This is a code review and automated browser audit, not a comprehensive penetration test, WCAG certification, or physical-device compatibility guarantee.

## Verified strengths

- TypeScript and the production build pass. There are non-blocking bundle-size and third-party module-directive warnings.
- The existing import, editing, autosave/reload, document-management, Markdown/PDF/ZIP export, two-column layout, source-fidelity, and custom-CSS tests pass.
- Responsive tests pass at ten viewport sizes from 320px to 1920px, including a short landscape viewport. WebKit checks pass at phone, tablet, and desktop sizes.
- The native-plug-in-free PDF reader works in the tested Chromium and WebKit environments.
- `npm audit --omit=dev` reports no known production dependency vulnerabilities at audit time. This does not establish that application code has no security flaws.
- The quiet green palette, split workspace, theme collection, and source-versus-presentation separation are worth keeping. A visual redesign from scratch is unnecessary.

## Security correction made during this audit

### Fixed: unsafe interpolation of imported heading IDs in generated contents links

**Location:** `src/document.ts`, `exportHTML()`, around line 158.

The Markdown renderer sanitized imported HTML, but the contents generator subsequently interpolated a heading ID directly into an HTML attribute. A crafted imported ID could break out of that attribute and introduce an event handler when a contents link was clicked.

**Action taken:** heading IDs are now URI-encoded when generating contents destinations. The original heading ID and Markdown source remain unchanged. A regression check verifies that no event-handler attribute is created and that a harmless test marker cannot execute.

**Verification:** production build, `tests/audit-toc.mjs`, and the upgrade/export suite passed after the correction. The rebuilt app is being served in the live preview. No visual redesign or new feature was implemented during this audit.

## Original findings (historical; see remediation status above)

| Priority | Finding | Evidence / impact | Recommended action |
|---|---|---|---|
| High | Multiple tabs can overwrite newer edits | A two-tab test lost one tab’s unique edit after editing and reloading. Each tab writes the entire document collection; the `beforeunload` handler can persist stale state. | Introduce per-document revisions and conflict detection. Use IndexedDB transactions plus BroadcastChannel or storage notifications. Preserve a conflict copy instead of silently choosing one version. |
| High | Unavailable browser storage can prevent the app from loading | Simulated `SecurityError` from storage access produced an uncaught error and no editor. Document initialization catches errors, but active-document/dark-mode reads and some writes do not. | Wrap all storage operations; provide an explicit temporary-session mode with a persistent warning and working downloads. |
| High | Keyboard formatting can modify source while another control is focused | Ctrl+B in the rename field changed the Markdown behind the dialog. | Scope formatting shortcuts to the active Markdown editor. Suppress document actions inside dialogs and other inputs unless explicitly intended. |
| High | Text contrast and keyboard accessibility are incomplete | axe-core flagged 46 contrast nodes in the light desktop editor and 18 on the mobile editor. These are repeated element findings, not 46 independent root causes. Dark mode also has inherited text-color problems. | Consolidate color tokens; set root text color through the theme variable; raise secondary-text contrast and practical UI font sizes. Fix missing accessible names and focus/ARIA semantics. |
| Medium | “Print-ready” can be misleading for custom CSS | A stylesheet using zero-size transparent paragraph text applied without a warning while the footer still read “Print-ready.” | Separate syntax/security checks from readability checks. Detect invisible text, unusually small type, clipping, and overflow where feasible. Otherwise say “Basic checks passed” and require PDF inspection. |
| Medium | Storage strategy does not match the largest supported imports well | Markdown import allows 8 MB per file, while documents are synchronously serialized together into quota-limited localStorage. Quota failures produce a toast, but no durable recovery workflow. | Store documents/assets individually in IndexedDB; show persistent save-failure status and offer a backup. Add bounded snapshots and migration tests. |
| Medium | PDF service needs deployment hardening | Code review found concurrent cold-start browser initialization risk, no explicit crashed-browser replacement, limited request-field validation, and no application-level rate limit or cancelable export flow. | Share a single browser-launch promise, handle disconnects, validate requests, enforce job deadlines/resource limits, and add cancellation and public-deployment rate limiting. Review the `--no-sandbox` deployment isolation. |
| Medium | Component and style complexity will slow future changes | `main.tsx` is approximately 1,859 lines. Styling is spread across several large sheets with overriding rules. | Extract document/storage hooks, export services, workspace panels, and modal components. Consolidate design tokens and responsive rules before further feature growth. |

### Specific accessibility findings

- The keyboard-focusable resize separator lacks `aria-valuenow` (and would benefit from min/max values).
- The live-preview scroll region needs reliable keyboard access. axe also flags the editor scroller; verify its actual keyboard behavior before changing CodeMirror internals.
- The mobile footer shortcut button loses its accessible name when its text is hidden.
- Several labels are only 8–10px and use low-contrast colors. A minimalist interface should not depend on faint text.
- Modal background inertness and focus containment should receive a dedicated keyboard and screen-reader pass.

Accessibility evidence is saved in `tests/audit-results.json`. The scans do not imply that every reported node requires the same fix, nor do they replace manual assistive-technology testing.

## UI modernization worth doing

### 1. Improve readability without losing the visual identity

Keep the restrained green palette, paper preview, and ample white space. Increase normal control/label text toward 12–14px, use stronger secondary text, and make active/disabled/focus states more consistent. Offer comfortable and compact UI density rather than hard-coding unusually small text.

### 2. Clarify the two preview modes

The phone’s **Preview** tab means continuous document preview, while the desktop **Preview** action means exact PDF preview. Label these **Document view** and **PDF proof** (or similarly distinct names). Use consistent wording in the export menu and validation panel.

### 3. Make export feel like a complete workflow

Use a small export panel with format, paper/layout summary, preflight results, progress, cancellation, and a clear download/retry outcome. The current menu is functional but offers limited feedback during long exports.

### 4. Add a command palette and focus mode

A searchable Ctrl/⌘+K palette can expose document switching, export, layout, and formatting without adding permanent toolbar buttons. A focus mode should enlarge the editor, preserve navigation shortcuts, and make exiting obvious.

### 5. Keep advanced controls progressively disclosed

The existing Themes / Layout / Custom CSS organization is good. Avoid adding more permanent top-level tabs. Put technical options behind clear sections and keep the common write/design/export path short.

## Best next features, in priority order

1. **Version history and recovery** — automatic bounded snapshots, explicit restore points, a source diff, and undo-delete. Implement alongside conflict-safe storage.
2. **Direct project ZIP import** — reopen the existing source bundle without manually extracting and selecting three files. Include archive-size/path validation.
3. **Local image/asset manager** — upload or paste images, preserve original Markdown references through an asset map, and package assets for offline reimport. This addresses a real limitation of relative image paths and remote-image CORS.
4. **Reusable user presets** — save a combination of theme, columns, typography, headers/footers, and CSS as a personal preset.
5. **Content templates** — report, thesis outline, study guide, meeting notes, proposal, and newsletter starting structures. These offer more value than additional color-only themes.
6. **Export preflight** — page count, images that cannot be embedded, tiny/invisible text, very wide tables, and estimated versus verified checks. Avoid calling partial checks a print-quality guarantee.
7. **Installable offline workspace** — a PWA for editing and local exports. Make the distinction explicit: server-generated PDFs still require the service, while browser print is a separate fallback.

Lower priority until these are addressed: collaboration, cloud accounts, AI rewriting, and more document themes. They add cost or complexity without resolving current reliability gaps.

## Recommended next release

**Phase 1 — Reliability and accessibility**

- Conflict-safe persistence and a storage-unavailable fallback.
- Editor-scoped shortcuts and persistent save errors.
- Contrast, text sizing, keyboard focus, and accessible-control corrections.
- More accurate preflight wording and PDF-service lifecycle safeguards.

**Phase 2 — Modern workflow**

- Command palette, focus mode, clearer preview naming, and an export panel.

**Phase 3 — High-value capabilities**

- Version history, direct ZIP reimport, image management, and saved presets.

**Bottom line:** the next improvement should make MD Studio safer and easier to read—not merely add more decoration or features. Until the high-priority findings are addressed, keep backups and avoid editing the same workspace in multiple tabs.
