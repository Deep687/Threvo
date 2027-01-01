"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Modal from "./ui/Modal";
import Icon from "./ui/Icon";

const PdfPage = dynamic<{ url: string; initialPage: number; onError: () => void }>(() => import("./PdfPage").catch(() => ({
    default: function Unavailable({ onError }: { onError: () => void }) {
        useEffect(onError, [onError]);
        return null;
    },
})), {
    ssr: false,
    loading: () => <p role="status" className="m-auto text-sm text-muted">Opening PDF…</p>,
});

type Props = {
    workspaceId: number;
    documentId: number;
    filename: string;
    page?: number | null;
    excerpt?: string;
    onClose: () => void;
};

export default function DocumentReader({ workspaceId, documentId, filename, page, excerpt, onClose }: Props) {
    const pdf = Boolean(documentId && (!excerpt || /\.pdf$/i.test(filename)));
    const [failed, setFailed] = useState(false);
    const [reading, setReading] = useState(!pdf);
    const showExcerpt = reading || failed;
    const url = `/api/workspaces/${workspaceId}/documents/${documentId}/preview`;

    return (
        <Modal reader label={filename} onClose={onClose}>
            <div className="flex h-full flex-col">
                <header className="flex shrink-0 items-center gap-3 border-b border-hairline px-4 py-2 sm:px-6">
                    <Icon name="document" className="size-5 shrink-0 text-brand-ink" />
                    <h2 title={filename} className="min-w-0 flex-1 truncate text-sm font-semibold">{filename}</h2>
                    {excerpt && pdf && !failed && (
                        <button className="min-h-11 shrink-0 text-sm font-medium text-brand-ink hover:underline" onClick={() => setReading(!reading)}>
                            {reading ? "View PDF" : "Read excerpt"}
                        </button>
                    )}
                    <button data-initial-focus aria-label={excerpt ? "Back to answer" : "Close document"} onClick={onClose}
                        className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-surface-muted">
                        <Icon name="close" className="size-5" />
                    </button>
                </header>
                {showExcerpt ? (
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-muted p-3 sm:p-8">
                        {failed && <p role="status" className="mb-4 text-center text-sm text-muted">The PDF couldn’t be opened. {excerpt && "Showing the saved excerpt."}</p>}
                        {excerpt && <article className="mx-auto max-w-2xl rounded-sm border border-hairline bg-surface px-6 py-8 shadow-sm sm:p-14">
                            <p className="mb-6 border-b border-hairline pb-4 text-sm text-muted">Source excerpt{page ? ` · Page ${page}` : ""}</p>
                            <blockquote className="text-base leading-8 whitespace-pre-wrap wrap-anywhere">{excerpt}</blockquote>
                        </article>}
                        {failed && <button className="mx-auto mt-4 block min-h-11 text-sm font-medium text-brand-ink" onClick={() => setFailed(false)}>Retry PDF</button>}
                    </div>
                ) : (
                    <PdfPage url={url} initialPage={page ?? 1} onError={() => setFailed(true)} />
                )}
            </div>
        </Modal>
    );
}
