import postcss from "postcss";

export type CSSResult = {
  css: string;
  notices: string[];
  error: string | null;
};
const properties =
  /^(--[a-z][\w-]*|color|background(?:-color)?|font(?:-(?:family|size|weight|style|variant|stretch))?|line-height|letter-spacing|word-spacing|text-(?:align|decoration(?:-color|-style|-thickness)?|transform|indent|underline-offset|wrap)|white-space|overflow-wrap|word-break|hyphens|border(?:-(?:top|right|bottom|left|color|width|style|radius|collapse|spacing))?|padding(?:-(?:top|right|bottom|left))?|margin(?:-(?:top|right|bottom|left))?|list-style(?:-type|-position)?|break-(?:before|after|inside)|page-break-(?:before|after|inside)|orphans|widows|box-decoration-break|vertical-align|table-layout|column-span)$/i;

/** Compile a document-only stylesheet. Never execute it against the workspace UI. */
export function compileCSS(source: string): CSSResult {
  const notices = new Set<string>();
  if (!source.trim()) return { css: "", notices: [], error: null };
  if (source.length > 100_000)
    return {
      css: "",
      notices: [],
      error: "Stylesheets must be smaller than 100 KB.",
    };
  try {
    const root = postcss.parse(source);
    root.walkComments((c) => {
      c.remove();
    });
    root.walkAtRules((rule) => {
      if (rule.name.toLowerCase() === "import") {
        notices.add(
          "@import is not applied. Use Page setup for paper settings; remote imports are disabled.",
        );
        rule.remove();
        return;
      }
      if (
        rule.name.toLowerCase() !== "media" ||
        !/^(print|screen|all)(\s+and\s+\([\w\s:.-]+\))*$/i.test(
          rule.params.trim(),
        )
      ) {
        notices.add(
          `@${rule.name} is not applied. Use Page setup for paper settings; remote imports are disabled.`,
        );
        rule.remove();
      }
    });
    root.walkRules((rule) => {
      if (rule.parent?.type !== "root" && rule.parent?.type !== "atrule") {
        notices.add(
          "Nested selectors are not supported. Write each CSS rule separately.",
        );
        rule.remove();
        return;
      }
      const selectors = rule.selectors
        .map((selector) => {
          const s = selector
            .trim()
            .replace(/^(?:(?:html|body|:root|\.doc-content)(?:\s+|$))+/, "")
            .trim();
          if (!s) return ".doc-content";
          if (
            /^[>+~]/.test(s) ||
            /[{};<>\\]/.test(s) ||
            !CSS.supports(`selector(${s})`)
          ) {
            notices.add(`Unsupported selector: ${selector}`);
            return "";
          }
          return `.doc-content :is(${s})`;
        })
        .filter(Boolean);
      if (!selectors.length) {
        rule.remove();
        return;
      }
      rule.selectors = selectors;
    });
    root.walkDecls((decl) => {
      if (decl.parent?.type !== "rule") {
        decl.remove();
        return;
      }
      const prop = decl.prop.toLowerCase(),
        value = decl.value.trim().toLowerCase();
      if (
        (["font-size", "line-height"].includes(prop) &&
          /^0(?:[a-z%]*|\.0+[a-z%]*)$/.test(value)) ||
        (prop === "color" &&
          (value === "transparent" ||
            /^#[0-9a-f]{6}00$/.test(value) ||
            /^rgba\([^)]*[,/]\s*0(?:\.0*)?\)$/.test(value)))
      ) {
        notices.add(
          `${decl.prop}: ${decl.value} is not applied because it would make text invisible.`,
        );
        decl.remove();
        return;
      }
      if (
        prop === "font-size" &&
        /^[\d.]+(?:pt|px)$/.test(value) &&
        parseFloat(value) < (value.endsWith("pt") ? 7 : 9.34)
      )
        notices.add(
          "Very small custom type detected. Review readability in the PDF proof.",
        );
      if (
        ["margin", "margin-left", "margin-right", "text-indent"].includes(
          prop,
        ) &&
        /-\d/.test(value)
      )
        notices.add(
          "Negative text spacing may move content outside the page. Review the PDF proof.",
        );
      if (
        !properties.test(decl.prop) ||
        /url\s*\(|image-set\s*\(|expression\s*\(|[<>\\]/i.test(decl.value)
      ) {
        notices.add(
          `${decl.prop} is not applied. Only print-safe typography, spacing, colors, borders, and page breaks are supported.`,
        );
        decl.remove();
      }
    });
    return {
      css: root.toString().replace(/</g, "\\3c "),
      notices: [...notices],
      error: null,
    };
  } catch (err) {
    const e = err as { reason?: string; line?: number; column?: number };
    return {
      css: "",
      notices: [],
      error: `Line ${e.line || 1}${e.column ? `:${e.column}` : ""}: ${e.reason || "Invalid CSS"}. Fix the stylesheet to apply it.`,
    };
  }
}
export const starterCSS = `/* Your Markdown stays untouched. Style the document below. */
:root {
  --ink: #315b68;
}

h1, h2 {
  color: var(--ink);
}

h2 {
  border-bottom: 1px solid #c8d6d9;
  padding-bottom: 0.3em;
}

blockquote {
  background-color: #f0f6f7;
  border-left: 3px solid var(--ink);
}

/* Print-only styling is supported, too. */
@media print {
  a { text-decoration: none; }
}
`;
