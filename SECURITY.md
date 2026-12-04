# Security Policy

## Reporting a Vulnerability
If you discover a security issue in MD Studio (including XSS bypasses, CSS sanitizer escapes, SSRF vectors in PDF rendering, or header/CSP regressions), please report it responsibly by emailing:

**admin@forgegrowai.com**

Include steps to reproduce, affected version/commit, and any proof-of-concept payload. We aim to acknowledge reports promptly and release fixes cleanly. Please avoid disclosing unpatched vulnerabilities publicly until a fix has been deployed.

## Security Architecture Summary
- **Client Rendering:** All rendered Markdown is sanitized via `DOMPurify` (disabling scripts, iframes, objects, embeds, forms, and unsafe URI schemes).
- **Custom CSS Isolation:** User stylesheets are parsed with `postcss`, stripping `@import` rules, unsafe functions (`url()`, `expression()`), and UI selectors so rules stay scoped to `.doc-content`.
- **PDF Microservice Isolation:** PDF generation executes inside an isolated Playwright Chromium context with `javaScriptEnabled: false`, `serviceWorkers: "block"`, strict URL allowlisting (blocking `file:`, `localhost`, metadata/private IPs, `data:text/html`, and `data:image/svg+xml`), a `2 MB` request cap, bounded concurrency, and per-IP rate limiting.
