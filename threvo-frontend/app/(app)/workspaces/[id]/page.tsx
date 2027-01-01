import { notFound } from "next/navigation";
import { API_ROUTES } from "@/lib/api";
import { fetchFromBackend } from "@/lib/serverFetch";
import type { ApiResponse, Conversation, Workspace, WorkspaceDocument, WorkspaceMember } from "@/lib/types";
import Alert from "@/components/ui/Alert";
import ChatView from "./chat/ChatView";
import DocumentsPanel from "./DocumentsPanel";
import PeoplePanel, {type PeoplePage} from "./PeoplePanel";
import MembersPanel from "./MembersPanel";
import WorkspaceHeader from "./WorkspaceHeader";

interface PageProps {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ c?: string; view?: string }>;
}

export async function generateMetadata({ params }: PageProps) {
    const { id } = await params;
    const response = await fetchFromBackend<ApiResponse<Workspace>>(API_ROUTES.workspaces.show(id));
    return { title: response?.data.name ?? "Workspace unavailable" };
}

export default async function WorkspacePage({ params, searchParams }: PageProps) {
    const { id } = await params;
    const { c, view } = await searchParams;
    const routes = API_ROUTES.workspaces;
    const thread = !view && typeof c === "string" && /^\d+$/.test(c) ? c : null;
    const needsDocuments = view !== "members" && view !== "settings";
    const workspaceRes = await fetchFromBackend<ApiResponse<Workspace>>(routes.show(id));
    if (!workspaceRes) notFound();
    const workspace = workspaceRes.data;
    const manage = workspace.is_owner || workspace.company_admin;
    const [conversations, conversation, documents, members, people] = await Promise.all([
        fetchFromBackend<ApiResponse<Conversation[]>>(routes.conversations(id)),
        thread ? fetchFromBackend<ApiResponse<Conversation>>(routes.conversation(id, thread)) : null,
        needsDocuments ? fetchFromBackend<ApiResponse<WorkspaceDocument[]>>(routes.documents(id)) : null,
        (view === "members" && !manage) || view === "settings"
            ? fetchFromBackend<ApiResponse<WorkspaceMember[]>>(routes.members(id)) : null,
        view === "members" && manage ? fetchFromBackend<PeoplePage>(routes.people(id)) : null,
    ]);
    const panel = view === "documents" || view === "members" || view === "settings" ? view : null;


    return (
        <ChatView key={`${id}-${panel ?? thread ?? "new"}`}
            workspace={workspace}
            initialConversations={conversations?.data ?? []}
            initialConversation={conversation?.data ?? null}
            initialError={thread && !conversation ? "This chat couldn’t be opened. Choose another chat or start a new one."
                : !conversations ? "Chat history is unavailable. Reload to try again." : ""}
            hasDocuments={Boolean(documents?.data.length)}
            readyCount={documents?.data.filter((doc) => doc.status === "ready").length ?? null}
            panel={panel}
        >
            {panel === "documents" && (documents
                ? <DocumentsPanel workspace={workspace} initialDocuments={documents.data} />
                : <Alert tone="error">Couldn’t load documents. Reload this page to try again.</Alert>)}
            {panel === "members" && (manage
                ? people ? <PeoplePanel initial={people} workspace={workspace} /> : <Alert tone="error">Couldn’t load people. Please try again.</Alert>
                : <MembersPanel members={members?.data ?? null} />)}
            {panel === "settings" && <WorkspaceHeader workspace={workspace} memberCount={members?.data.length ?? null} />}
        </ChatView>
    );
}
