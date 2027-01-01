"use client"
import { useId, type ReactNode } from "react";
import Modal from "./Modal";
import Icon from "./Icon";

type DialogProps = {
    open: boolean;
    busy?: boolean;
    onClose: () => void;
    title: string;
    description?: ReactNode;
    /** Use a red heading for destructive actions. */
    tone?: "default" | "danger";
    children: ReactNode;
};

/**
 * Modal shell: backdrop, raised panel, Escape and backdrop-click to close, scroll lock, and focus
 * moved in on open and back to the trigger on close.
 */
export default function Dialog({ open, busy = false, onClose, title, description, tone = "default", children }: DialogProps) {
    const titleId = useId();
    if (!open) return null;

    return (
        <Modal labelledBy={titleId} onClose={() => { if (!busy) onClose(); }}>
            <div className="p-5 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h2 id={titleId} className={`text-xl font-semibold tracking-tight ${tone === "danger" ? "text-danger-ink" : "text-ink"}`}>{title}</h2>
                        {description && <div className="mt-1.5 text-sm text-pretty text-muted">{description}</div>}
                    </div>

                    <button
                        type="button"
                        disabled={busy}
                        data-dialog-close
                        onClick={onClose}
                        aria-label="Close"
                        className="-me-2 -mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-control text-muted motion-safe:transition hover:bg-surface-muted hover:text-ink"
                    >
                        <Icon name="close" className="size-4" />
                    </button>
                </div>

                <div className="mt-6">{children}</div>
            </div>
        </Modal>
    );
}
