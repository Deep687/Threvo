"use client"
import Link from "@/components/AppLink";
import WorkspaceAvatar from "@/components/WorkspaceAvatar";
import Badge from "@/components/ui/Badge";
import Icon from "@/components/ui/Icon";
import { trackPointer } from "@/lib/trackPointer";
import type { Workspace } from "@/lib/types";

export default function WorkspaceCard({ workspace }: { workspace: Workspace }) {
    const created = new Date(workspace.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" });

    return (
        <Link
            href={`/workspaces/${workspace.id}`}
            onPointerMove={trackPointer}
            className="spot-card group flex h-full flex-col overflow-hidden rounded-card border border-hairline bg-surface shadow-card motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 hover:shadow-sheet motion-safe:hover:-translate-y-0.5"
        >

            <div className="flex grow flex-col px-5 pt-4 pb-5">
                <div className="flex items-center justify-between gap-3">
                    <WorkspaceAvatar avatar={workspace.avatar} name={workspace.name} />
                    {workspace.is_owner ? <Badge>Owner</Badge> : <Badge tone="muted">{workspace.company_admin ? "Company admin" : "Employee"}</Badge>}
                </div>

                <h2 className="mt-3 line-clamp-2 font-serif text-xl leading-tight font-semibold text-ink">{workspace.name}</h2>

                <p className="mt-1.5 line-clamp-2 text-sm text-pretty text-muted">
                    {workspace.description || "No description yet."}
                </p>

                <p className="mt-auto flex items-center gap-1.5 pt-5 text-xs text-muted">
                    <Icon name="lock" className="size-3.5" /> Private · Created {created}
                </p>

                <span className="mt-4 inline-flex items-center gap-1.5 self-start text-sm font-medium text-brand-ink">
                    <span className="ink-link">Open workspace</span>
                    <Icon name="arrow" className="size-3.5 motion-safe:transition-transform group-hover:translate-x-0.5" />
                </span>
            </div>
        </Link>
    );
}
