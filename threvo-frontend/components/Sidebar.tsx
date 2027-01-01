"use client"
import Modal from "./ui/Modal";
import Link from "@/components/AppLink";
import { usePathname } from "next/navigation";
import WorkspaceAvatar from "./WorkspaceAvatar";
import Icon, { type IconName } from "./ui/Icon";
import type { Workspace } from "@/lib/types";

const NAV_ITEMS: { label: string; href: string; icon: IconName }[] = [
    { label: "Workspaces", href: "/workspaces", icon: "workspace" },
    { label: "Account settings", href: "/profile", icon: "user" },
];

type SidebarContentProps = {
    pathname: string;
    workspaces: Workspace[];
    onNavigate?: () => void;
};

/** Active item: brand wash, bold ink, and a bar in the margin, so it doesn't rely on colour alone. */
function itemClass(active: boolean) {
    return `relative flex items-center gap-3 rounded-control px-3 py-2 text-sm motion-safe:transition-colors ${active
        ? "bg-brand/10 font-semibold text-ink before:absolute before:inset-y-1.5 before:-start-3 before:w-[3px] before:rounded-e-sm before:bg-brand"
        : "text-muted hover:bg-surface-muted hover:text-ink"
        }`;
}

function SidebarContent({ pathname, workspaces, onNavigate }: SidebarContentProps) {

    return (
        <div className="flex h-full flex-col">
            <nav aria-label="Main" className="mt-0">
                <ul className="mt-2 flex flex-col gap-0.5">
                    {NAV_ITEMS.map((item) => {
                        const active = pathname === item.href;
                        return (
                            <li key={item.href}>
                                <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={itemClass(active)}>
                                    <Icon name={item.icon} className={`size-4.5 ${active ? "text-brand-ink" : ""}`} />
                                    {item.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <nav aria-label="Your workspaces" className="mt-6">
                <div className="flex items-center justify-between px-3">
                    <p className="eyebrow">Your workspaces</p>
                    <span className="font-mono text-[0.6875rem] text-muted tabular-nums">{String(workspaces.length).padStart(2, "0")}</span>
                </div>

                {workspaces.length === 0 ? (
                    <p className="mt-2 px-3 text-sm text-muted">
                        Ask a workspace owner for an invitation.
                    </p>
                ) : (
                    <ul className="mt-2 flex flex-col gap-0.5">
                        {workspaces.map((workspace) => {
                            const href = `/workspaces/${workspace.id}`;
                            const active = pathname === href;
                            return (
                                <li key={workspace.id}>
                                    <Link href={href} onClick={onNavigate} title={workspace.name} aria-current={active ? "page" : undefined} className={itemClass(active)}>
                                        <WorkspaceAvatar avatar={workspace.avatar} name={workspace.name} size="sm" />
                                        <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
                                        {workspace.is_owner && (
                                            <span className="text-xs text-muted">Owner</span>
                                        )}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}

            </nav>

        </div>
    );
}

type SidebarProps = {
    workspaces: Workspace[];
    mobileOpen?: boolean;
    onClose?: () => void;
};

export default function Sidebar({ workspaces, mobileOpen, onClose }: SidebarProps) {
    const pathname = usePathname();

    return (
        <>
            {/* A full-height panel flush to the left edge, pinned under the masthead. */}
            <aside className="hidden w-68 shrink-0 border-e border-hairline bg-surface md:block">
                <div className="sticky top-15 h-[calc(100dvh-3.75rem)] overflow-y-auto px-4 py-5">
                    <SidebarContent pathname={pathname} workspaces={workspaces} />
                </div>
            </aside>

            {mobileOpen && onClose && (
                <Modal drawer label="Main menu" onClose={onClose}>
                    <div className="flex h-full flex-col">
                    <div className="flex h-15 shrink-0 items-center justify-between border-b border-hairline px-4">
                        <span className="eyebrow">Menu</span>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close menu"
                            className="inline-flex size-9 items-center justify-center rounded-control text-muted motion-safe:transition hover:bg-surface-muted hover:text-ink"
                        >
                            <Icon name="close" className="size-4" />
                        </button>
                    </div>

                    <div className="grow overflow-y-auto px-4 py-5">
                        <SidebarContent pathname={pathname} workspaces={workspaces} onNavigate={onClose} />
                    </div>
                    </div>
                </Modal>
            )}
        </>
    );
}
