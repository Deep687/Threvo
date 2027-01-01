import type { ReactNode } from "react";

type SectionHeaderProps = {
    title: string;
    lead?: ReactNode;
    action?: ReactNode;
    /** `h1` for a page title, `h2` for a section within one. */
    as?: "h1" | "h2";
};


export default function SectionHeader({ title, lead, action, as: Heading = "h2" }: SectionHeaderProps) {
    return (
        <header className="motion-safe:animate-ink-fast">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <Heading className={`mt-2 font-semibold tracking-tight text-ink ${Heading === "h1" ? "text-3xl leading-tight sm:text-4xl" : "text-2xl leading-tight"}`}>
                        {title}
                    </Heading>
                    {lead && <div className="mt-2 max-w-2xl text-pretty text-muted">{lead}</div>}
                </div>
                {action && <div className="shrink-0">{action}</div>}
            </div>
            <div aria-hidden="true" className="mt-5 border-t border-hairline" />
        </header>
    );
}
