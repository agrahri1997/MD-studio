import { Marked } from "marked";
import markedFootnote from "marked-footnote";
import DOMPurify from "dompurify";
import { themeLibrary, themeStyles } from "./themes";
import { compileCSS } from "./custom-css";
export const themes = themeLibrary.map((t) => t.name);
export type Settings = {
  theme: string;
  font: string;
  size: number;
  line: number;
  margin: number;
  accent: string;
  paper: string;
  numbers: boolean;
  header: string;
  footer: string;
  toc: boolean;
  cover: boolean;
  heading: string;
  table: string;
  columns: 1 | 2;
  columnGap: number;
  columnRule: boolean;
  wideTables: boolean;
  orientation: "portrait" | "landscape";
  customCSS: string;
  cssEnabled: boolean;
};
export const defaults: Settings = {
  theme: "Professional Report",
  font: "DM Sans",
  size: 11,
  line: 1.75,
  margin: 20,
  accent: "#35735c",
  paper: "A4",
  numbers: true,
  header: "",
  footer: "",
  toc: false,
  cover: false,
  heading: "Classic",
  table: "Striped",
  columns: 1,
  columnGap: 9,
  columnRule: false,
  wideTables: false,
  orientation: "portrait",
  customCSS: "",
  cssEnabled: true,
};
const parser = new Marked({ gfm: true, breaks: false });
parser.use(markedFootnote());
parser.use({
  extensions: [
    {
      name: "highlight",
      level: "inline",
      start: (s) => s.indexOf("=="),
      tokenizer(s) {
        const m = /^==([^\n]+?)==/.exec(s);
        if (m)
          return {
            type: "highlight",
            raw: m[0],
            text: m[1],
            tokens: this.lexer.inlineTokens(m[1]),
          };
      },
      renderer(t) {
        return `<mark>${this.parser.parseInline(t.tokens!)}</mark>`;
      },
    },
  ],
});
export function render(source: string) {
  const raw = parser.parse(source.replace(/^\uFEFF/, ""), {
    async: false,
  }) as string;
  const clean = DOMPurify.sanitize(raw, {
    ADD_ATTR: ["target"],
    FORBID_TAGS: ["style", "form", "iframe", "script", "object", "embed"],
    FORBID_ATTR: ["style"],
  });
  const root = document.createElement("div");
  root.innerHTML = clean;
  const ids = new Set<string>();
  root.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((h, i) => {
    let base =
      h.id ||
      (h.textContent || "")
        .toLowerCase()
        .trim()
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .replace(/\s+/g, "-") ||
      `section-${i}`;
    let key = base,
      n = 1;
    while (ids.has(key)) key = base + "-" + n++;
    ids.add(key);
    h.id = key;
  });
  root.querySelectorAll("input").forEach((el) => {
    if (el.type === "checkbox") {
      el.disabled = true;
      el.setAttribute(
        "aria-label",
        el.checked ? "Completed task" : "Incomplete task",
      );
    } else el.remove();
  });
  const SAFE_HREF = /^(?:https?:|mailto:|tel:|#|\/)/i;
  const SAFE_IMG_SRC =
    /^(?:https?:|data:image\/(?:png|jpe?g|gif|webp|avif|bmp);base64,|\/)/i;
  root.querySelectorAll("a").forEach((a) => {
    const href = (a.getAttribute("href") || "").trim();
    if (href && !SAFE_HREF.test(href)) {
      a.removeAttribute("href");
    }
    if (!href.startsWith("#")) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
  });
  root.querySelectorAll("img").forEach((img) => {
    const src = (img.getAttribute("src") || "").trim();
    if (!src || !SAFE_IMG_SRC.test(src)) {
      img.remove();
    }
  });
  return root.innerHTML;
}
export function paperDimensions(s: Settings) {
  const portrait = s.paper === "Letter" ? [215.9, 279.4] : [210, 297];
  return s.orientation === "landscape"
    ? { width: portrait[1], height: portrait[0] }
    : { width: portrait[0], height: portrait[1] };
}
export function docCSS(s: Settings) {
  return `
.doc-content{font-family:'${s.font}','Noto Sans Devanagari','Noto Sans Bengali','Noto Sans Gujarati','Noto Sans Gurmukhi','Noto Sans Tamil','Noto Sans Telugu','Noto Sans Kannada','Noto Sans Malayalam','Noto Sans Oriya',sans-serif;font-size:${s.size}pt;line-height:${s.line};color:#36443e;overflow-wrap:anywhere;}
.doc-content *{box-sizing:border-box}.doc-content h1,.doc-content h2,.doc-content h3,.doc-content h4,.doc-content h5,.doc-content h6{font-family:${s.theme === "Editorial" || s.theme === "Academic" || s.theme === "Research Paper" ? "Georgia,\'Noto Sans Devanagari\',\'Noto Sans Bengali\',\'Noto Sans Gujarati\',\'Noto Sans Gurmukhi\',\'Noto Sans Tamil\',\'Noto Sans Telugu\',\'Noto Sans Kannada\',\'Noto Sans Malayalam\',\'Noto Sans Oriya\',serif" : "'Manrope','Noto Sans Devanagari','Noto Sans Bengali','Noto Sans Gujarati','Noto Sans Gurmukhi','Noto Sans Tamil','Noto Sans Telugu','Noto Sans Kannada','Noto Sans Malayalam','Noto Sans Oriya',sans-serif"};line-height:1.3;color:#203c30;break-after:avoid;letter-spacing:-.035em;font-weight:750;${s.heading === "Uppercase" ? "text-transform:uppercase;letter-spacing:.05em;" : ""}}
.doc-content h1{font-size:2.65em;line-height:1.18;margin:0 0 .65em;${s.heading === "Underlined" ? `border-bottom:2px solid ${s.accent};padding-bottom:.4em;` : ""}}
.doc-content h2{font-size:1.38em;margin:1.65em 0 .65em}.doc-content h3{font-size:1.12em;margin:1.4em 0 .5em}.doc-content p{margin:.7em 0 1em;orphans:3;widows:3}.doc-content strong{font-weight:650;color:#263e32}.doc-content a{color:${s.accent};text-underline-offset:3px}.doc-content hr{border:0;border-top:1px solid #dce3dd;margin:1.7em 0}.doc-content blockquote{border-left:3px solid ${s.accent};margin:1.5em 0;padding:.75em 1.2em;background:${s.accent}0d;color:#416351;break-inside:avoid}.doc-content blockquote p{margin:0}.doc-content ul,.doc-content ol{padding-left:1.4em;margin:.8em 0 1.3em}.doc-content li{padding-left:.3em;margin:.35em 0}.doc-content li::marker{color:${s.accent}}.doc-content table{width:100%;border-collapse:collapse;font-size:.87em;margin:1.5em 0;table-layout:fixed}.doc-content th{background:${s.accent}12;text-align:left;color:#2d4a3b;font-weight:650}.doc-content td,.doc-content th{padding:.75em .85em;border-bottom:1px solid #dfe5df;${s.table === "Bordered" ? "border:1px solid #dfe5df;" : ""}}.doc-content ${s.table === "Striped" ? "tr:nth-child(even) td" : "thead th"}{background:${s.accent}08}.doc-content th[align=center],.doc-content td[align=center]{text-align:center}.doc-content th[align=right],.doc-content td[align=right]{text-align:right}.doc-content tr{break-inside:avoid}.doc-content thead{display:table-header-group}.doc-content pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f1f4f1;border:1px solid #e0e6e0;border-radius:6px;padding:1.1em;font-size:.8em;line-height:1.7;box-decoration-break:clone}.doc-content code{font-family:'IBM Plex Mono',monospace;font-size:.86em;background:#eef2ed;border-radius:3px;padding:.13em .3em}.doc-content pre code{font-size:1em;background:none;padding:0}.doc-content img{display:block;max-width:100%;height:auto;max-height:${paperDimensions(s).height - s.margin * 2 - 4}mm;object-fit:contain;margin:1em auto;break-inside:avoid}.doc-content mark{background:#fff0ac;padding:.05em .2em}.doc-content .footnotes{font-size:.8em;border-top:1px solid #dce3dd;margin-top:2em}.doc-content .page-break{break-before:page}.doc-content .cover{height:${paperDimensions(s).height - s.margin * 2 - 2}mm;display:flex;flex-direction:column;justify-content:center;break-after:page}.doc-content .cover small{text-transform:uppercase;letter-spacing:.2em;color:${s.accent};margin-bottom:2em}.doc-content .toc{break-after:page;padding:1em 0}.doc-content .toc a{display:block;text-decoration:none;margin:.6em 0}.doc-content .toc h2{margin-top:0}
${themeStyles(s.theme, s.accent)}
.doc-content .document-body{column-count:${s.columns};column-gap:${s.columnGap}mm;column-rule:${s.columnRule && s.columns === 2 ? "1px solid #dbe1db" : "none"};column-fill:balance}
.doc-content .document-body > h1:first-child{column-span:all}
.doc-content .document-body > .page-break{column-span:all;break-before:page}
${s.columns === 2 && s.wideTables ? ".doc-content .document-body > table{column-span:all}" : ""}
.doc-content h1,.doc-content h2,.doc-content h3{${s.heading === "Uppercase" ? "text-transform:uppercase;letter-spacing:.05em;" : ""}}
${s.heading === "Underlined" ? `.doc-content h1{border-bottom:2px solid ${s.accent};padding-bottom:.4em;}` : ""}
${s.cssEnabled ? compileCSS(s.customCSS || "").css : ""}
@media print{body{margin:0}.doc-content{width:100%!important;padding:0!important;box-shadow:none!important;min-height:0!important}a{color:inherit} }`;
}
export function exportHTML(html: string, s: Settings, title: string) {
  let pre = "";
  const escape = (v: string) =>
    v.replace(
      /[&<>]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!,
    );
  if (s.cover)
    pre += `<section class="cover"><small>${escape(s.theme)}</small><h1>${escape(title)}</h1></section>`;
  if (s.toc) {
    const el = document.createElement("div");
    el.innerHTML = html;
    pre +=
      '<nav class="toc"><h2>Contents</h2>' +
      Array.from(el.querySelectorAll("h1,h2,h3"))
        .map(
          (h) =>
            `<a href="#${encodeURIComponent(h.id)}" style="margin-left:${(Number(h.tagName[1]) - 1) * 14}px">${escape(h.textContent || "")}</a>`,
        )
        .join("") +
      "</nav>";
  }
  return `<article class="doc-content">${pre}<div class="document-body">${html}</div></article>`;
}
export const sample = `# A little structure. A lot of possibility.

A practical guide to a more thoughtful workspace.

---

## Good work starts with a clear page

The best ideas don’t arrive fully formed. They start as a note, a question, or a few lines on an empty page. What matters is having the space to turn them into something meaningful.

**MD Studio is that space.** Write in Markdown, find your flow, and turn your ideas into documents worth sharing.

> “Simplicity boils down to two steps: identify the essential. Eliminate the rest.”\n> — Leo Babauta

## Make room for what matters

A thoughtful workflow is less about doing more and more about making the important things easier.

- **Write without friction.** Keep your hands on the keyboard and your mind on the idea.
- **Give your words a home.** Organize notes, reports, and everything in between.
- **Share with intention.** A well-designed document makes a lasting impression.

## From first draft to final detail

| Step | Your focus | The outcome |
| :--- | :--- | :--- |
| 01 · Capture | Get your ideas down | A place to begin |
| 02 · Refine | Find the signal | A clearer story |
| 03 · Design | Give it structure | A polished document |
| 04 · Share | Put it into the world | Something that matters |

## A small example

Great documents don’t need complicated tools. Just a little structure:

\`\`\`markdown
## Your next great idea

Start with a thought. Give it a heading.
Make the important parts **stand out**.
\`\`\`

### Your next chapter

Make this document your own. Change a heading, try a new theme, or import something you’ve already started.

The page is yours. **Make something good.**
`;

/** Validate untrusted design manifests before they can become CSS or PDF options. */
export function restoreSettings(raw: unknown): Settings {
  const s = { ...defaults };
  if (!raw || typeof raw !== "object") return s;
  const v = raw as Record<string, unknown>;
  const choices: Record<string, readonly unknown[]> = {
    theme: themes,
    font: [
      "DM Sans",
      "Manrope",
      "Georgia",
      "Arial",
      "IBM Plex Mono",
      "Noto Sans Devanagari",
    ],
    paper: ["A4", "Letter"],
    orientation: ["portrait", "landscape"],
    columns: [1, 2],
    columnGap: [6, 8, 9, 10, 12, 14],
    size: [9, 10, 11, 12, 13, 14, 16],
    line: [1.3, 1.5, 1.55, 1.65, 1.75, 1.8, 1.85, 1.9, 2],
    margin: [12, 16, 20, 25, 32],
    heading: ["Classic", "Uppercase", "Underlined"],
    table: ["Striped", "Bordered", "Minimal"],
  };
  for (const [key, values] of Object.entries(choices))
    if (values.includes(v[key])) Object.assign(s, { [key]: v[key] });
  for (const key of [
    "numbers",
    "toc",
    "cover",
    "columnRule",
    "wideTables",
    "cssEnabled",
  ] as const)
    if (typeof v[key] === "boolean") s[key] = v[key];
  for (const key of ["header", "footer"] as const)
    if (typeof v[key] === "string") s[key] = v[key].slice(0, 150);
  if (typeof v.customCSS === "string")
    s.customCSS = v.customCSS.slice(0, 100000);
  if (typeof v.accent === "string" && /^#[0-9a-f]{6}$/i.test(v.accent))
    s.accent = v.accent;
  return s;
}
