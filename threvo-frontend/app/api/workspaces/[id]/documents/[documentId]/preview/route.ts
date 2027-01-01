import { cookies } from "next/headers";
import { API_ROUTES } from "@/lib/api";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; documentId: string }> }) {
    const { id, documentId } = await params;
    if (!/^\d+$/.test(id) || !/^\d+$/.test(documentId)) return new Response(null, { status: 404 });
    const token = (await cookies()).get("access_token")?.value;
    if (!token) return new Response(null, { status: 401 });

    const file = await fetch(`${API_ROUTES.workspaces.document(id, documentId)}/preview`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: request.signal,
        cache: "no-store",
    });
    if (!file.ok || file.headers.get("content-type")?.split(";")[0] !== "application/pdf") {
        return new Response(null, { status: file.ok ? 404 : file.status });
    }
    return new Response(file.body, { headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="document.pdf"',
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
    } });
}
