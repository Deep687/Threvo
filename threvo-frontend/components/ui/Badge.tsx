import type { ReactNode } from "react";

const TONES = {
    brand: "border-brand/45 text-brand-ink",
    accent: "border-accent/60 text-accent-ink",
    muted: "border-control/50 text-muted",
    success: "border-success-ink/45 text-success-ink",
    danger: "border-danger/45 text-danger-ink",
};

export default function Badge({ tone = "brand", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
    return (
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>
            {children}
        </span>
    );
}
