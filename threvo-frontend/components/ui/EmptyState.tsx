"use client"
import type { ReactNode } from "react";
import Icon, { type IconName } from "./Icon";

type EmptyStateProps = {
    icon: IconName;
    title: string;
    children: ReactNode;
    action?: ReactNode;
};

export default function EmptyState({ icon, title, children, action }: EmptyStateProps) {
    return (
            <div className="bg-surface-muted/60 flex flex-col items-center overflow-hidden rounded-card border border-hairline px-6 py-12 text-center">
                <span className="inline-flex size-11 items-center justify-center rounded-control border border-control bg-surface text-brand-ink">
                    <Icon name={icon} className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">{title}</h3>
                <div className="mt-1.5 max-w-sm text-sm text-pretty text-muted">{children}</div>
                {action && <div className="mt-6">{action}</div>}
            </div>
    );
}
