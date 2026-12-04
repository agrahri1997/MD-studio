import { useEffect, useRef, useState } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import workerURL from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  ExternalLink,
  Minus,
  Plus,
  Maximize2,
  FileText,
} from "lucide-react";
import { ForgeSelect } from "./components/ForgeSelect";
import "./pdf-preview.css";
GlobalWorkerOptions.workerSrc = workerURL;
/** Render the actual PDF on every device without relying on a browser PDF plug-in. */
export default function PDFPreview({ url }: { url: string }) {
  const [pdf, setPDF] = useState<PDFDocumentProxy | null>(null),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [zoom, setZoom] = useState(1),
    [width, setWidth] = useState(400),
    [rendered, setRendered] = useState(false);
  const viewport = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setPage(1);
    setPDF(null);
    const task = getDocument({
      url,
      isEvalSupported: false,
      disableAutoFetch: true,
    });
    task.promise
      .then((doc) => {
        if (active) {
          setPDF(doc);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (active) {
          setError(
            "The PDF preview could not be loaded. You can still download your PDF.",
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
      void task.destroy();
    };
  }, [url]);
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setWidth(Math.max(160, el.clientWidth - 36)),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!pdf || !stage.current) return;
    let active = true;
    let cancel: (() => void) | undefined;
    setRendered(false);
    setError("");
    pdf
      .getPage(page)
      .then(async (docPage) => {
        if (!active) return;
        const base = docPage.getViewport({ scale: 1 });
        const scale = Math.min(width / base.width, 1.5) * zoom;
        const vp = docPage.getViewport({ scale });
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(vp.width * dpr);
        canvas.height = Math.ceil(vp.height * dpr);
        canvas.style.width = `${vp.width}px`;
        canvas.style.height = `${vp.height}px`;
        canvas.setAttribute("role", "img");
        canvas.setAttribute(
          "aria-label",
          `PDF page ${page} of ${pdf.numPages}. Download the PDF for selectable text.`,
        );
        stage.current?.replaceChildren(canvas);
        const task = docPage.render({
          canvas,
          viewport: vp,
          transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0],
        });
        cancel = () => task.cancel();
        try {
          await task.promise;
          if (active) setRendered(true);
        } catch (e) {
          if (
            active &&
            !(e instanceof Error && e.name === "RenderingCancelledException")
          )
            setError(
              "This page could not be rendered. Download the PDF to open it in your preferred reader.",
            );
        }
      })
      .catch(() => {
        if (active)
          setError(
            "Could not load this page. Please try another page or download the PDF.",
          );
      });
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, page, width, zoom]);
  function go(n: number) {
    setPage(Math.max(1, Math.min(pdf?.numPages || 1, n)));
    viewport.current?.scrollTo({ top: 0, left: 0 });
  }
  return (
    <div
      className="pdf-reader"
      aria-label="Exact PDF preview"
      onKeyDown={(e) => {
        if (
          e.target instanceof HTMLSelectElement ||
          (e.target instanceof HTMLElement &&
            e.target.getAttribute("role") === "combobox")
        )
          return;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          go(page + 1);
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          go(page - 1);
        }
      }}
    >
      <div className="pdf-reader-toolbar">
        <div className="pdf-page-navigation">
          <button
            title="Previous PDF page"
            aria-label="Previous PDF page"
            disabled={!pdf || page === 1}
            onClick={() => go(page - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <div className="pdf-page-field">
            <span>Page</span>
            <ForgeSelect
              compact
              label="PDF page"
              value={page}
              disabled={!pdf}
              options={Array.from(
                { length: pdf?.numPages || 1 },
                (_, i) => i + 1,
              )}
              onChange={(v) => go(+v)}
            />
            <span>of {pdf?.numPages || "—"}</span>
          </div>
          <button
            title="Next PDF page"
            aria-label="Next PDF page"
            disabled={!pdf || page === (pdf?.numPages || 1)}
            onClick={() => go(page + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="pdf-reader-zoom">
          <button
            aria-label="Zoom PDF out"
            title="Zoom PDF out"
            onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
          >
            <Minus size={15} />
          </button>
          <button
            title="Fit PDF page to width"
            aria-label="Fit PDF page to width"
            onClick={() => setZoom(1)}
          >
            <Maximize2 size={14} />
            <span>{zoom === 1 ? "Fit" : Math.round(zoom * 100) + "%"}</span>
          </button>
          <button
            aria-label="Zoom PDF in"
            title="Zoom PDF in"
            onClick={() => setZoom((z) => Math.min(2.6, z + 0.2))}
          >
            <Plus size={15} />
          </button>
        </div>
      </div>
      <div
        className="pdf-reader-viewport"
        ref={viewport}
        tabIndex={0}
        aria-label="PDF page canvas"
      >
        {(loading || (!rendered && !error)) && (
          <div className="pdf-render-status" role="status">
            <Loader2 size={21} className="spin" />
            <span>
              {loading ? "Opening your document…" : "Rendering page…"}
            </span>
          </div>
        )}
        {error && (
          <div className="pdf-render-error" role="alert">
            <FileText size={28} />
            <p>{error}</p>
            <a href={url} target="_blank" rel="noopener noreferrer">
              Open PDF in a new tab
              <ExternalLink size={14} />
            </a>
          </div>
        )}
        <div
          ref={stage}
          className="pdf-canvas-stage"
          style={{ visibility: error ? "hidden" : "visible" }}
        />
      </div>
      <div className="pdf-reader-footnote">
        <span>Actual exported PDF · Selectable text in the download</span>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open PDF in new tab"
        >
          <ExternalLink size={13} />
          <span>Open in new tab</span>
        </a>
      </div>
    </div>
  );
}
