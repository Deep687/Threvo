import { API_ROUTES } from "@/lib/api";
import { proxyToBackend } from "@/lib/backendProxy";
import { sameOriginJson } from "@/lib/sameOriginJson";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
    const { id } = await params;
    if (!/^\d+$/.test(id)) return new Response(null, { status: 404 });
    const url = new URL(API_ROUTES.workspaces.people(id));
    const input = new URL(request.url).searchParams;
    for (const key of ["tab", "status", "page", "q"]) {
        if (input.has(key)) url.searchParams.set(key, input.get(key)!);
    }
    const response = await proxyToBackend(url.href);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
}

export async function PATCH(request: Request, { params }: Context) {
    const { id } = await params;
    if (!/^\d+$/.test(id) || !sameOriginJson(request)) return Response.json({}, { status: 403 });
    const { id: target, revision, action, reason } = (await request.json().catch(() => null)) ?? {};
    return proxyToBackend(API_ROUTES.workspaces.people(id), {
        method: "PATCH",
        body: JSON.stringify({ id: target, revision, action, reason }),
    });
}
