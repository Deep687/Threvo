import { API_ROUTES } from "@/lib/api";
import { fetchFromBackend } from "@/lib/serverFetch";
import type { ApiResponse, Workspace } from "@/lib/types";
import Alert from "@/components/ui/Alert";
import EmptyState from "@/components/ui/EmptyState";
import SectionHeader from "@/components/ui/SectionHeader";
import CreateWorkspaceDialog from "./CreateWorkspaceDialog";
import WorkspaceCard from "./WorkspaceCard";

export const metadata = { title: "Workspaces" };

/**
 * Lists the signed-in user's workspaces. A Server Component calling Laravel directly: the BFF route
 * exists for the browser, which can't read the httpOnly cookie, so proxying here would add a hop and protect nothing.
 */
export default async function WorkspacesPage() {
    const response = await fetchFromBackend<ApiResponse<Workspace[]> & {restricted:boolean}>(
        API_ROUTES.workspaces.base
    );

    if (!response) return <Alert tone="error">Couldn’t load workspaces. Reload the page to try again.</Alert>;
    const workspaces = response.data;
    if (response.restricted) return (
        <EmptyState icon="shield" title="Access restricted">
            You have no active workspaces. Contact your company administrator to request access.
        </EmptyState>
    );

    return (
        <div className="space-y-8">
            <SectionHeader
                as="h1"
                title="Your workspaces"
                lead="Choose a workspace to ask a question or browse its documents."
                action={workspaces.length > 0 ? <CreateWorkspaceDialog /> : undefined}
            />

            {workspaces.length === 0 ? (
                <EmptyState icon="workspace" title="No workspaces yet" action={<CreateWorkspaceDialog />}>
                    Joining a team? Ask the workspace owner for an invitation and open the link in your email.
                </EmptyState>
            ) : (
                <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {workspaces.map((workspace) => (
                        <li key={workspace.id}>
                            <WorkspaceCard workspace={workspace} />
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
