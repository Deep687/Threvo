import { sameOriginJson } from "@/lib/sameOriginJson";
import { API_ROUTES } from "@/lib/api";
import { proxyToBackend } from "@/lib/backendProxy";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;

    return proxyToBackend(API_ROUTES.workspaces.invitations(id), {
        errorLabel: "Workspace Invitations Route",
    });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!/^\d+$/.test(id) || !sameOriginJson(request)) return Response.json({}, { status: 403 });
    const { email } = (await request.json().catch(() => null)) ?? {};
    const body = JSON.stringify({ email });

    return proxyToBackend(API_ROUTES.workspaces.invitations(id), {
        method: "POST",
        body,
        errorLabel: "Workspace Invite Route",
    });
}
