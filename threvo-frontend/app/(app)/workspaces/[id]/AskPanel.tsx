import type { ReactNode } from "react";
import Link from "@/components/AppLink";
import { BrandMark } from "@/components/AppLogo";
import Icon from "@/components/ui/Icon";
import { ButtonLink } from "@/components/ui/Button";
import type { Workspace } from "@/lib/types";

const suggestions = [
    "How many days of leave do I get?",
    "Can I work remotely?",
    "Who approves expense claims?",
    "What’s my notice period?",
];

export default function AskPanel({ workspace, readyCount, hasDocuments, onPick, children }: {
    workspace: Workspace;
    readyCount: number | null;
    hasDocuments: boolean;
    onPick: (question: string) => void;
    children: ReactNode;
}) {
    const documents = `/workspaces/${workspace.id}?view=documents`;
    return (
        <div className="mx-auto my-auto w-full max-w-[46rem] px-4 py-8 sm:px-6">
            <div className="mb-7 text-center">
                <BrandMark className="mx-auto mb-5 size-10 text-brand" />
                <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.045em] sm:text-4xl">
                    {readyCount === null ? "Documents unavailable" : readyCount ? "What would you like to know?"
                        : (workspace.is_owner || workspace.company_admin) && !hasDocuments ? "Upload your first document" : "No policies are ready yet"}
                </h1>
                <p className="mt-3 text-sm text-pretty text-muted sm:text-base">
                    {readyCount === null ? "We couldn’t load your documents. Reload to try again."
                        : readyCount ? <>Answers from <Link className="font-medium text-brand-ink hover:underline" href={documents}>{readyCount} {readyCount === 1 ? "document" : "documents"}</Link> in this workspace.</>
                        : workspace.is_owner || workspace.company_admin ? (hasDocuments ? "Check the document status to see when you can ask questions." : "Start with a handbook or policy your team uses often.")
                        : "Your workspace owner can add policies. Check back when a document is ready."}
                </p>
            </div>
            {readyCount ? (
                <>
                    {children}
                    <ul aria-label="Suggested questions" className="mt-5 grid gap-x-4 gap-y-1 lg:grid-cols-2">
                        {suggestions.map((text) => (
                            <li key={text}>
                                <button onClick={() => onPick(text)} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-control px-3 py-2 motion-safe:transition-colors text-start text-sm text-muted hover:bg-surface-muted hover:text-brand-ink">
                                    {text}<Icon name="arrow" className="size-4 -rotate-45 text-brand-ink" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            ) : (
                <div className="text-center"><ButtonLink href={documents}><Icon name="document" />View documents</ButtonLink></div>
            )}
        </div>
    );
}
