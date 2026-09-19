import type { Settings } from "./document";
export type Theme = {
  name: string;
  category: "Work" | "Learning" | "Creative";
  accent: string;
  font: string;
  description: string;
  columns: 1 | 2;
  style: string;
  size?: number;
  line?: number;
};
export const themeLibrary: Theme[] = [
  {
    name: "Professional Report",
    category: "Work",
    accent: "#35735c",
    font: "DM Sans",
    description: "Confident, clear, and considered.",
    columns: 1,
    style: "",
  },
  {
    name: "Academic",
    category: "Learning",
    accent: "#465979",
    font: "Georgia",
    description: "A timeless serif for serious ideas.",
    columns: 1,
    style:
      ".doc-content h1{font-family:Georgia,serif}.doc-content h2{border-bottom:1px solid #ccd3df;padding-bottom:.35em}",
  },
  {
    name: "Minimal",
    category: "Work",
    accent: "#525a58",
    font: "DM Sans",
    description: "Only what matters. Nothing more.",
    columns: 1,
    style:
      ".doc-content h1{font-weight:500;letter-spacing:-.055em}.doc-content blockquote{background:none;border-left-width:1px}.doc-content th{background:none}",
  },
  {
    name: "Modern SaaS",
    category: "Work",
    accent: "#5d62a1",
    font: "Manrope",
    description: "Product thinking, beautifully presented.",
    columns: 1,
    style:
      ".doc-content h1{color:#464b86}.doc-content h2{color:#595e9b}.doc-content blockquote{border-radius:0 10px 10px 0}.doc-content pre{background:#f4f3fa}",
  },
  {
    name: "Editorial",
    category: "Creative",
    accent: "#9c6346",
    font: "Georgia",
    description: "Warm serif type with a point of view.",
    columns: 1,
    style:
      ".doc-content h1{font-family:Georgia,serif;font-size:3em;font-weight:400}.doc-content h2{font-style:italic}.doc-content blockquote{font-size:1.2em;background:none}",
  },
  {
    name: "Study Notes",
    category: "Learning",
    accent: "#b18539",
    font: "DM Sans",
    description: "Room for ideas worth remembering.",
    columns: 1,
    style:
      ".doc-content h2{background:#fbf4dc;padding:.45em .6em;border-radius:4px}.doc-content blockquote{background:#fffaeb}",
  },
  {
    name: "Exam Notes",
    category: "Learning",
    accent: "#337d83",
    font: "DM Sans",
    description: "Compact and easy to scan.",
    columns: 1,
    size: 10,
    line: 1.5,
    style:
      ".doc-content h2{border-left:4px solid #337d83;padding-left:.65em}.doc-content li{margin:.18em 0}",
  },
  {
    name: "Research Paper",
    category: "Learning",
    accent: "#344760",
    font: "Georgia",
    description: "A scholarly, two-column layout.",
    columns: 2,
    size: 10,
    line: 1.55,
    style:
      ".doc-content h1{text-align:center;font-family:Georgia,serif;font-size:2.3em}.doc-content h2{font-variant:small-caps}.doc-content p{text-align:justify}",
  },
  {
    name: "Business Proposal",
    category: "Work",
    accent: "#345d80",
    font: "DM Sans",
    description: "A strong first impression.",
    columns: 1,
    style:
      ".doc-content h1{border-top:6px solid #345d80;padding-top:.6em}.doc-content h2{color:#345d80}.doc-content th{background:#eaf0f6}",
  },
  {
    name: "Magazine",
    category: "Creative",
    accent: "#a54637",
    font: "Georgia",
    description: "Big headlines. An editorial rhythm.",
    columns: 2,
    size: 10,
    line: 1.65,
    style:
      ".doc-content h1{font-family:Georgia,serif;font-size:3.3em;color:#a54637}.doc-content h2{font-family:Georgia,serif;font-style:italic}.doc-content blockquote{background:none;font-style:italic}",
  },
  {
    name: "Swiss Grid",
    category: "Creative",
    accent: "#cd462b",
    font: "Manrope",
    description: "Bold hierarchy with Swiss precision.",
    columns: 1,
    style:
      ".doc-content h1{font-size:3.2em;font-weight:800;letter-spacing:-.07em;color:#202424}.doc-content h2{text-transform:uppercase;font-size:1.05em;letter-spacing:.1em;border-top:2px solid #cd462b;padding-top:.7em}.doc-content th{background:#f8ebe7}",
  },
  {
    name: "Botanical",
    category: "Creative",
    accent: "#687449",
    font: "Georgia",
    description: "Quiet, organic, and thoughtfully spaced.",
    columns: 1,
    line: 1.85,
    style:
      ".doc-content h1{font-family:Georgia,serif;font-weight:400;color:#5b6740}.doc-content h2{font-family:Georgia,serif;color:#687449}.doc-content blockquote{background:#f3f5ee;border-radius:0 14px 14px 0}.doc-content th{background:#f0f3e8}",
  },
  {
    name: "Technical Manual",
    category: "Work",
    accent: "#286c84",
    font: "DM Sans",
    description: "Code-first documentation that reads well.",
    columns: 1,
    size: 10,
    line: 1.65,
    style:
      '.doc-content h1{font-family:"IBM Plex Mono",monospace;font-size:2.4em}.doc-content h2{border-bottom:2px solid #286c84;padding-bottom:.4em}.doc-content pre{border-left:3px solid #286c84;background:#edf4f6}.doc-content code{color:#205568}',
  },
  {
    name: "Legal Brief",
    category: "Work",
    accent: "#444447",
    font: "Georgia",
    description: "Restrained typography. Clear arguments.",
    columns: 1,
    size: 12,
    line: 1.9,
    style:
      ".doc-content h1{text-align:center;text-transform:uppercase;letter-spacing:.02em;font-family:Georgia,serif;font-size:2em}.doc-content h2{font-family:Georgia,serif;text-decoration:underline;text-underline-offset:.3em}.doc-content p{text-align:justify}.doc-content blockquote{background:none;border-left:1px solid #444447}",
  },
  {
    name: "Classroom",
    category: "Learning",
    accent: "#986042",
    font: "DM Sans",
    description: "Approachable worksheets and lesson plans.",
    columns: 1,
    line: 1.85,
    style:
      ".doc-content h1{color:#855034}.doc-content h2{background:#fbf0e5;border:1px solid #eddbca;border-radius:6px;padding:.45em .65em}.doc-content blockquote{background:#fff9ed}.doc-content li{margin:.55em 0}",
  },
  {
    name: "Midnight Ink",
    category: "Creative",
    accent: "#36436c",
    font: "Manrope",
    description: "Deep indigo accents on print-safe white.",
    columns: 1,
    style:
      ".doc-content h1{color:#283354;border-bottom:3px solid #36436c;padding-bottom:.5em}.doc-content h2{color:#36436c}.doc-content th{background:#36436c;color:white}.doc-content blockquote{background:#eef0f8}",
  },
  {
    name: "Newsletter",
    category: "Work",
    accent: "#986749",
    font: "DM Sans",
    description: "Updates with a little editorial warmth.",
    columns: 2,
    size: 10,
    line: 1.65,
    style:
      ".doc-content h1{font-family:Georgia,serif;font-size:3em;border-bottom:3px double #986749;padding-bottom:.5em}.doc-content h2{font-family:Georgia,serif;color:#805139}.doc-content blockquote{background:#faf5f0}",
  },
  {
    name: "Portfolio",
    category: "Creative",
    accent: "#72629a",
    font: "Manrope",
    description: "Let your work make an impression.",
    columns: 1,
    size: 11,
    line: 1.8,
    style:
      ".doc-content h1{font-weight:500;font-size:3.2em;color:#5b4c80;letter-spacing:-.06em}.doc-content h2{letter-spacing:.07em;font-size:1em;text-transform:uppercase;border-top:1px solid #dcd5e8;padding-top:1em}.doc-content img{border-radius:8px}",
  },
];
export function themeSettings(name: string): Partial<Settings> {
  const t = themeLibrary.find((t) => t.name === name) || themeLibrary[0];
  return {
    theme: t.name,
    accent: t.accent,
    font: t.font,
    columns: t.columns,
    size: t.size || 11,
    line: t.line || 1.75,
    heading: "Classic",
    table: "Striped",
  };
}
export function themeStyles(name: string, accent?: string) {
  const theme = themeLibrary.find((t) => t.name === name);
  if (!theme) return "";
  const fallback =
    "'Noto Sans Devanagari','Noto Sans Bengali','Noto Sans Gujarati','Noto Sans Gurmukhi','Noto Sans Tamil','Noto Sans Telugu','Noto Sans Kannada','Noto Sans Malayalam','Noto Sans Oriya'";
  return theme.style
    .replaceAll(theme.accent, accent || theme.accent)
    .replace(
      /font-family:([^;}]+)/g,
      (_, fonts) => `font-family:${fonts},${fallback}`,
    );
}
