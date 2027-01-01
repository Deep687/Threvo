import { cookies } from 'next/headers'
import { API_ROUTES } from '@/lib/api'

export async function POST(request: Request) {
    if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.startsWith("application/json")) {
        return Response.json({}, { status: 403 })
    }
    const body = await request.json()

    let backendRes: Response
    try {
        backendRes = await fetch(API_ROUTES.auth.login, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(body),
        })
    } catch (err) {
        console.error('[login route] fetch failed:', err)
        return Response.json({ message: 'Could not reach backend' }, { status: 502 })
    }

    const data = await backendRes.json();

    if (!backendRes.ok) {
        return Response.json(data, { status: backendRes.status })
    }

    if (backendRes.status === 202 && data?.data?.mfa_required) {
        return Response.json({ mfa_required: true }, { status: 202, headers: { "Cache-Control": "no-store" } })
    }
    const admin = data?.data?.user?.role === "super_admin"
    const accessToken: string | undefined = data?.data?.access_token;
    const refreshToken: string | undefined = data?.data?.refresh_token;

    if (!accessToken || (!admin && !refreshToken)) {
        console.error('[login route] unexpected response shape')
        return Response.json({ message: 'Login failed: malformed token response' }, { status: 502 })
    }

    const cookieStore = await cookies()
    cookieStore.set(
        'access_token',
        accessToken,
        {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: admin ? 'strict' : 'lax',
            path: '/',
            maxAge: data.data.access_expires_in,
        }
    )

    if (admin) cookieStore.delete('refresh_token')
    else if (refreshToken) cookieStore.set(
        'refresh_token',
        refreshToken,
        {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: data.data.refresh_expires_in,
        }
    )



    return Response.json({ message: data.message, data: data.data.user })
}
