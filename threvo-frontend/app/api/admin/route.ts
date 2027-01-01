import { cookies } from "next/headers";
import { API_ROUTES } from "@/lib/api";

async function forward(path: string, body?: string) {
    const token = (await cookies()).get("access_token")?.value;
    if (!token) return Response.json({}, { status: 401 });
    try {
        const response = await fetch(API_ROUTES.admin + path, {
            cache: "no-store", method: body ? "PATCH" : "GET", body,
            headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
        });
        if (!response.ok) return Response.json({}, { status: response.status });
        return Response.json(await response.json(), { headers: { "Cache-Control": "private, no-store" } });
    } catch {
        return Response.json({}, { status: 502 });
    }
}

export function GET(request: Request) {
    const input = new URL(request.url).searchParams;
    const query = new URLSearchParams();
    for (const key of ["tab", "q", "page"]) if (input.has(key)) query.set(key, input.get(key)!);
    return forward("?" + query.toString());
}

export async function PATCH(request: Request) {
    const origin = request.headers.get("origin");
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host") ||
        (request.headers.has("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin") ||
        !request.headers.get("content-type")?.startsWith("application/json")) {
        return Response.json({}, { status: 403 });
    }
    const { type, id, suspended, reason } = await request.json().catch(() => null) ?? {};
    if (!["users", "workspaces"].includes(type) || !Number.isSafeInteger(id) || id < 1 || typeof suspended !== "boolean" || typeof reason !== "string") {
        return Response.json({}, { status: 422 });
    }
    return forward(`/${type}/${id}`, JSON.stringify({ suspended, reason }));
}
