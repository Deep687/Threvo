"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useTransition, type ComponentProps, type ReactNode } from "react";

const Navigation = createContext<((href: string) => void) | null>(null);
export const useAppNavigation = () => useContext(Navigation);

export function ProgressLine({ label }: { label: string }) {
    return <span role="status" className="route-progress pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 bg-brand">
        <span className="sr-only">{label}</span>
    </span>;
}

// Keep pending feedback mounted even when the originating menu closes.
export function AppNavigation({ children }: { children: ReactNode }) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const navigate = useCallback((href: string) => {
        startTransition(() => router.push(href));
    }, [router]);

    return (
        <Navigation.Provider value={navigate}>
            {pending && <ProgressLine label="Opening page…" />}
            {children}
        </Navigation.Provider>
    );
}

export default function AppLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string }) {
    const navigate = useAppNavigation();
    return <Link {...props} href={href} onNavigate={navigate ? (event) => {
        event.preventDefault();
        navigate(href);
    } : undefined} />;
}
