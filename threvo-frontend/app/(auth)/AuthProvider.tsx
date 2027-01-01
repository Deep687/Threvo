"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAppSelector } from "@/lib/hooks";
import { useRefreshUser } from "@/lib/useRefreshUser";
import AuthListener from "@/components/AuthListener";

// Unverified users get redirected here; also exempt from the check below.
const VERIFICATION_PAGE = "/verify-email";

export default function AuthProvider({
    children, hasSession,
}: {
    hasSession: boolean;
    children: ReactNode;
}) {
    const router = useRouter();
    const pathname = usePathname();
    const user = useAppSelector((state) => state.user.data);
    const refreshUser = useRefreshUser();

    // Retry in the browser only if the server could not resolve the session.
    useEffect(() => {
        if (!hasSession) void refreshUser();
    }, [refreshUser, hasSession]);

    // Recheck visible tabs after revocation. Navigation lets the proxy renew expired sessions.
    useEffect(() => {
        if (!user || pathname === "/login" || pathname === "/signup") return;
        const controller = new AbortController();
        let checking = false;
        const check = async () => {
            if (checking || document.hidden) return;
            checking = true;
            try {
                const response = await fetch("/api/auth/me", { cache: "no-store", signal: controller.signal });
                if (response.status === 401 && !controller.signal.aborted) window.location.reload();
            } catch {
                // Connectivity errors do not establish that access was revoked.
            } finally {
                checking = false;
            }
        };
        const timer = window.setInterval(check, 60000);
        document.addEventListener("visibilitychange", check);
        window.addEventListener("pageshow", check);
        return () => {
            controller.abort();
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", check);
            window.removeEventListener("pageshow", check);
        };
    }, [user, pathname]);

    // Redirect if unverified, on user load or route change.
    useEffect(() => {
        const isUnverified = user && !user.email_verified_at;

        if (isUnverified && pathname !== VERIFICATION_PAGE && pathname !== "/admin/setup") {
            router.replace(VERIFICATION_PAGE);
        }
    }, [user, pathname, router]);

    return (
        <>
            <AuthListener />
            {children}
        </>
    );
}