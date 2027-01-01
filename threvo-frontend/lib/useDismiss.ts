import { useEffect, type RefObject } from "react";

/**
 * Closes a popover on Escape or on a press outside `ref`. A document listener rather than a
 * full-screen backdrop: the header's `backdrop-blur` makes it the containing block for fixed
 * children, so a `fixed inset-0` backdrop inside it only covered the header.
 */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onDismiss: () => void) {
    useEffect(() => {
        if (!open) return;

        const handleOutside = (event: Event) => {
            if (ref.current && !ref.current.contains(event.target as Node)) onDismiss();
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                ref.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
                onDismiss();
            }
        };

        document.addEventListener("pointerdown", handleOutside);
        document.addEventListener("focusin", handleOutside);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("pointerdown", handleOutside);
            document.removeEventListener("focusin", handleOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [ref, open, onDismiss]);
}
