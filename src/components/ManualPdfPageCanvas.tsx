import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { LAB_MANUAL_PDF_URL } from '../data/manualPages';

interface ManualPdfPageCanvasProps {
  initialPage: number;
  highlightRange?: { start: number; end: number };
  compact?: boolean;
  allowFullDownload?: boolean;
}

interface PdfPageProxy {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    transform?: number[];
  }) => { cancel: () => void; promise: Promise<void> };
  cleanup?: () => void;
}

interface PdfDocumentProxy {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageProxy>;
}

let cachedPdfDoc: PdfDocumentProxy | null = null;
let cachedDocPromise: Promise<PdfDocumentProxy> | null = null;

export function preloadManualPdf(): Promise<PdfDocumentProxy> {
  if (cachedPdfDoc) return Promise.resolve(cachedPdfDoc);
  if (!cachedDocPromise) {
    cachedDocPromise = (async () => {
      const resp = await fetch(LAB_MANUAL_PDF_URL);
      if (!resp.ok) {
        throw new Error(`Unable to fetch manual PDF (${resp.status}).`);
      }
      const bytes = new Uint8Array(await resp.arrayBuffer());
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

      const loadingTask = pdfjs.getDocument({ data: bytes });
      const doc = (await loadingTask.promise) as unknown as PdfDocumentProxy;
      cachedPdfDoc = doc;
      return doc;
    })().catch((err) => {
      cachedDocPromise = null;
      cachedPdfDoc = null;
      throw err;
    });
  }
  return cachedDocPromise;
}

export function ManualPdfPageCanvas({
  initialPage,
  highlightRange,
  compact = false,
  allowFullDownload = false,
}: ManualPdfPageCanvasProps) {
  const minPage = highlightRange ? Math.max(1, highlightRange.start) : 1;
  const maxPageLimit = highlightRange ? Math.max(minPage, highlightRange.end) : 49;

  const [numPages, setNumPages] = useState(49);
  const effectiveMaxPage = highlightRange ? Math.min(numPages, maxPageLimit) : numPages;
  const [pageNumber, setPageNumber] = useState(() =>
    Math.min(Math.max(minPage, initialPage), maxPageLimit),
  );
  const [zoom, setZoom] = useState(compact ? 1.05 : 1.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderSeqRef = useRef(0);

  useEffect(() => {
    setPageNumber(Math.min(Math.max(minPage, initialPage), maxPageLimit));
  }, [initialPage, minPage, maxPageLimit]);

  useEffect(() => {
    let cancelled = false;
    const mySeq = ++renderSeqRef.current;
    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    const renderPage = async () => {
      setLoading(true);
      setError(null);
      try {
        const pdf = await preloadManualPdf();
        if (cancelled || renderSeqRef.current !== mySeq) return;

        setNumPages(pdf.numPages);
        const boundedMax = Math.min(pdf.numPages, maxPageLimit);
        const boundedMin = Math.min(boundedMax, minPage);
        const safePage = Math.min(Math.max(boundedMin, pageNumber), boundedMax);

        const page = await pdf.getPage(safePage);
        if (cancelled || renderSeqRef.current !== mySeq) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom });
        const pixelW = Math.max(1, Math.floor(viewport.width * dpr));
        const pixelH = Math.max(1, Math.floor(viewport.height * dpr));

        // Render onto a fresh offscreen canvas so concurrent/cancelled renders never collide on canvasRef
        const offscreen = document.createElement('canvas');
        offscreen.width = pixelW;
        offscreen.height = pixelH;
        const offCtx = offscreen.getContext('2d');
        if (!offCtx) throw new Error('Unable to acquire 2D canvas context for PDF page.');

        offCtx.fillStyle = '#ffffff';
        offCtx.fillRect(0, 0, pixelW, pixelH);

        const transform = dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined;
        activeRenderTask = page.render({
          canvasContext: offCtx,
          viewport,
          transform,
        });
        await activeRenderTask.promise;
        page.cleanup?.();

        if (cancelled || renderSeqRef.current !== mySeq) return;

        const targetCanvas = canvasRef.current;
        if (targetCanvas) {
          targetCanvas.width = pixelW;
          targetCanvas.height = pixelH;
          targetCanvas.style.width = `${Math.floor(viewport.width)}px`;
          targetCanvas.style.height = `${Math.floor(viewport.height)}px`;
          const targetCtx = targetCanvas.getContext('2d');
          targetCtx?.drawImage(offscreen, 0, 0);
        }
      } catch (err) {
        if (!cancelled && renderSeqRef.current === mySeq) {
          const msg = err instanceof Error ? err.message : 'Unable to render PDF manual page.';
          if (!msg.toLowerCase().includes('cancelled')) {
            setError(msg);
          }
        }
      } finally {
        if (!cancelled && renderSeqRef.current === mySeq) {
          setLoading(false);
        }
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      try {
        activeRenderTask?.cancel();
      } catch {
        // ignore cancellation noise
      }
    };
  }, [pageNumber, zoom, minPage, maxPageLimit, retryNonce]);

  const localPage = highlightRange ? pageNumber - minPage + 1 : pageNumber;
  const totalInRange = highlightRange ? Math.max(1, effectiveMaxPage - minPage + 1) : numPages;

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-700 dark:text-slate-200">
          <FileText className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" />
          <span className="font-semibold tabular-nums">
            Page {localPage} / {totalInRange}
          </span>
          {highlightRange && (
            <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
              · Manual p. {pageNumber} (pp. {minPage}–{effectiveMaxPage})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Previous page"
            onClick={() => setPageNumber((p) => Math.max(minPage, p - 1))}
            disabled={pageNumber <= minPage}
            aria-label="Previous PDF page"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Next page"
            onClick={() => setPageNumber((p) => Math.min(effectiveMaxPage, p + 1))}
            disabled={pageNumber >= effectiveMaxPage}
            aria-label="Next PDF page"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out PDF page"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in PDF page"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {allowFullDownload && (
            <a
              href={LAB_MANUAL_PDF_URL}
              download="PCCOER_Engg_Chemistry_Lab_Manual_2026_27.pdf"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="w-3 h-3" />
              <span>PDF</span>
            </a>
          )}
        </div>
      </div>

      <div className="relative overflow-auto lab-scroll bg-slate-100 dark:bg-slate-950 p-4 flex justify-center min-h-[340px]">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100/75 dark:bg-slate-950/75 z-10 text-xs font-mono text-slate-600 dark:text-slate-300 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-700 dark:text-sky-400" />
            <span>Rendering Manual Page {pageNumber}...</span>
          </div>
        )}
        {error ? (
          <div className="self-center text-center space-y-3 p-6">
            <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry Render</span>
              </button>
              {allowFullDownload && (
                <a
                  href={LAB_MANUAL_PDF_URL}
                  download="PCCOER_Engg_Chemistry_Lab_Manual_2026_27.pdf"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Full Manual PDF</span>
                </a>
              )}
            </div>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="shadow-sm border border-slate-300 dark:border-slate-800 bg-white rounded-sm max-w-full h-auto"
          />
        )}
      </div>
    </div>
  );
}
