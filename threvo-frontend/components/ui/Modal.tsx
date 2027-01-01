"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** The native modal keeps the page behind a dialog or drawer inert. */
export default function Modal({ children, label, labelledBy, onClose, reader = false, drawer = false }: {
    children: ReactNode;
    label?: string;
    labelledBy?: string;
    onClose: () => void;
    reader?: boolean;
    drawer?: boolean;
}) {
    const ref = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = ref.current!;
        const previous = document.activeElement;
        dialog.showModal();
        dialog.querySelector<HTMLElement>("[data-initial-focus], input:not([type=hidden]):enabled, textarea:enabled, select:enabled")?.focus();
        return () => {
            dialog.close();
            if (previous instanceof HTMLElement) previous.focus();
        };
    }, []);

    return (
        <dialog ref={ref} aria-label={label} aria-labelledby={labelledBy} aria-modal="true"
            className={`fixed bg-surface text-ink shadow-pop backdrop:bg-scrim motion-safe:animate-sheet ${reader
                ? "inset-0 m-auto h-dvh max-h-dvh w-full max-w-none overflow-hidden sm:h-[92dvh] sm:w-[94vw] sm:max-w-[1000px] sm:rounded-2xl"
                : drawer
                ? "inset-y-0 start-0 m-0 h-dvh max-h-dvh w-80 max-w-[90vw]"
                : "m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-2xl"}`}
            onCancel={(event) => { event.preventDefault(); onClose(); }}
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
            onKeyDown={(event) => {
                if (event.key !== "Tab") return;
                const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
                    "button:enabled, input:enabled, textarea:enabled, select:enabled, a[href], [tabindex='0']"
                )).filter((el) => el.tabIndex >= 0 && el.getClientRects().length);
                const first = controls[0], last = controls.at(-1);
                if (first && last && document.activeElement === (event.shiftKey ? first : last)) {
                    event.preventDefault();
                    (event.shiftKey ? last : first).focus();
                }
            }}>
            {children}
        </dialog>
    );
}
