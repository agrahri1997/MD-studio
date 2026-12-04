# Contributing to MD Studio

Thank you for helping make MD Studio better! This project is open-source under the Apache License 2.0.

## Prerequisites
- Node.js 20.19+
- Chromium dependencies (for Playwright PDF export and end-to-end tests)

## Local Development Setup

```sh
git clone https://github.com/agrahri1997/MD-studio.git
cd MD-studio
npm ci
npm run setup     # Installs Playwright Chromium & OS dependencies
npm run dev       # Starts Express + Vite at http://localhost:3000
```

## Running Verification Suites

With the server running on port 3000 (`npm run dev`):

```sh
npm run build     # TypeScript check + production Vite bundle
npm test          # Runs all 10 Playwright, PDF, security, responsive, and Axe WCAG AA suites
```

## Contributing Editorial Themes
1. Add your preset definition cleanly in `src/themes.ts` (keep contrast WCAG AA compliant and test both single-column and two-column modes).
2. Inspect rendered preview output and **PDF proof** pagination across A4 Portrait and Letter Landscape.
3. Keep all new dependencies permissively licensed (`MIT`, `Apache-2.0`, `BSD`, or `ISC` only).

## Pull Requests
- Keep changes focused, preserve CRLF/BOM source fidelity, and avoid introducing external network calls on the client.
- Ensure `npm run build` and all 10 suites in `npm test` pass before opening a PR.
