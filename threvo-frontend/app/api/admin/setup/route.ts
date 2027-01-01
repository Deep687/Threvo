import { cookies } from "next/headers";
import { API_ROUTES } from "@/lib/api";
import { sameOriginJson } from "@/lib/sameOriginJson";

const cookieName = "threvo_admin_setup";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

function reply(body: object, status = 200) {
    return Response.json(body, { status, headers });
}

export async function POST(request: Request) {
    if (!sameOriginJson(request)) return reply({}, 403);
    const origin = new URL(request.headers.get("origin")!);
    const secure = origin.protocol === "https:";
    if (
        !secure &&
        !(origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
    ) {
        return reply({}, 403);
    }
    const { action, invitation, name, email, password, password_confirmation, otp } =
        (await request.json().catch(() => null)) ?? {};
    if (!["activate", "resume", "pair", "complete"].includes(action)) return reply({}, 400);
    const jar = await cookies();
    const token = action === "activate" ? invitation : jar.get(cookieName)?.value;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return reply({}, 410);

    const options = { httpOnly: true, sameSite: "strict" as const, secure, path: "/api/admin/setup" };
    try {
        const response = await fetch(API_ROUTES.adminSetup + "/" + action, {
            method: "POST",
            redirect: "error",
            cache: "no-store",
            headers: {
                Authorization: "Bearer " + token,
                Accept: "application/json",
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ name, email, password, password_confirmation, otp }),
        });
        if (response.status === 422) {
            const { errors } = await response.json();
            return reply({ errors }, 422);
        }
        if (!response.ok) return reply({}, response.status);
        if (action === "complete") {
            jar.set(cookieName, "", { ...options, maxAge: 0 });
            return reply({ complete: true });
        }
        const data = await response.json();
        if (action === "activate") {
            jar.set(cookieName, data.session, { ...options, maxAge: 900 });
        }
        if (action === "pair") return reply({ secret: data.secret });
        return reply({ email: data.email, expires_at: data.expires_at });
    } catch {
        return reply({}, 502);
    }
}
