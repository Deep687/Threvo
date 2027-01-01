"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Link from "@/components/AppLink";
import { useDismiss } from "@/lib/useDismiss";
import UserAvatar from "./ui/UserAvatar";
import Icon, { type IconName } from "./ui/Icon";

type User = {
    name: string;
    email: string;
    avatar?: string;
};

const ITEMS: { label: string; href: string; icon: IconName }[] = [
    { label: "Workspaces", href: "/workspaces", icon: "workspace" },
    { label: "Account settings", href: "/profile", icon: "user" },
];

export default function NavUserMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const startAtEnd = useRef(false);
    const close = useCallback(() => setOpen(false), []);
    useDismiss(root, open, close);

    function focusItem(index: number) {
        const items = root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
        if (items?.length) items[(index + items.length) % items.length].focus();
    }

    useEffect(() => {
        if (open) focusItem(startAtEnd.current ? -1 : 0);
    }, [open]);

    function navigate(event: KeyboardEvent<HTMLDivElement>) {
        const items = Array.from(event.currentTarget.querySelectorAll('[role="menuitem"]'));
        const index = items.findIndex((item) => item === document.activeElement);
        switch (event.key) {
            case "ArrowDown": focusItem(index + 1); break;
            case "ArrowUp": focusItem(index - 1); break;
            case "Home": focusItem(0); break;
            case "End": focusItem(-1); break;
            case " ": (event.target as HTMLElement).click(); break;
            case "Tab":
                trigger.current?.focus();
                close();
                return;
            default: return;
        }
        event.preventDefault();
    }

    const item = "flex min-h-11 items-center gap-3 rounded-control px-3 text-sm text-muted hover:bg-surface-muted hover:text-ink focus-visible:bg-surface-muted focus-visible:text-ink focus-visible:-outline-offset-2";

    return (
        <div ref={root} className="relative">
            <button
                type="button"
                ref={trigger}
                onClick={() => {
                    startAtEnd.current = false;
                    setOpen(!open);
                }}
                onKeyDown={(event) => {
                    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                    event.preventDefault();
                    startAtEnd.current = event.key === "ArrowUp";
                    setOpen(true);
                }}
                className="flex min-h-11 items-center gap-2 rounded-control py-1 ps-1 pe-2 motion-safe:transition hover:bg-surface-muted"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-controls={open ? id : undefined}
                aria-expanded={open}
            >
                <UserAvatar name={user.name} avatar={user.avatar} size="sm" />
                <span className="hidden max-w-32 truncate text-sm font-medium text-ink sm:block">{user.name}</span>
                <Icon name="chevron" className={`size-4 text-muted motion-safe:transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <div className="absolute end-0 top-full z-50 mt-2 max-h-[calc(100dvh-6rem)] w-64 max-w-[calc(100vw-2rem)] origin-top-right overflow-auto rounded-card border border-hairline bg-surface p-1.5 shadow-pop motion-safe:animate-sheet">
                    <div className="mb-1 border-b border-hairline px-3 py-3">
                        <p className="truncate font-semibold text-ink">{user.name}</p>
                        <p className="truncate text-sm text-muted">{user.email}</p>
                    </div>
                    <div id={id} role="menu" aria-label="Account" onKeyDown={navigate}>
                        {ITEMS.map((entry) => (
                            <Link key={entry.href} role="menuitem" tabIndex={-1} href={entry.href} onClick={close} className={item}>
                                <Icon name={entry.icon} className="size-4" />
                                {entry.label}
                            </Link>
                        ))}
                        <div role="separator" className="my-1 border-t border-hairline" />
                        <button type="button" role="menuitem" tabIndex={-1}
                            onClick={() => { close(); onLogout(); }}
                            className={`${item} w-full text-start`}>
                            <Icon name="logout" className="size-4" />
                            Log out
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
