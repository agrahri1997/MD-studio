import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import CodeMirror, {
  EditorView,
  type ReactCodeMirrorRef,
} from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { undo, redo } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import {
  FileText,
  Plus,
  Upload,
  ChevronDown,
  ChevronRight,
  Check,
  CheckCheck,
  ArrowUpRight,
  MoreHorizontal,
  Search,
  PanelLeft,
  Columns2,
  Eye,
  Code2,
  Settings2,
  Download,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Heading,
  Link,
  Image,
  List,
  ListOrdered,
  Quote,
  Table,
  Minus,
  Maximize2,
  Sun,
  Moon,
  Keyboard,
  HelpCircle,
  Copy,
  Trash2,
  Pencil,
  X,
  FileDown,
  FileCode,
  Package,
  Printer,
  BookOpen,
  ShieldCheck,
  Clock,
  AlignLeft,
  FolderOpen,
  Leaf,
  ArrowRight,
  ArrowLeft,
  GripVertical,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Menu,
  Palette,
  Type,
  RefreshCw,
  History,
  Command,
  ScanLine,
  Home,
  Link2,
} from "lucide-react";

import {
  defaults,
  themes,
  sample,
  render,
  docCSS,
  paperDimensions,
  restoreSettings,
  exportHTML,
  type Settings,
} from "./document";
import "./style.css";
import DesignPanel, { type DesignSection } from "./DesignPanel";
import { compileCSS } from "./custom-css";
import { themeSettings } from "./themes";
import "./responsive.css";
const PDFPreview = lazy(() => import("./PDFPreview"));
import {
  useWorkspace,
  readPreference,
  writePreference,
  type Doc,
} from "./workspace";
import {
  CommandPalette,
  HistoryPanel,
  TrashPanel,
  type StudioCommand,
} from "./Workflow";
import "./quality.css";
import { WorkspaceHome } from "./WorkspaceHome";
import "./workspace-home.css";
import {
  createPDF,
  createSourceBundle,
  downloadBlob,
  safeFilename,
  wakePdfService,
} from "./export-service";
import {
  FocusBar,
  formatShortcut,
  type FocusPaneMode,
} from "./components/FocusBar";
import {
  extractPrimaryHeading,
  isGenericDocumentTitle,
} from "./title-sync";
import {
  findActiveHeadingId,
  suppressScrollSync,
  syncEditorToPreview,
  syncPreviewToEditor,
  type ScrollSyncLock,
} from "./scroll-sync";
const makeDoc = (name = "Untitled document", source = ""): Doc => ({
  id: crypto.randomUUID(),
  name,
  source,
  settings: { ...defaults },
  updated: Date.now(),
});
function initial(): Doc[] {
  try {
    const v = JSON.parse(readPreference("md-studio-documents", "null"));
    if (
      Array.isArray(v) &&
      v.some(
        (d) => typeof d?.source === "string" && typeof d?.name === "string",
      )
    )
      return v
        .filter(
          (d) => typeof d?.source === "string" && typeof d?.name === "string",
        )
        .map((d) => ({ ...d, settings: restoreSettings(d.settings) }));
  } catch {}
  return [
    makeDoc("The thoughtful workspace", sample),
    makeDoc(
      "Project notes",
      "# Project notes\n\n## The big picture\n\nA home for the ideas that are still taking shape.\n\n- [ ] Define the problem\n- [ ] Explore the possibilities\n- [ ] Share the first draft\n",
    ),
    makeDoc(
      "Getting started",
      "# Welcome to MD Studio\n\nYour words, beautifully presented.\n\n## Write\n\nUse the editor to write Markdown. Changes appear in the preview as you type.\n\n## Design\n\nChoose a document theme, then adjust typography, color, and page settings.\n\n## Share\n\nDownload the original Markdown or export a print-ready PDF. Your documents are saved in this browser.\n\n> Tip: Press Ctrl or ⌘ + F to find and replace.\n",
    ),
  ];
}
function App() {
  const workspace = useWorkspace(initial);
  const { docs, setDocs } = workspace;
  const [id, setId] = useState(
    () => readPreference("md-studio-active") || docs[0].id,
  );
  const doc = docs.find((d) => d.id === id) || docs[0];
  const settings = doc.settings;
  const [dark, setDark] = useState(
    () => readPreference("md-studio-dark") === "true",
  );
  const [side, setSide] = useState(() => window.innerWidth > 1100);
  const [hubView, setHubView] = useState<"editor" | "hub">("editor");
  const [sideTab, setSideTab] = useState("Documents");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("editor");
  const [view, setView] = useState(() =>
    innerWidth <= 600 ? "editor" : "split",
  );
  const [designSection, setDesignSection] = useState<DesignSection>("Themes");
  const [fitPreview, setFitPreview] = useState(true);
  const [isCompact, setIsCompact] = useState(() => innerWidth <= 1100);
  const [isPhone, setIsPhone] = useState(() => innerWidth <= 600);
  const [zoom, setZoom] = useState(() =>
    innerWidth < 760 ? Math.floor(((innerWidth - 62) / 650) * 100) : 85,
  );
  const [split, setSplit] = useState(46);
  const [menu, setMenu] = useState(false);
  const [docMenu, setDocMenu] = useState("");
  const [docMenuPosition, setDocMenuPosition] = useState({ top: 0, left: 0 });
  const [modal, setModal] = useState("");
  const [toast, setToast] = useState("");
  const [toastAction, setToastAction] = useState<{
    label: string;
    onClick: () => void;
  } | null>(null);
  const saved = workspace.status === "saved";
  const [focusMode, setFocusMode] = useState(false);
  const focusContext = useRef({ tab: "editor", view: "split" });
  const isApple = useMemo(
    () =>
      typeof navigator !== "undefined" &&
      /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    [],
  );
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleMenuOpen, setTitleMenuOpen] = useState(false);
  const [scrollSync, setScrollSync] = useState(true);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [collapsedHeadings, setCollapsedHeadings] = useState<string[]>([]);
  const scrollLockRef = useRef<ScrollSyncLock>({ source: null, timer: null });
  const pendingPasteSyncRef = useRef<"full" | "partial" | null>(null);
  const cancellingRenameRef = useRef(false);
  const pendingOpenConsumedRef = useRef(false);
  function enterFocus() {
    focusContext.current = { tab, view };
    setFocusMode(true);
    setTab("editor");
    setView("editor");
  }
  function exitFocus() {
    setFocusMode(false);
    setTab(focusContext.current.tab);
    setView(focusContext.current.view);
  }
  const [exportStage, setExportStage] = useState("");
  const exportController = useRef<AbortController | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState<string[]>([]);
  const [pdfUrl, setPdfUrl] = useState("");
  const [rename, setRename] = useState("");
  const editor = useRef<ReactCodeMirrorRef>(null);
  const upload = useRef<HTMLInputElement>(null);
  const cssUpload = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const editorPanel = useRef<HTMLDivElement>(null);

  const html = useMemo(() => render(doc.source), [doc.source]);
  const dimension = paperDimensions(settings);
  const pageWidth = (dimension.width * 96) / 25.4;
  const pageHeight = (dimension.height * 96) / 25.4;
  const customStyles = useMemo(
    () => compileCSS(settings.customCSS),
    [settings.customCSS],
  );
  const documentStyles = useMemo(() => docCSS(settings), [settings]);
  const presentation = useMemo(
    () => exportHTML(html, settings, doc.name),
    [html, settings, doc.name],
  );
  useEffect(() => {
    const compact = matchMedia("(max-width:1100px)"),
      phone = matchMedia("(max-width:600px)");
    const syncCompact = () => {
      setIsCompact(compact.matches);
      setSide(!compact.matches);
    };
    const syncPhone = () => {
      setIsPhone(phone.matches);
      if (phone.matches) setView((v) => (v === "split" ? "editor" : v));
    };
    compact.addEventListener("change", syncCompact);
    phone.addEventListener("change", syncPhone);
    return () => {
      compact.removeEventListener("change", syncCompact);
      phone.removeEventListener("change", syncPhone);
    };
  }, []);
  useEffect(() => {
    const el = preview.current;
    if (!el || !fitPreview) return;
    const measure = () => {
      const css = getComputedStyle(el);
      const available =
        el.clientWidth -
        parseFloat(css.paddingLeft) -
        parseFloat(css.paddingRight);
      if (available > 0)
        setZoom(
          Math.max(
            15,
            Math.min(120, Math.floor((available / pageWidth) * 100)),
          ),
        );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [view, tab, fitPreview, pageWidth, isPhone, workspace.ready]);
  const words = doc.source.trim() ? doc.source.trim().split(/\s+/u).length : 0;
  const reading = Math.max(1, Math.ceil(words / 220));
  const outline = useMemo(() => {
    const el = document.createElement("div");
    el.innerHTML = html;
    return Array.from(el.querySelectorAll("h1,h2,h3,h4,h5,h6")).map((h) => ({
      text: h.textContent || "",
      level: Number(h.tagName[1]),
      id: h.id,
    }));
  }, [html]);
  const warnings = useMemo(() => {
    const a: string[] = [];
    if ((doc.source.match(/^\s*```/gm) || []).length % 2)
      a.push("A code fence is not closed.");
    outline.forEach((h, i) => {
      if (i && h.level > outline[i - 1].level + 1)
        a.push(`Heading level skipped: ${h.text}`);
    });
    const links = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    const root = document.createElement("div");
    root.innerHTML = html;
    const ids = new Set(
      Array.from(root.querySelectorAll("[id]")).map((el) => "#" + el.id),
    );
    links
      .filter((l) => l.startsWith("#") && l.length > 1 && !ids.has(l))
      .forEach((l) => a.push(`Missing anchor: ${l}`));
    links
      .filter((l) => !l || /^https?:\/$/.test(l))
      .forEach(() => a.push("A link has an incomplete destination."));
    return [
      ...new Set([
        ...a,
        ...(settings.cssEnabled && customStyles.error
          ? [`Custom CSS: ${customStyles.error}`]
          : []),
        ...(settings.cssEnabled ? customStyles.notices : []),
        ...broken.map((x) => `Image could not be loaded: ${x}`),
      ]),
    ];
  }, [doc.source, html, outline, broken, customStyles, settings.cssEnabled]);
  function notify(
    s: string,
    action?: { label: string; onClick: () => void } | null,
  ) {
    setToast(s);
    setToastAction(action ?? null);
  }
  useEffect(() => {
    wakePdfService();
  }, []);
  useEffect(() => {
    if (!workspace.ready || pendingOpenConsumedRef.current) return;
    pendingOpenConsumedRef.current = true;
    try {
      const raw = sessionStorage.getItem("mdstudio_pending_open");
      if (!raw) return;
      sessionStorage.removeItem("mdstudio_pending_open");
      const payload = JSON.parse(raw) as { name?: unknown; source?: unknown };
      if (
        typeof payload?.source !== "string" ||
        !payload.source.trim() ||
        payload.source.length > 8 * 1024 * 1024
      ) {
        return;
      }
      const rawName =
        typeof payload.name === "string"
          ? payload.name.replace(/\.(md|markdown|txt)$/i, "").trim()
          : "";
      const extracted = extractPrimaryHeading(payload.source);
      const nextDoc = makeDoc(
        extracted || rawName || "Opened document",
        payload.source,
      );
      setDocs((ds) => [nextDoc, ...ds]);
      setId(nextDoc.id);
      setHubView("editor");
      setTab("editor");
      setModal("");
      notify(`Opened "${nextDoc.name}" in MD Studio.`);
    } catch {
      /* Ignore malformed session handoff payloads safely. */
    }
  }, [workspace.ready]);
  useEffect(() => {
    document.title = `${doc.name} — MD Studio · ForgeGrow AI`;
  }, [doc.name]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => {
        setToast("");
        setToastAction(null);
      }, 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    const editorScroller = editor.current?.view?.scrollDOM ?? null;
    const previewScroller = preview.current;
    if (!editorScroller && !previewScroller) return;

    const onEditorScroll = () => {
      if (scrollSync && view === "split" && tab === "editor") {
        syncEditorToPreview(
          editorScroller,
          previewScroller,
          scrollLockRef.current,
        );
      }
    };
    const onPreviewScroll = () => {
      const active = findActiveHeadingId(
        previewScroller,
        outline.map((h) => h.id),
      );
      if (active) setActiveHeadingId(active);
      if (scrollSync && view === "split" && tab === "editor") {
        syncPreviewToEditor(
          previewScroller,
          editorScroller,
          scrollLockRef.current,
        );
      }
    };
    editorScroller?.addEventListener("scroll", onEditorScroll, {
      passive: true,
    });
    previewScroller?.addEventListener("scroll", onPreviewScroll, {
      passive: true,
    });
    return () => {
      editorScroller?.removeEventListener("scroll", onEditorScroll);
      previewScroller?.removeEventListener("scroll", onPreviewScroll);
    };
  }, [doc.id, scrollSync, view, tab, outline]);
  useEffect(() => {
    writePreference("md-studio-active", doc.id);
    setBroken([]);
  }, [doc.id]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    writePreference("md-studio-dark", String(dark));
  }, [dark]);
  useEffect(() => setBroken([]), [html]);
  useEffect(() => {
    if (workspace.conflict) {
      setId(workspace.conflict.id);
      notify(
        "Another tab changed this document. No edits were overwritten; your preserved version is selected.",
      );
    }
  }, [workspace.conflict]);
  useEffect(() => {
    if (!modal) return;
    const prior = document.activeElement as HTMLElement;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.modal button:not(:disabled),.modal input:not(:disabled),.modal select:not(:disabled),.modal textarea,.modal a[href],.modal [tabindex="0"]',
        ),
      ).filter((el) => el.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0],
        last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const t = setTimeout(() => {
      const target = document.querySelector<HTMLElement>(
        ".modal input:not([type=checkbox]),.modal textarea",
      );
      (target || document.querySelector<HTMLElement>(".modal button"))?.focus();
    }, 30);
    document.addEventListener("keydown", trap);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", trap);
      prior?.focus();
    };
  }, [modal]);
  function update(p: Partial<Doc>) {
    setDocs((ds) =>
      ds.map((d) =>
        d.id === doc.id ? { ...d, ...p, updated: Date.now() } : d,
      ),
    );
  }
  function handleSourceChange(nextSource: string) {
    if (nextSource === doc.source) return;
    const prevName = doc.name;
    const heading = extractPrimaryHeading(nextSource);

    if (pendingPasteSyncRef.current) {
      const pasteKind = pendingPasteSyncRef.current;
      pendingPasteSyncRef.current = null;
      if (heading && heading !== prevName) {
        const shouldSync =
          pasteKind === "full" ||
          !doc.isManuallyRenamed ||
          isGenericDocumentTitle(prevName) ||
          !doc.source.trim();
        if (shouldSync) {
          update({ source: nextSource, name: heading, isManuallyRenamed: false });
          if (doc.source.trim()) {
            notify(`Title synced · "${heading}"`, {
              label: "Undo",
              onClick: () =>
                update({ name: prevName, isManuallyRenamed: true }),
            });
          } else {
            notify("Title synced from H1.");
          }
          return;
        }
      }
      update({ source: nextSource });
      return;
    }

    if (!doc.isManuallyRenamed && heading && heading !== prevName) {
      const prevHeading = extractPrimaryHeading(doc.source);
      if (
        isGenericDocumentTitle(prevName) ||
        (prevHeading !== null && prevName === prevHeading)
      ) {
        update({ source: nextSource, name: heading });
        return;
      }
    }
    update({ source: nextSource });
  }
  function commitInlineRename() {
    if (cancellingRenameRef.current) {
      cancellingRenameRef.current = false;
      setEditingTitle(false);
      return;
    }
    const trimmed = rename.trim();
    if (trimmed && trimmed !== doc.name) {
      update({ name: trimmed, isManuallyRenamed: true });
    }
    setEditingTitle(false);
  }
  function configure(p: Partial<Settings>) {
    update({ settings: { ...settings, ...p } });
  }
  function newDocument() {
    const d = makeDoc();
    setDocs((ds) => [d, ...ds]);
    setId(d.id);
    setHubView("editor");
    setTab("editor");
    setModal("");
    setTimeout(() => editor.current?.view?.focus(), 100);
  }
  async function importFiles(files: FileList | File[] | null) {
    if (!files?.length) return;
    let all: File[];
    try {
      const { expandImports } = await import("./import-project");
      all = await expandImports(Array.from(files));
    } catch (e) {
      notify(
        e instanceof Error ? e.message : "Could not read this project archive.",
      );
      if (upload.current) upload.current.value = "";
      return;
    }
    const markdownFiles = all.filter((f) =>
        /\.(md|markdown|txt)$/i.test(f.name),
      ),
      styles = all.filter((f) => /\.css$/i.test(f.name)),
      manifests = all.filter((f) => /\.studio\.json$/i.test(f.name));
    const text = async (f: File, limit: number) => {
      if (f.size > limit)
        throw Error(
          `${f.name} exceeds the ${limit === 100000 ? "100 KB stylesheet" : "8 MB document"} limit.`,
        );
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        await f.arrayBuffer(),
      );
    };
    const key = (name: string) =>
      name
        .replace(/(?:\.studio\.json|\.(md|markdown|txt|css))$/i, "")
        .toLowerCase();
    try {
      if (!markdownFiles.length) {
        if (styles.length !== 1)
          return notify(
            "Select Markdown files, or one CSS file to style the current document.",
          );
        configure({
          customCSS: await text(styles[0], 100000),
          cssEnabled: true,
        });
        setTab("design");
        setDesignSection("CSS");
        notify(`Applied ${styles[0].name} to ${doc.name}. Markdown unchanged.`);
        return;
      }
      const imported: Doc[] = [];
      const used = new Set<string>();
      let paired = 0;
      for (const f of markdownFiles) {
        const importedSource = await text(f, 8 * 1024 * 1024);
        const baseName = f.name.replace(/\.(md|markdown|txt)$/i, "");
        const extractedTitle = extractPrimaryHeading(importedSource);
        const d = makeDoc(extractedTitle || baseName, importedSource);
        const manifest = manifests.find((m) => key(m.name) === key(f.name));
        if (manifest) {
          const data = JSON.parse(await text(manifest, 300000));
          if (data.app !== "MD Studio")
            throw Error(
              "Unrecognized design manifest. Import Markdown and CSS without this JSON file.",
            );
          d.settings = restoreSettings(data.settings);
        }
        const stylesheet =
          styles.find((c) => key(c.name) === key(f.name)) ||
          (styles.length === 1 ? styles[0] : undefined);
        if (stylesheet) {
          d.settings.customCSS = await text(stylesheet, 100000);
          if (!manifest) d.settings.cssEnabled = true;
          paired++;
          used.add(stylesheet.name);
        }
        imported.push(d);
      }
      setDocs((ds) => [...imported, ...ds]);
      setId(imported[0].id);
      setHubView("editor");
      setModal("");
      if (paired) {
        setTab("design");
        setDesignSection("CSS");
      } else {
        setTab("editor");
      }
      const skipped = styles.length - used.size;
      notify(
        `${imported.length} document${imported.length > 1 ? "s" : ""} imported${paired ? ` · ${paired} with CSS` : ""}. Source unchanged.${skipped ? ` ${skipped} unmatched stylesheets not attached.` : ""}`,
      );
    } catch (e) {
      notify(
        e instanceof Error
          ? e.message
          : "Import failed. Please choose a UTF-8 Markdown or CSS file.",
      );
    } finally {
      if (upload.current) upload.current.value = "";
      if (cssUpload.current) cssUpload.current.value = "";
    }
  }
  const download = downloadBlob;
  const filename = safeFilename(doc.name);
  function exportMD() {
    download(
      new Blob([doc.source], { type: "text/markdown;charset=utf-8" }),
      filename + ".md",
    );
    setMenu(false);
    notify("Original Markdown downloaded.");
  }
  function buildStandaloneHtml() {
    const escapedTitle = doc.name.replace(
      /[&<>"']/g,
      (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
          c
        ] || c,
    );
    return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${escapedTitle}</title>\n<style>${documentStyles}</style>\n</head>\n<body>\n<main class="paper" style="max-width:780px;margin:32px auto;padding:40px">${presentation}</main>\n</body>\n</html>`;
  }
  async function copyText(content: string, message: string) {
    setMenu(false);
    try {
      await navigator.clipboard.writeText(content);
      notify(message);
    } catch {
      notify("Clipboard access unavailable in this browser.");
    }
  }
  function exportHTMLFile() {
    download(
      new Blob([buildStandaloneHtml()], { type: "text/html;charset=utf-8" }),
      filename + ".html",
    );
    setMenu(false);
    notify("Standalone HTML downloaded.");
  }
  function exportCSS() {
    download(
      new Blob([settings.customCSS], { type: "text/css;charset=utf-8" }),
      filename + ".css",
    );
    notify("Original custom CSS downloaded.");
  }
  async function sourceBundle(pdf?: Blob) {
    const signal = exportController.current?.signal;
    const blob = await createSourceBundle(doc, pdf, signal);
    signal?.throwIfAborted();
    download(blob, filename + (pdf ? "" : "-source") + ".zip");
    notify(
      pdf
        ? "Markdown, PDF, CSS & design settings downloaded."
        : "Project backup downloaded. Reimport the ZIP directly to continue editing.",
    );
  }
  async function pdfBlob(signal: AbortSignal) {
    if (settings.cssEnabled && customStyles.error)
      throw Error(
        "Fix the custom CSS syntax error or pause custom CSS before exporting.",
      );
    return createPDF({
      html: presentation,
      css: documentStyles,
      settings,
      signal,
      onProgress: setExportStage,
    });
  }
  async function exportFile(type: string) {
    if (exportController.current) return;
    setMenu(false);
    if (type === "md") return exportMD();
    const controller = new AbortController();
    exportController.current = controller;
    setBusy(true);
    setCancelled(false);
    setExportStage("Preparing document…");
    try {
      if (type === "source") {
        setExportStage("Packaging source files…");
        await sourceBundle();
        return;
      }
      const pdf = await pdfBlob(
        AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
      );
      controller.signal.throwIfAborted();
      if (type === "preview") {
        if (pdfUrl) URL.revokeObjectURL(pdfUrl);
        setPdfUrl(URL.createObjectURL(pdf));
        setModal("pdf");
      } else if (type === "zip") {
        setExportStage("Packaging your files…");
        await sourceBundle(pdf);
      } else {
        download(pdf, filename + ".pdf");
        notify("Your PDF is ready.");
      }
    } catch (e) {
      const cancelledExport = controller.signal.aborted;
      const msg = cancelledExport
        ? "Export cancelled. Your document is unchanged."
        : e instanceof Error && e.name === "TimeoutError"
          ? "Export timed out. Try Browser Print fallback."
          : e instanceof Error
            ? e.message
            : "Export failed. Please try again.";
      notify(
        msg,
        cancelledExport
          ? null
          : { label: "Browser Print", onClick: () => window.print() },
      );
    } finally {
      setBusy(false);
      exportController.current = null;
      setExportStage("");
    }
  }
  function insert(before: string, after = "", fallback = "text") {
    const v = editor.current?.view;
    if (!v) return;
    const { from, to } = v.state.selection.main;
    const selected = v.state.sliceDoc(from, to) || fallback;
    v.dispatch({
      changes: { from, to, insert: before + selected + after },
      selection: {
        anchor: from + before.length,
        head: from + before.length + selected.length,
      },
    });
    v.focus();
  }
  function formatTable() {
    const lines = doc.source.split("\n");
    let found = false;
    let fenced = false;
    const result = lines
      .map((l) => {
        if (/^\s*(```|~~~)/.test(l)) {
          fenced = !fenced;
          return l;
        }
        if (
          !fenced &&
          !l.includes("\\|") &&
          !l.includes("`") &&
          l.trim().startsWith("|")
        ) {
          found = true;
          return (
            "| " +
            l
              .trim()
              .replace(/^\||\|$/g, "")
              .split("|")
              .map((c) => c.trim())
              .join(" | ") +
            " |"
          );
        }
        return l;
      })
      .join("\n");
    if (found) {
      update({ source: result });
      notify("Table spacing normalized. Cell contents preserved.");
    } else
      insert(
        "\n| Heading | Heading |\n| --- | --- |\n| ",
        " | Value |\n",
        "Value",
      );
  }
  function selectTheme(t: string) {
    configure(themeSettings(t));
  }
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "Escape") {
        setModal("");
        setMenu(false);
        setDocMenu("");
        setTitleMenuOpen(false);
        setEditingTitle(false);
        if (focusMode) exitFocus();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === "p" && focusMode) {
        e.preventDefault();
        const order: FocusPaneMode[] = ["editor", "split", "preview"];
        const current = (order.includes(view as FocusPaneMode)
          ? view
          : "editor") as FocusPaneMode;
        const next = order[(order.indexOf(current) + 1) % order.length]!;
        setView(next);
        return;
      }
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal(modal === "commands" ? "" : "commands");
        return;
      }
      if (modal) return;
      const target = e.target as HTMLElement;
      const inEditor =
        !!editor.current?.view?.hasFocus && target.closest(".cm-editor");
      const inField =
        target.closest("input,textarea,select,[contenteditable=true]") &&
        !inEditor;
      if (inField) return;
      if (mod && e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        newDocument();
      }
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        exportMD();
      }
      if (inEditor && mod && e.key.toLowerCase() === "b") {
        e.preventDefault();
        insert("**", "**");
      }
      if (inEditor && mod && e.key.toLowerCase() === "i") {
        e.preventDefault();
        insert("*", "*");
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === "e" && !busy) {
        e.preventDefault();
        void exportFile("pdf");
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });
  function resize(e: React.PointerEvent) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const el = work.current!;
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      setSplit(
        Math.min(
          70,
          Math.max(
            25,
            (innerWidth > 600 && innerWidth < 900
              ? (ev.clientY - r.top) / r.height
              : (ev.clientX - r.left) / r.width) * 100,
          ),
        ),
      );
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  }
  function jump(text: string, anchor: string) {
    suppressScrollSync(scrollLockRef.current, 650);
    setActiveHeadingId(anchor);
    document
      .querySelector(".paper #" + CSS.escape(anchor))
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    const v = editor.current?.view;
    const index = outline.findIndex((h) => h.id === anchor);
    const occurrence = outline
      .slice(0, index)
      .filter((h) => h.text === text).length;
    const matches = [...doc.source.matchAll(/^#{1,6}\s+(.+)$/gm)].filter(
      (m) => m[1].replace(/[*_`]/g, "").trim() === text,
    );
    const pos = matches[occurrence]?.index ?? doc.source.indexOf(text);
    if (v && pos >= 0) {
      v.dispatch({
        selection: { anchor: pos },
        effects: EditorView.scrollIntoView(pos, { y: "center" }),
      });
      v.focus();
    }
  }
  const iconButton = (Icon: typeof Bold, label: string, fn: () => void) => (
    <button className="icon-btn" title={label} aria-label={label} onClick={fn}>
      <Icon size={16} />
    </button>
  );
  const act = (fn: () => void) => () => {
    setModal("");
    fn();
  };
  const commands: StudioCommand[] = [
    {
      id: "new",
      label: "New document",
      detail: "A fresh page for your next idea",
      shortcut: formatShortcut("⌘ ⌥ N", "Ctrl+Alt+N", isApple),
      run: newDocument,
    },
    {
      id: "import",
      label: "Import Markdown, CSS or project ZIP",
      detail: "Bring your files and design along",
      run: act(() => upload.current?.click()),
    },
    {
      id: "copy-md",
      label: "Copy Markdown",
      detail: "Copy raw Markdown source to clipboard",
      run: act(() => void copyText(doc.source, "Markdown copied to clipboard.")),
    },
    {
      id: "copy-html",
      label: "Copy HTML",
      detail: "Copy rendered document HTML to clipboard",
      run: act(() => void copyText(buildStandaloneHtml(), "HTML copied to clipboard.")),
    },
    {
      id: "export-html",
      label: "Export HTML",
      detail: "Standalone styled .html document",
      run: act(exportHTMLFile),
    },
    {
      id: "history",
      label: "Version history",
      detail: "Save a checkpoint or recover earlier work",
      run: () => setModal("history"),
    },
    {
      id: "trash",
      label: "Recently deleted",
      detail: "Recover deleted documents",
      run: () => setModal("trash"),
    },
    {
      id: "rename",
      label: "Rename document",
      detail: doc.name,
      run: () => {
        setRename(doc.name);
        setModal("rename");
      },
    },
    {
      id: "focus",
      label: focusMode ? "Exit focus mode" : "Enter focus mode",
      detail: "An uncluttered place to write",
      run: act(() => {
        if (focusMode) exitFocus();
        else enterFocus();
      }),
    },
    {
      id: "themes",
      label: "Choose a document theme",
      detail: "18 considered styles",
      run: act(() => {
        setFocusMode(false);
        setTab("design");
        setDesignSection("Themes");
      }),
    },
    {
      id: "columns",
      label: "Change page layout",
      detail: "Columns, typography, margins, headers and footers",
      run: act(() => {
        setFocusMode(false);
        setTab("design");
        setDesignSection("Layout");
      }),
    },
    {
      id: "proof",
      label: "Open PDF proof",
      detail: "Verify actual pages before sharing",
      run: act(() => {
        if (!busy) void exportFile("preview");
      }),
    },
    {
      id: "export-md",
      label: "Download Markdown",
      detail: "Unaltered source file",
      shortcut: "⌘ S",
      run: act(exportMD),
    },
    {
      id: "export-pdf",
      label: "Export PDF",
      detail: "Styled, searchable document",
      shortcut: "⌘ ⇧ E",
      run: act(() => {
        if (!busy) void exportFile("pdf");
      }),
    },
    {
      id: "backup",
      label: "Download project backup",
      detail: "Markdown, CSS and design settings in a reusable ZIP",
      run: act(() => {
        if (!busy) void exportFile("source");
      }),
    },
    {
      id: "dark",
      label: dark ? "Switch to light mode" : "Switch to dark mode",
      detail: "Make the workspace comfortable",
      run: act(() => setDark(!dark)),
    },
    ...docs.map((d) => ({
      id: "doc-" + d.id,
      label: d.name,
      detail: "Open document",
      run: act(() => {
        setId(d.id);
        if (isCompact) setSide(false);
      }),
    })),
  ];
  if (!workspace.ready)
    return (
      <div className="workspace-loading" role="status">
        <Leaf size={30} />
        <h1>Opening your studio…</h1>
        <p>Keeping your ideas close.</p>
      </div>
    );
  return (
    <div
      className={
        "app " +
        (side ? "" : "sidebar-hidden") +
        (focusMode ? " focus-mode" : "")
      }
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDrag(true);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        importFiles(e.dataTransfer.files);
      }}
    >
      <div className="print-document">
        <style>
          {documentStyles +
            `@media print{@page{size:${settings.paper} ${settings.orientation};margin:${settings.margin}mm}}`}
        </style>
        <div
          dangerouslySetInnerHTML={{
            __html: presentation
              .replace(/\bid="([^"]+)"/g, 'id="print-$1"')
              .replace(/href="#([^"]+)"/g, 'href="#print-$1"'),
          }}
        />
      </div>
      <input
        ref={upload}
        type="file"
        accept=".md,.markdown,.txt,.css,.studio.json,.zip"
        multiple
        hidden
        onChange={(e) => importFiles(e.target.files)}
      />
      <input
        ref={cssUpload}
        data-testid="css-upload"
        type="file"
        accept=".css"
        hidden
        onChange={(e) => importFiles(e.target.files)}
      />
      {isCompact && side && (
        <button
          className="sidebar-scrim"
          aria-label="Close document drawer"
          onClick={() => setSide(false)}
        />
      )}
      <aside inert={!!modal} className={"sidebar " + (side ? "open" : "")}>
        <div className="brand">
          <button
            className="mobile-side-close"
            aria-label="Close sidebar"
            onClick={() => setSide(false)}
          >
            <X size={16} />
          </button>
          <button
            className="brand-link"
            onClick={() => {
              setHubView((prev) => (prev === "hub" ? "editor" : "hub"));
              if (innerWidth <= 1100) setSide(false);
            }}
            title={hubView === "hub" ? "Return to editor" : "Open Workspace Tools Hub"}
            aria-label="MD Studio home and tools hub"
          >
            <svg
              className="brand-logo-svg"
              viewBox="0 0 32 32"
              width="30"
              height="30"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="8" fill="#14281D" />
              <path
                d="M7.5 22.5V9.5h3.1l5.4 7.4 5.4-7.4h3.1v13h-3.1v-7.9l-4.2 5.7h-2.4l-4.2-5.7v7.9H7.5z"
                fill="#FAF7F1"
              />
              <circle cx="24.5" cy="7.5" r="2.5" fill="#F04E23" />
            </svg>
            <span>
              md<span className="brand-light">studio</span>
              <span className="brand-dot">.</span>
            </span>
            <span className="beta">PRO</span>
          </button>
        </div>
        <div className="workspace-label">
          <span>YOUR WORKSPACE</span>
          <button
            className={`hub-nav-btn ${hubView === "hub" ? "active" : ""}`}
            onClick={() => {
              setHubView((prev) => (prev === "hub" ? "editor" : "hub"));
              if (innerWidth <= 1100) setSide(false);
            }}
            title="Tools Hub & Home"
          >
            <Home size={11} />
            <span>Tools Hub</span>
          </button>
        </div>
        <button className="new-doc" onClick={newDocument}>
          <Plus size={17} /> New document{" "}
          <kbd>{formatShortcut("⌘ ⌥ N", "Ctrl+Alt+N", isApple)}</kbd>
        </button>
        <button className="import-side" onClick={() => upload.current?.click()}>
          <Upload size={16} /> Import .md + .css
        </button>
        <div className="side-tabs">
          <button
            className={sideTab === "Documents" ? "active" : ""}
            onClick={() => setSideTab("Documents")}
          >
            Documents <span>{docs.length}</span>
          </button>
          <button
            className={sideTab === "Outline" ? "active" : ""}
            onClick={() => setSideTab("Outline")}
          >
            Outline
          </button>
        </div>
        {sideTab === "Documents" ? (
          <>
            <div className="search-wrap">
              <Search size={14} />
              <input
                aria-label="Search documents"
                placeholder="Find a document…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <kbd className="search-kbd">
                {formatShortcut("⌘K", "Ctrl+K", isApple)}
              </kbd>
            </div>
            <div className="section-label">
              RECENT{" "}
              <button title="Create document" onClick={newDocument}>
                <Plus size={14} />
              </button>
            </div>
            <div className="document-list">
              {docs
                .filter((d) =>
                  d.name.toLowerCase().includes(query.toLowerCase()),
                )
                .map((d) => (
                  <div
                    key={d.id}
                    className={
                      "document-item " + (d.id === doc.id ? "selected" : "")
                    }
                  >
                    <button
                      className="document-main"
                      onClick={() => {
                        setId(d.id);
                        setHubView("editor");
                        if (innerWidth <= 1100) setSide(false);
                      }}
                    >
                      <FileText size={17} />
                      <span>
                        <b>{d.name}</b>
                        <small>
                          {d.id === doc.id
                            ? "Editing now"
                            : new Date(d.updated).toLocaleDateString(
                                undefined,
                                { month: "short", day: "numeric" },
                              )}
                        </small>
                      </span>
                    </button>
                    <button
                      className="doc-more"
                      aria-label={"Actions for " + d.name}
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        setDocMenuPosition({
                          top: Math.min(r.bottom + 5, innerHeight - 140),
                          left: r.left - 135,
                        });
                        setDocMenu(docMenu === d.id ? "" : d.id);
                      }}
                    >
                      <MoreHorizontal size={16} />
                    </button>
                    {docMenu === d.id && (
                      <>
                        <div
                          className="dismiss"
                          onClick={() => setDocMenu("")}
                        />
                        <div
                          className="dropdown doc-dropdown"
                          style={{
                            position: "fixed",
                            ...docMenuPosition,
                            right: "auto",
                          }}
                        >
                          <button
                            onClick={() => {
                              setId(d.id);
                              setRename(d.name);
                              setModal("rename");
                              setDocMenu("");
                            }}
                          >
                            <Pencil size={14} />
                            Rename
                          </button>
                          <button
                            onClick={() => {
                              const n = {
                                ...d,
                                id: crypto.randomUUID(),
                                name: d.name + " (copy)",
                                updated: Date.now(),
                              };
                              setDocs((ds) => [n, ...ds]);
                              setId(n.id);
                              setDocMenu("");
                              notify("Document duplicated.");
                            }}
                          >
                            <Copy size={14} />
                            Duplicate
                          </button>
                          <button
                            className="danger"
                            onClick={() => {
                              setId(d.id);
                              setModal("delete");
                              setDocMenu("");
                            }}
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              {!docs.filter((d) =>
                d.name.toLowerCase().includes(query.toLowerCase()),
              ).length && <p className="no-results">No matching documents.</p>}
            </div>
          </>
        ) : (
          <div className="outline-list">
            {outline.length ? (
              (() => {
                const visible: Array<{
                  h: (typeof outline)[number];
                  hasChildren: boolean;
                  collapsed: boolean;
                }> = [];
                let skipUntilLevel = 99;
                for (let idx = 0; idx < outline.length; idx++) {
                  const h = outline[idx]!;
                  if (h.level > skipUntilLevel) continue;
                  skipUntilLevel = 99;
                  const next = outline[idx + 1];
                  const hasChildren = Boolean(next && next.level > h.level);
                  const collapsed = collapsedHeadings.includes(h.id);
                  if (hasChildren && collapsed) {
                    skipUntilLevel = h.level;
                  }
                  visible.push({ h, hasChildren, collapsed });
                }
                return visible.map(({ h, hasChildren, collapsed }) => (
                  <div
                    key={h.id}
                    className={
                      "outline-row " +
                      (activeHeadingId === h.id ? "active-heading" : "")
                    }
                    style={{ paddingLeft: 8 + (h.level - 1) * 10 }}
                  >
                    {hasChildren ? (
                      <button
                        type="button"
                        className="outline-caret"
                        aria-label={
                          collapsed ? `Expand ${h.text}` : `Collapse ${h.text}`
                        }
                        onClick={() =>
                          setCollapsedHeadings((prev) =>
                            prev.includes(h.id)
                              ? prev.filter((x) => x !== h.id)
                              : [...prev, h.id],
                          )
                        }
                      >
                        <ChevronRight
                          size={12}
                          className={collapsed ? "" : "rotated"}
                        />
                      </button>
                    ) : (
                      <span className="outline-spacer" />
                    )}
                    <button
                      type="button"
                      className="outline-jump"
                      onClick={() => jump(h.text, h.id)}
                    >
                      <span>H{h.level}</span>
                      <span className="outline-text">{h.text}</span>
                    </button>
                  </div>
                ));
              })()
            ) : (
              <p>Add a heading to start your outline.</p>
            )}
          </div>
        )}
        <div className="sidebar-bottom">
          <div className="workflow-nav">
            <button onClick={() => setModal("history")}>
              <History size={15} />
              Version history
            </button>
            <button onClick={() => setModal("trash")}>
              <Trash2 size={15} />
              Recently deleted
            </button>
          </div>
          <div className="side-bottom-row">
            <button onClick={() => setModal("help")}>
              <HelpCircle size={16} /> Help & shortcuts
            </button>
            {iconButton(
              dark ? Sun : Moon,
              dark ? "Switch to light mode" : "Switch to dark mode",
              () => setDark(!dark),
            )}
          </div>
          <div className="made-with">
            A little less friction. A little more flow. ·{" "}
            <a
              href="https://forgegrowai.com"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "inherit", textDecoration: "none" }}
            >
              ForgeGrow AI
            </a>
          </div>
        </div>
      </aside>
      <main inert={!!modal} className="main">
        {workspace.error && (
          <div className="storage-banner" role="alert">
            <AlertTriangle size={18} />
            <span>
              <b>
                {workspace.status === "temporary"
                  ? "Temporary session"
                  : "Save needs attention"}
              </b>
              {workspace.error}
            </span>
            <div>
              <button onClick={exportMD}>Download .md</button>
              <button onClick={() => void workspace.retry()}>
                Retry saving
              </button>
            </div>
          </div>
        )}
        {focusMode && (
          <FocusBar
            docName={doc.name}
            mode={
              (view === "split" || view === "preview"
                ? view
                : "editor") as FocusPaneMode
            }
            onModeChange={(mode: FocusPaneMode) => {
              setTab("editor");
              setView(mode);
            }}
            onExit={exitFocus}
            isApple={isApple}
          />
        )}
        {busy && (
          <div className="export-progress" role="status">
            <Loader2 className="spin" size={16} />
            <span>{exportStage}</span>
            <button
              disabled={cancelled}
              onClick={() => {
                setCancelled(true);
                exportController.current?.abort();
              }}
            >
              {cancelled ? "Cancelling…" : "Cancel export"}
            </button>
          </div>
        )}
        <header className="studio-header">
          <div className="studio-header-left">
            {iconButton(PanelLeft, "Toggle sidebar", () => setSide(!side))}
            <button
              className={`breadcrumb-root-btn ${hubView === "hub" ? "active" : ""}`}
              onClick={() =>
                setHubView((prev) => (prev === "hub" ? "editor" : "hub"))
              }
              title={
                hubView === "hub"
                  ? "Return to editor"
                  : "Open Workspace Tools Hub"
              }
            >
              Workspace
            </button>
            <ChevronRight size={13} className="breadcrumb-sep" />
            {hubView === "hub" ? (
              <span className="breadcrumb-title">Tools Hub</span>
            ) : (
              <div className="doc-title-group">
                {editingTitle ? (
                  <input
                    className="title-inline-input"
                    aria-label="Document name"
                    autoFocus
                    value={rename}
                    onChange={(e) => setRename(e.target.value)}
                    onBlur={commitInlineRename}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitInlineRename();
                        e.currentTarget.blur();
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancellingRenameRef.current = true;
                        setRename(doc.name);
                        setEditingTitle(false);
                        e.currentTarget.blur();
                      }
                    }}
                    maxLength={120}
                  />
                ) : (
                  <h1
                    className="studio-doc-title"
                    onClick={() => {
                      setRename(doc.name);
                      setEditingTitle(true);
                      setTitleMenuOpen(false);
                    }}
                    title="Click to rename"
                  >
                    {doc.name}
                  </h1>
                )}
                <div className="title-menu-wrap">
                  <button
                    className="title-more"
                    aria-label="Document actions"
                    aria-expanded={titleMenuOpen}
                    onClick={() => setTitleMenuOpen((o) => !o)}
                  >
                    <ChevronDown size={15} />
                  </button>
                  {titleMenuOpen && (
                    <>
                      <div
                        className="dismiss"
                        onClick={() => setTitleMenuOpen(false)}
                      />
                      <div className="dropdown title-actions-menu">
                        <button
                          onClick={() => {
                            setTitleMenuOpen(false);
                            setRename(doc.name);
                            setEditingTitle(true);
                          }}
                        >
                          <Pencil size={14} /> Rename
                        </button>
                        <button
                          onClick={() => {
                            const copy = {
                              ...doc,
                              id: crypto.randomUUID(),
                              name: doc.name + " (copy)",
                              updated: Date.now(),
                            };
                            setDocs((ds) => [copy, ...ds]);
                            setId(copy.id);
                            setTitleMenuOpen(false);
                            notify("Document duplicated.");
                          }}
                        >
                          <Copy size={14} /> Duplicate
                        </button>
                        <button
                          onClick={() => {
                            setTitleMenuOpen(false);
                            setModal("history");
                          }}
                        >
                          <History size={14} /> Version history
                        </button>
                        <div className="dropdown-divider" />
                        <button
                          className="danger"
                          onClick={() => {
                            setTitleMenuOpen(false);
                            setModal("delete");
                          }}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="studio-header-right">
            {hubView === "editor" && (
              <>
                <div className="view-switch">
                  <button
                    title="Editor only"
                    aria-label="Editor"
                    className={
                      tab === "editor" && view === "editor" ? "active" : ""
                    }
                    onClick={() => {
                      setTab("editor");
                      setView("editor");
                    }}
                  >
                    <Code2 size={14} />
                    <span>Editor</span>
                  </button>
                  <button
                    title="Split view"
                    aria-label="Split"
                    className={
                      tab === "editor" && view === "split" ? "active" : ""
                    }
                    onClick={() => {
                      setTab("editor");
                      setView("split");
                    }}
                  >
                    <Columns2 size={14} />
                    <span>Split</span>
                  </button>
                  <button
                    title="Preview only"
                    aria-label="Preview"
                    className={
                      tab === "editor" && view === "preview" ? "active" : ""
                    }
                    onClick={() => {
                      setTab("editor");
                      setView("preview");
                    }}
                  >
                    <Eye size={14} />
                    <span>Preview</span>
                  </button>
                </div>
                <button
                  className={
                    "design-nav-btn " + (tab === "design" ? "active" : "")
                  }
                  onClick={() =>
                    setTab(tab === "design" ? "editor" : "design")
                  }
                >
                  <Palette size={15} />
                  <span>Design</span>
                  <span className="new-badge">{themes.length}</span>
                </button>
                <button
                  className="icon-btn focus-action"
                  aria-label="Enter focus mode"
                  title="Focus mode"
                  onClick={enterFocus}
                >
                  <ScanLine size={16} />
                </button>
                <button
                  className="btn preview-button"
                  onClick={() => exportFile("preview")}
                  disabled={busy}
                >
                  <Eye size={15} /> <span>PDF proof</span>
                </button>
                <div className="export-wrap">
                  <button
                    className="btn primary"
                    disabled={busy}
                    aria-label={busy ? "Preparing export" : "Export document"}
                    title="Export document"
                    aria-expanded={menu}
                    onClick={() => setMenu(!menu)}
                  >
                    {busy ? (
                      <Loader2 size={15} className="spin" />
                    ) : (
                      <Download size={15} />
                    )}
                    <span>{busy ? "Preparing…" : "Export"}</span>
                    <ChevronDown size={13} />
                  </button>
                  {menu && (
                    <>
                      <div
                        className="dismiss"
                        onClick={() => setMenu(false)}
                      />
                      <div className="dropdown export-menu">
                        <div className="menu-heading">MAKE IT SHAREABLE</div>
                        <button onClick={() => exportFile("pdf")}>
                          <FileDown size={18} />
                          <span>
                            <b>PDF document</b>
                            <small>Beautifully designed. Print-ready.</small>
                          </span>
                          <span className="file-tag">PDF</span>
                        </button>
                        <button onClick={exportMD}>
                          <Code2 size={18} />
                          <span>
                            <b>Markdown source</b>
                            <small>Your original, unaltered words.</small>
                          </span>
                          <span className="file-tag">MD</span>
                        </button>
                        <button onClick={exportHTMLFile}>
                          <FileCode size={18} />
                          <span>
                            <b>Standalone HTML</b>
                            <small>Self-contained styled web document.</small>
                          </span>
                          <span className="file-tag">HTML</span>
                        </button>
                        <button onClick={() => exportFile("zip")}>
                          <Package size={18} />
                          <span>
                            <b>Markdown + PDF</b>
                            <small>Plus CSS & reusable design settings.</small>
                          </span>
                          <span className="file-tag">ZIP</span>
                        </button>
                        <button onClick={() => exportFile("source")}>
                          <Code2 size={18} />
                          <span>
                            <b>Markdown + CSS</b>
                            <small>Editable source + design settings.</small>
                          </span>
                          <span className="file-tag">ZIP</span>
                        </button>
                        <button onClick={() => exportFile("preview")}>
                          <Eye size={18} />
                          <span>
                            <b>PDF quality preview</b>
                            <small>Check exact pages before downloading.</small>
                          </span>
                        </button>
                        <div className="dropdown-divider" />
                        <button
                          onClick={() =>
                            void copyText(
                              doc.source,
                              "Markdown copied to clipboard.",
                            )
                          }
                        >
                          <Copy size={16} />
                          Copy Markdown
                        </button>
                        <button
                          onClick={() =>
                            void copyText(
                              buildStandaloneHtml(),
                              "Styled HTML copied to clipboard.",
                            )
                          }
                        >
                          <FileCode size={16} />
                          Copy HTML
                        </button>
                        <button
                          onClick={() => {
                            setMenu(false);
                            window.print();
                          }}
                        >
                          <Printer size={16} />
                          Print from browser
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
            <button
              className="icon-btn quick-command-btn"
              aria-label="Open command palette"
              title={`Quick actions (${formatShortcut("⌘K", "Ctrl+K", isApple)})`}
              onClick={() => setModal("commands")}
            >
              <Search size={16} />
            </button>
            <button
              className="local-first-pill"
              title="Local-first privacy information"
              aria-label="Local-first privacy information"
              onClick={() => setModal("privacy")}
            >
              <ShieldCheck size={14} />
              <span>Local-first</span>
            </button>
          </div>
        </header>
        {hubView === "hub" ? (
          <WorkspaceHome
            docs={docs}
            currentDoc={doc}
            onSelectDoc={(targetId) => {
              setId(targetId);
              setHubView("editor");
            }}
            onNewDoc={() => {
              newDocument();
              setHubView("editor");
            }}
            onImport={() => {
              upload.current?.click();
              setHubView("editor");
            }}
            onOpenEditor={() => setHubView("editor")}
          />
        ) : (
          <>
            <div className="mobile-nav-strip">
              <button
                className={
                  tab === "editor" && view !== "preview" ? "active" : ""
                }
                onClick={() => {
                  setTab("editor");
                  setView("editor");
                }}
              >
                <Code2 size={15} /> Editor
              </button>
              <button
                className={tab === "design" ? "active" : ""}
                onClick={() => setTab("design")}
              >
                <Palette size={15} /> Design
              </button>
              <button
                className={
                  tab === "editor" && view === "preview" ? "active" : ""
                }
                onClick={() => {
                  setTab("editor");
                  setView("preview");
                }}
              >
                <Eye size={15} /> Preview
              </button>
            </div>
        <div
          className={
            "work-area view-" + view + (tab === "design" ? " design-open" : "")
          }
          ref={work}
        >
          {tab === "design" ? (
            <DesignPanel
              settings={settings}
              onChange={configure}
              onTheme={selectTheme}
              dark={dark}
              section={designSection}
              setSection={setDesignSection}
              onImportCSS={() => cssUpload.current?.click()}
              onDownloadCSS={exportCSS}
              onPreview={() => {
                setTab("editor");
                setView("preview");
              }}
            />
          ) : (
            view !== "preview" && (
              <section
                className="editor-panel"
                ref={editorPanel}
                style={
                  {
                    width: view === "editor" ? "100%" : `${split}%`,
                    "--panel-split": `${split}%`,
                  } as React.CSSProperties
                }
              >
                <div className="editor-toolbar">
                  <div>
                    {iconButton(
                      Undo2,
                      "Undo",
                      () => editor.current?.view && undo(editor.current.view),
                    )}
                    {iconButton(
                      Redo2,
                      "Redo",
                      () => editor.current?.view && redo(editor.current.view),
                    )}
                    <i />
                    {iconButton(Bold, "Bold (⌘/Ctrl B)", () =>
                      insert("**", "**"),
                    )}
                    {iconButton(Italic, "Italic (⌘/Ctrl I)", () =>
                      insert("*", "*"),
                    )}
                    {iconButton(Heading, "Heading", () =>
                      insert("\n## ", "", "Heading"),
                    )}
                    <i />
                    {iconButton(Link, "Insert link", () =>
                      insert("[", "](https://example.com)", "Link text"),
                    )}
                    {iconButton(Image, "Insert image", () =>
                      insert(
                        "![",
                        "](https://example.com/image.png)",
                        "Image description",
                      ),
                    )}
                    {iconButton(Code2, "Code block", () =>
                      insert("\n```\n", "\n```\n", "code"),
                    )}
                    <i />
                    {iconButton(List, "Bullet list", () =>
                      insert("\n- ", "", "List item"),
                    )}
                    {iconButton(ListOrdered, "Numbered list", () =>
                      insert("\n1. ", "", "List item"),
                    )}
                    {iconButton(Quote, "Blockquote", () =>
                      insert("\n> ", "", "Quote"),
                    )}
                    {iconButton(Table, "Insert / format table", formatTable)}
                  </div>
                  {iconButton(
                    Search,
                    "Find and replace (⌘/Ctrl F)",
                    () =>
                      editor.current?.view &&
                      openSearchPanel(editor.current.view),
                  )}
                </div>
                <div className="editor-scroll">
                  <CodeMirror
                    key={doc.id}
                    onCreateEditor={(v) => {
                      v.scrollDOM.tabIndex = 0;
                      v.scrollDOM.setAttribute(
                        "aria-label",
                        "Markdown editor scrolling area",
                      );
                      v.scrollDOM.setAttribute("role", "region");
                    }}
                    ref={editor}
                    value={doc.source}
                    height="100%"
                    theme={dark ? "dark" : "light"}
                    extensions={[
                      markdown(),
                      EditorView.lineWrapping,
                      EditorView.domEventHandlers({
                        paste: (event, view) => {
                          const pasted =
                            event.clipboardData?.getData("text/plain") ?? "";
                          const docLen = view.state.doc.length;
                          const selectedLen = view.state.selection.ranges.reduce(
                            (sum, r) => sum + (r.to - r.from),
                            0,
                          );
                          const replacesMost =
                            docLen === 0 || selectedLen >= docLen * 0.8;
                          if (replacesMost && pasted.trim()) {
                            pendingPasteSyncRef.current = "full";
                          } else if (pasted.includes("#")) {
                            pendingPasteSyncRef.current = "partial";
                          }
                        },
                      }),
                      EditorView.editorAttributes.of({
                        "aria-label": "Markdown editing area",
                      }),
                      EditorView.contentAttributes.of({
                        "aria-label": "Markdown editor",
                      }),
                    ]}
                    basicSetup={{
                      foldGutter: false,
                      highlightActiveLine: true,
                      highlightActiveLineGutter: false,
                      autocompletion: false,
                      searchKeymap: true,
                    }}
                    onChange={handleSourceChange}
                  />
                  {!doc.source && (
                    <div className="empty-hint">
                      <span>Your next great idea starts here.</span>
                      <p>
                        Write something, paste your Markdown,
                        <br />
                        or{" "}
                        <button onClick={() => upload.current?.click()}>
                          import a document <ArrowUpRight size={13} />
                        </button>
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )
          )}
          {tab === "editor" && view === "split" && (
            <div
              className="resize-handle"
              role="separator"
              aria-label="Resize editor panels"
              aria-valuenow={Math.round(split)}
              aria-valuemin={25}
              aria-valuemax={70}
              aria-orientation={
                innerWidth > 600 && innerWidth < 900 ? "horizontal" : "vertical"
              }
              tabIndex={0}
              onPointerDown={resize}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setSplit((s) => Math.max(25, s - 2));
                }
                if (e.key === "ArrowRight" || e.key === "ArrowDown")
                  setSplit((s) => Math.min(70, s + 2));
              }}
            >
              <GripVertical size={12} />
            </div>
          )}
          {(view !== "editor" || tab === "design") && (
            <section className="preview-panel">
              <div className="preview-toolbar">
                <button
                  className="theme-selector"
                  onClick={() => {
                    setTab(tab === "design" ? "editor" : "design");
                  }}
                >
                  <span
                    className="theme-swatch"
                    style={{ background: settings.accent }}
                  />
                  <span>{settings.theme}</span>
                  <ChevronDown size={12} />
                </button>
                <span className="paper-spec">
                  {settings.paper} <span>·</span>{" "}
                  {settings.columns === 2
                    ? "2 columns"
                    : `${settings.margin} mm`}
                </span>
                <div className="preview-toolbar-actions">
                  <button
                    type="button"
                    className={"sync-toggle " + (scrollSync ? "active" : "")}
                    aria-pressed={scrollSync}
                    title={
                      scrollSync ? "Scroll sync enabled" : "Enable scroll sync"
                    }
                    onClick={() => setScrollSync((s) => !s)}
                  >
                    <Link2 size={14} />
                    <span>Sync</span>
                  </button>
                  <button
                    className="preview-settings"
                    title="Document settings"
                    onClick={() =>
                      setTab(tab === "design" ? "editor" : "design")
                    }
                  >
                    <Settings2 size={16} />
                  </button>
                </div>
              </div>
              <div
                className="preview-scroll"
                ref={preview}
                tabIndex={0}
                role="region"
                aria-label="Document preview"
              >
                <div
                  className="paper-scale"
                  style={{
                    width: `${(pageWidth * zoom) / 100}px`,
                    zoom: 1,
                  }}
                >
                  <div
                    className="paper"
                    style={{
                      width: pageWidth,
                      minHeight: pageHeight,
                      padding: `${(settings.margin * 96) / 25.4}px`,
                      zoom: zoom / 100,
                    }}
                  >
                    <div className="paper-running-header">
                      {settings.header || (
                        <>
                          <span
                            className="paper-brand-line"
                            style={{ background: settings.accent }}
                          />
                          <span>MADE WITH MD STUDIO</span>
                        </>
                      )}
                    </div>
                    <style>{documentStyles}</style>
                    {doc.source ? (
                      <div
                        dangerouslySetInnerHTML={{
                          __html: presentation,
                        }}
                        onErrorCapture={(e) => {
                          const t = e.target as HTMLImageElement;
                          if (t.tagName === "IMG")
                            setBroken((b) => [
                              ...new Set([
                                ...b,
                                t.getAttribute("src") || "unknown",
                              ]),
                            ]);
                        }}
                      />
                    ) : (
                      <div className="empty-paper">
                        <div>
                          <FileText size={34} />
                        </div>
                        <h2>
                          A fresh page.
                          <br />
                          Endless possibilities.
                        </h2>
                        <p>
                          Your words will come to life here.
                          <br />
                          Start writing, or bring a document along.
                        </p>
                        <button
                          className="btn"
                          onClick={() => upload.current?.click()}
                        >
                          <Upload size={15} /> Import Markdown
                        </button>
                        <small>
                          Drop .md + .css files anywhere to get started
                        </small>
                      </div>
                    )}
                    <div className="paper-footer">
                      <span>
                        {settings.footer || "Crafted with intention."}
                      </span>
                      <span>{settings.numbers ? "MD STUDIO" : ""}</span>
                    </div>
                  </div>
                </div>
                <div className="preview-end">
                  Continuous preview <span>·</span> Export preview shows exact
                  page breaks
                </div>
              </div>
            </section>
          )}
        </div>
        <footer className="statusbar">
          <div className="statusbar-left">
            <span className="save-state">
              <span className="green-dot" />
              {saved
                ? "All changes saved"
                : workspace.status === "temporary"
                  ? "Temporary session"
                  : workspace.status === "error"
                    ? "Not saved"
                    : "Saving…"}
            </span>
            <span className="dot">·</span>
            <span>{words.toLocaleString()} words</span>
            <span className="dot">·</span>
            <span>{reading} min read</span>
            <span className="dot">·</span>
            <span>{doc.source.split("\n").length} lines</span>
            {settings.customCSS && settings.cssEnabled && (
              <>
                <span className="dot">·</span>
                <span>Custom CSS</span>
              </>
            )}
            <button
              className="status-stats-btn"
              onClick={() => setModal("stats")}
            >
              Document statistics <ArrowUpRight size={11} />
            </button>
            <button
              onClick={() => setModal("validation")}
              className={warnings.length ? "warning-status" : "ready-status"}
            >
              {warnings.length ? (
                <AlertTriangle size={12} />
              ) : (
                <CheckCircle2 size={12} />
              )}{" "}
              {warnings.length
                ? `${warnings.length} checks to review`
                : "Basic checks passed"}
            </button>
          </div>
          <div className="statusbar-right">
            <div className="zoom-controls">
              {iconButton(Minus, "Zoom out", () => {
                setFitPreview(false);
                setZoom((z) => Math.max(15, z - 10));
              })}
              <button
                className="zoom-label"
                onClick={() => {
                  setFitPreview(false);
                  setZoom(100);
                }}
                title="Actual size (100%)"
              >
                {zoom}%
              </button>
              {iconButton(Plus, "Zoom in", () => {
                setFitPreview(false);
                setZoom((z) => Math.min(160, z + 10));
              })}
              <i />
              <button
                className={"fit-width " + (fitPreview ? "active" : "")}
                title="Fit to width"
                aria-label="Fit to width"
                aria-pressed={fitPreview}
                onClick={() => setFitPreview(true)}
              >
                <Maximize2 size={13} />
                <span>Fit</span>
              </button>
            </div>
            <button
              aria-label="Help and keyboard shortcuts"
              onClick={() => setModal("help")}
            >
              <Keyboard size={14} />
              <kbd>?</kbd>
            </button>
          </div>
        </footer>
          </>
        )}
      </main>
      {drag && (
        <div
          className="drop-overlay"
          onDragLeave={(e) => {
            if (e.target === e.currentTarget) setDrag(false);
          }}
        >
          <div>
            <Upload size={36} />
            <h2>Bring your ideas along.</h2>
            <p>Drop Markdown and CSS files to add them to your workspace.</p>
            <span>.md · .css · .studio.json</span>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          <span>{toast}</span>
          {toastAction && (
            <button
              className="toast-action"
              onClick={() => {
                const action = toastAction.onClick;
                setToast("");
                setToastAction(null);
                action();
              }}
            >
              {toastAction.label}
            </button>
          )}
          <button
            onClick={() => {
              setToast("");
              setToastAction(null);
            }}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal("")}>
          <section
            className={
              "modal " +
              (modal === "pdf"
                ? "pdf-modal"
                : modal === "history"
                  ? "history-modal"
                  : modal === "commands"
                    ? "commands-modal"
                    : "")
            }
            role="dialog"
            aria-modal="true"
            aria-label={modal === "pdf" ? "PDF export preview" : modal}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-btn"
              onClick={() => setModal("")}
              aria-label="Close dialog"
            >
              <X size={20} />
            </button>
            {modal === "commands" && <CommandPalette commands={commands} />}
            {modal === "history" && (
              <HistoryPanel
                key={doc.id}
                doc={doc}
                record={workspace.records.find((r) => r.id === doc.id)}
                onCheckpoint={() => workspace.checkpoint(doc.id)}
                onRestore={(version) => {
                  workspace.restoreVersion(doc.id, version);
                  setModal("");
                  notify(
                    "Version restored. Your previous work is kept in history.",
                  );
                }}
              />
            )}
            {modal === "trash" && (
              <TrashPanel
                records={workspace.records}
                onRestore={(id) => {
                  workspace.restoreDeleted(id);
                  setId(id);
                  setModal("");
                  notify("Document restored.");
                }}
              />
            )}
            {modal === "rename" && (
              <>
                <div className="modal-icon">
                  <Pencil size={22} />
                </div>
                <h2>A name for your ideas.</h2>
                <p>Keep it short. Make it meaningful.</p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (rename.trim()) {
                      update({ name: rename.trim(), isManuallyRenamed: true });
                      setModal("");
                    }
                  }}
                >
                  <input
                    className="rename-input"
                    aria-label="Document name"
                    autoFocus
                    value={rename}
                    onChange={(e) => setRename(e.target.value)}
                    maxLength={120}
                  />
                  <div className="modal-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setModal("")}
                    >
                      Cancel
                    </button>
                    <button className="btn primary" type="submit">
                      Save name <Check size={15} />
                    </button>
                  </div>
                </form>
              </>
            )}
            {modal === "delete" && (
              <>
                <div className="modal-icon">
                  <Trash2 size={22} />
                </div>
                <h2>Delete this document?</h2>
                <p>
                  “{doc.name}” will be removed from this browser. Download a
                  backup first if you want to keep it.
                </p>
                <div className="modal-actions">
                  <button className="btn" onClick={exportMD}>
                    Download backup
                  </button>
                  <button
                    className="btn danger-btn"
                    onClick={() => {
                      const remaining = docs.filter((d) => d.id !== doc.id);
                      if (!remaining.length) remaining.push(makeDoc());
                      setDocs(remaining);
                      setId(remaining[0].id);
                      setModal("");
                      notify(
                        "Moved to Recently deleted. You can restore it anytime.",
                      );
                    }}
                  >
                    Delete document
                  </button>
                </div>
              </>
            )}
            {modal === "help" && (
              <>
                <div className="modal-icon">
                  <Keyboard size={23} />
                </div>
                <h2>A little less friction.</h2>
                <p>
                  Shortcuts to keep you in your flow. Use ⌘ on Mac or Ctrl on
                  Windows.
                </p>
                <div className="shortcut-list">
                  {[
                    ["Command palette", formatShortcut("⌘ + K", "Ctrl + K", isApple)],
                    ["New document", formatShortcut("⌘ + ⌥ + N", "Ctrl + Alt + N", isApple)],
                    ["Focus preview toggle", formatShortcut("⌘ + ⇧ + P", "Ctrl + Shift + P", isApple)],
                    ["Save Markdown", formatShortcut("⌘ + S", "Ctrl + S", isApple)],
                    ["Export PDF", formatShortcut("⌘ + ⇧ + E", "Ctrl + Shift + E", isApple)],
                    ["Bold", formatShortcut("⌘ + B", "Ctrl + B", isApple)],
                    ["Italic", formatShortcut("⌘ + I", "Ctrl + I", isApple)],
                    ["Find & replace", formatShortcut("⌘ + F", "Ctrl + F", isApple)],
                    ["Undo", formatShortcut("⌘ + Z", "Ctrl + Z", isApple)],
                    ["Redo", formatShortcut("⌘ + ⇧ + Z", "Ctrl + Shift + Z", isApple)],
                  ].map(([a, b]) => (
                    <div key={a}>
                      <span>{a}</span>
                      <kbd>{b}</kbd>
                    </div>
                  ))}
                </div>
                <div className="help-note">
                  Use <code>==highlight==</code> for highlights,{" "}
                  <code>[^1]</code> for footnotes, and{" "}
                  <code>&lt;div class="page-break"&gt;&lt;/div&gt;</code> for a
                  PDF page break.
                </div>
              </>
            )}
            {modal === "privacy" && (
              <>
                <div className="modal-icon">
                  <ShieldCheck size={23} />
                </div>
                <h2>Your ideas stay yours.</h2>
                <p>
                  Editing, Markdown rendering, and document storage happen
                  locally in your browser. No account, analytics, or paid AI
                  services.
                </p>
                <div className="help-note">
                  <b>A note about PDF exports</b>
                  <p>
                    When you export or preview a PDF, the rendered document is
                    sent to this app’s PDF service. It is processed in memory
                    and not saved by the app. Linked images load from their
                    original hosts.
                  </p>
                </div>
                <p>
                  Browser data can be cleared. Download your Markdown regularly
                  to keep a permanent backup.
                </p>
              </>
            )}
            {modal === "stats" && (
              <>
                <div className="modal-icon">
                  <AlignLeft size={23} />
                </div>
                <h2>Your document, at a glance.</h2>
                <p>Small details. The bigger picture.</p>
                <div className="stats-grid">
                  {[
                    [words.toLocaleString(), "Words"],
                    [doc.source.length.toLocaleString(), "Characters"],
                    [reading + " min", "Reading time"],
                    [outline.length, "Headings"],
                    [(html.match(/<table>/g) || []).length, "Tables"],
                    [(html.match(/<img /g) || []).length, "Images"],
                  ].map(([n, l]) => (
                    <div key={l}>
                      <strong>{n}</strong>
                      <span>{l}</span>
                    </div>
                  ))}
                </div>
                <p className="muted">
                  Counts include Markdown source notation. Reading time is
                  estimated at 220 words per minute.
                </p>
              </>
            )}
            {modal === "validation" && (
              <>
                <div className="modal-icon">
                  <ShieldCheck size={23} />
                </div>
                <h2>
                  {warnings.length
                    ? "A final look before sharing."
                    : "The basics look good."}
                </h2>
                <p>
                  Automated checks are a starting point, not a guarantee.
                  Inspect the PDF proof for final layout and readability.
                </p>
                <div className="checklist">
                  {[
                    `${settings.paper} ${settings.orientation} · ${settings.margin} mm margins`,
                    `${settings.columns === 2 ? "Two-column" : "Single-column"} document layout`,
                    "Original Markdown preserved",
                    "Table headers repeat across pages",
                    "Widow and orphan protection enabled",
                    "Unicode fonts and selectable PDF text",
                  ].map((t) => (
                    <div key={t}>
                      <CheckCircle2 size={17} />
                      {t}
                    </div>
                  ))}
                  {warnings.map((w) => (
                    <div key={w} className="warn">
                      <AlertTriangle size={17} />
                      {w}
                    </div>
                  ))}
                </div>
                <div className="help-note">
                  External link availability cannot be verified reliably from
                  the browser. Image loading failures and local heading issues
                  are checked automatically. Always review exact pagination
                  before sharing.
                </div>
                <button
                  className="btn primary full"
                  onClick={() => exportFile("preview")}
                  disabled={busy}
                >
                  {busy ? (
                    <Loader2 className="spin" size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                  Open export quality preview
                </button>
              </>
            )}
            {modal === "pdf" && (
              <>
                <div className="pdf-modal-header">
                  <div>
                    <h2>Ready for the real world.</h2>
                    <p>
                      Exact pagination · {settings.paper} · {settings.theme}
                    </p>
                  </div>
                  <button
                    className="btn primary"
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = pdfUrl;
                      a.download = filename + ".pdf";
                      a.click();
                    }}
                  >
                    <Download size={15} /> Download PDF
                  </button>
                </div>
                <Suspense
                  fallback={
                    <div className="pdf-component-loading">
                      <Loader2 size={20} className="spin" />
                      Opening the PDF reader…
                    </div>
                  }
                >
                  <PDFPreview url={pdfUrl} />
                </Suspense>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <>
    <App />
    <Analytics />
    <SpeedInsights />
  </>,
);
