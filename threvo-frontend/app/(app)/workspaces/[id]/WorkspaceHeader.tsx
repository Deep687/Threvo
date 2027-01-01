import WorkspaceAvatar from "@/components/WorkspaceAvatar";
import Badge from "@/components/ui/Badge";
import type { Workspace } from "@/lib/types";
import DeleteWorkspaceDialog from "./DeleteWorkspaceDialog";
import EditWorkspaceDialog from "./EditWorkspaceDialog";

type WorkspaceHeaderProps = {
    workspace: Workspace;
    /** `null` when the members request failed — the count is then unknown, not zero. */
    memberCount: number | null;
};

/**
 * The workspace's title page. The date uses an explicit locale because this renders on the server,
 * where `undefined` would pick up the host's locale.
 */
export default function WorkspaceHeader({ workspace, memberCount }: WorkspaceHeaderProps) {
    const created = new Date(workspace.created_at).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
    });

    const meta = [
        memberCount !== null ? `${memberCount} ${memberCount === 1 ? "member" : "members"}` : null,
        `Created ${created}`,
    ].filter(Boolean);

    return (
        <section className="rounded-card border border-hairline p-5 sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
                <WorkspaceAvatar avatar={workspace.avatar} name={workspace.name} />
                <h1 className="min-w-0 text-2xl font-semibold tracking-tight wrap-anywhere">{workspace.name}</h1>
                {workspace.is_owner ? <Badge>Owner</Badge> : <Badge tone="muted">{workspace.company_admin ? "Company admin" : "Employee"}</Badge>}
                {workspace.is_owner && (
                    <div className="ms-auto flex items-center gap-2">
                        <EditWorkspaceDialog workspace={workspace} />

                    </div>
                )}
            </div>
            {workspace.description && <p className="mt-4 text-sm text-muted wrap-anywhere">{workspace.description}</p>}
            <p className="mt-2 text-xs text-muted">{meta.join(" · ")} · Private to members</p>
            {workspace.is_owner && (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
                    <div>
                        <h2 className="font-semibold">Delete workspace</h2>
                        <p className="mt-1 text-sm text-muted">Permanently remove this workspace and its documents.</p>
                    </div>
                    <DeleteWorkspaceDialog workspace={workspace} />
                </div>
            )}
        </section>
    );
}
