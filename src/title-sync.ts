/**
 * Extract primary H1 title from Markdown while skipping YAML frontmatter and fenced code blocks.
 */
export function extractPrimaryHeading(markdown: string): string | null {
  const clean = markdown.replace(/^\uFEFF/, "");
  const lines = clean.split(/\r?\n/);
  let i = 0;

  // Skip leading YAML frontmatter block if closed.
  if (lines[0]?.trim() === "---") {
    for (let j = 1; j < lines.length; j++) {
      if (lines[j]?.trim() === "---" || lines[j]?.trim() === "...") {
        i = j + 1;
        break;
      }
    }
  }

  let activeFence: string | null = null;
  for (; i < lines.length; i++) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();

    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1]![0]!;
      const len = fenceMatch[1]!.length;
      if (!activeFence) {
        activeFence = marker.repeat(len);
      } else if (
        activeFence[0] === marker &&
        len >= activeFence.length &&
        trimmed === marker.repeat(len)
      ) {
        activeFence = null;
      }
      continue;
    }

    if (activeFence) continue;

    // ATX H1: `# Heading` (up to 3 leading spaces per CommonMark)
    const atx = rawLine.match(/^\s{0,3}#(?!#)\s+(.+?)\s*#*\s*$/);
    if (atx?.[1]) {
      const stripped = stripInlineMarkdown(atx[1]);
      if (stripped) return stripped.slice(0, 120);
    }

    // Setext H1: Heading followed by `===`
    const nextTrimmed = lines[i + 1]?.trim() ?? "";
    if (trimmed && /^={2,}$/.test(nextTrimmed)) {
      const stripped = stripInlineMarkdown(trimmed);
      if (stripped) return stripped.slice(0, 120);
    }
  }

  return null;
}

export function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__|~~|==)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isGenericDocumentTitle(name: string): boolean {
  const t = name.trim();
  return (
    !t ||
    /^Untitled document(?:\s*\(\d+\))?$/i.test(t) ||
    /^The thoughtful workspace$/i.test(t)
  );
}
