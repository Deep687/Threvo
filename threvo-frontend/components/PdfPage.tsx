"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import Icon from "./ui/Icon";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();

const control = "grid size-11 place-items-center rounded-lg hover:bg-surface-muted disabled:opacity-30";
const loading = <p role="status" className="p-8 text-center text-sm text-muted">Opening page…</p>;

export default function PdfPage({ url, initialPage, onError }: { url: string; initialPage: number; onError: () => void }) {
    const [page, setPage] = useState(initialPage);
    const [count, setCount] = useState(0);
    const [width, setWidth] = useState(0);
    const [zoom, setZoom] = useState(100);
    const viewport = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = viewport.current!;
        const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    function go(next: number) {
        if (next < 1 || next > count) return;
        viewport.current?.scrollTo(0, 0);
        setPage(next);
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col" onKeyDown={(event) => {
            if (event.key === "PageDown" || event.key === "PageUp") {
                event.preventDefault();
                go(page + (event.key === "PageDown" ? 1 : -1));
            }
        }}>
            <div className="flex shrink-0 items-center justify-center gap-1 border-b border-hairline py-1 text-sm tabular-nums sm:gap-3">
                <button className={control} disabled={page <= 1} aria-label="Previous page" onClick={() => go(page - 1)}><Icon name="chevron" className="size-4 rotate-90" /></button>
                <span aria-live="polite">Page {page} of {count || "…"}</span>
                <button className={control} disabled={page >= count} aria-label="Next page" onClick={() => go(page + 1)}><Icon name="chevron" className="size-4 -rotate-90" /></button>
                <span className="mx-1 h-5 border-s border-hairline" />
                <button className={control} disabled={zoom <= 75} aria-label="Zoom out" onClick={() => setZoom(zoom - 25)}>−</button>
                <button className="min-h-11 min-w-11 hover:text-brand-ink" aria-label="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
                <button className={control} disabled={zoom >= 250} aria-label="Zoom in" onClick={() => setZoom(zoom + 25)}><Icon name="plus" className="size-4" /></button>
            </div>
            <div ref={viewport} tabIndex={0} role="region" aria-label="PDF page" className="min-h-0 flex-1 overflow-auto overscroll-contain bg-surface-muted p-2 sm:p-6">
                <Document file={url} loading={loading} onLoadError={onError} onSourceError={onError}
                    onPassword={onError} onLoadSuccess={({ numPages }) => {
                        if (initialPage < 1 || initialPage > numPages) return onError();
                        setCount(numPages);
                    }}>
                    {width > 0 && count > 0 && (
                        <Page pageNumber={page} width={Math.round(Math.min(width, 800) * zoom / 100)}
                            className="mx-auto w-fit text-black shadow-lg ring-1 ring-black/10"
                            devicePixelRatio={Math.min(window.devicePixelRatio, 2)}
                            renderAnnotationLayer={false} onLoadError={onError} onRenderError={onError} loading={loading} />
                    )}
                </Document>
            </div>
        </div>
    );
}
