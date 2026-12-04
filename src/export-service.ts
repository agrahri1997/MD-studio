import type { Doc } from "./workspace";
import type { Settings } from "./document";
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function safeFilename(name: string) {
  return (
    name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim() ||
    "Untitled document"
  );
}
export async function createSourceBundle(
  doc: Doc,
  pdf?: Blob,
  signal?: AbortSignal,
) {
  const { default: JSZip } = await import("jszip");
  signal?.throwIfAborted();
  const z = new JSZip(),
    filename = safeFilename(doc.name);
  z.file(filename + ".md", doc.source);
  z.file(filename + ".css", doc.settings.customCSS);
  z.file(
    filename + ".studio.json",
    JSON.stringify(
      { app: "MD Studio", version: 2, settings: doc.settings },
      null,
      2,
    ),
  );
  if (pdf) z.file(filename + ".pdf", pdf);
  z.file(
    "README.txt",
    "MD Studio project bundle\n\nImport this ZIP directly into MD Studio to restore your original Markdown, CSS and design settings. You may also extract and import the .md, .css and .studio.json files together.\n\nHistory and deleted documents are stored separately on the original device and are not included in a document bundle.\n",
  );
  const blob = await z.generateAsync({ type: "blob" });
  signal?.throwIfAborted();
  return blob;
}
function resolvePdfApiBase(): string {
  const explicit = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");
  if (explicit) return explicit;
  if (
    typeof window !== "undefined" &&
    !["localhost", "127.0.0.1"].includes(window.location.hostname)
  ) {
    return "https://md-studio-pdf-service.onrender.com";
  }
  return "";
}

export function wakePdfService(): void {
  const apiBase = resolvePdfApiBase();
  fetch(`${apiBase}/api/health`, { method: "GET" }).catch(() => {});
}

export async function createPDF({
  html,
  css,
  settings,
  signal,
  onProgress,
}: {
  html: string;
  css: string;
  settings: Settings;
  signal: AbortSignal;
  onProgress: (stage: string) => void;
}) {
  onProgress("Embedding document images…");
  const node = document.createElement("div");
  node.innerHTML = html;
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map(async (img) => {
      if (img.src.startsWith("data:")) return;
      try {
        const response = await fetch(img.src, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) throw Error();
        const b = await response.blob();
        if (!b.type.startsWith("image/")) throw Error();
        if (b.size > 12 * 1024 * 1024) throw Error();
        img.src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(b);
        });
      } catch {
        signal.throwIfAborted();
        throw Error(
          "An image cannot be embedded. Use an accessible image URL or a data image under 12 MB, or use browser print.",
        );
      }
    }),
  );
  signal.throwIfAborted();
  onProgress("Typesetting your PDF…");
  const apiBase = resolvePdfApiBase();
  const coldStartNotice = window.setTimeout(() => {
    if (!signal.aborted) {
      onProgress("Waking PDF engine… first run can take ~25s");
    }
  }, 5000);
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(35000)]);
  let response: Response;
  try {
    response = await fetch(`${apiBase}/api/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: requestSignal,
      body: JSON.stringify({
        html: node.innerHTML,
        css,
        paper: settings.paper,
        orientation: settings.orientation,
        margin: settings.margin,
        numbers: settings.numbers,
        header: settings.header,
        footer: settings.footer,
      }),
    });
  } catch (err) {
    if (signal.aborted) throw err;
    if (err instanceof Error && err.name === "TimeoutError") {
      throw Error("PDF service timed out (35s). Try Browser Print fallback.");
    }
    throw Error("Could not reach the PDF service. Use Browser Print fallback.");
  } finally {
    window.clearTimeout(coldStartNotice);
  }
  if (!response.ok) {
    const e = await response.json().catch(() => ({
      error: "The PDF service could not complete this request. Please retry.",
    }));
    throw Error(e.error || "Could not generate PDF.");
  }
  return response.blob();
}
