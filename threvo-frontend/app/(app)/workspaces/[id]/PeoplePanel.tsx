"use client";

import { useState } from "react";
import type { Workspace } from "@/lib/types";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import UserAvatar from "@/components/ui/UserAvatar";
import InviteMemberDialog from "./InviteMemberDialog";
import PeopleActionDialog from "./PeopleActionDialog";

export type Person = {
    id: number;
    email: string;
    revision: number;
    name?: string;
    role?: "admin" | "owner" | "member";
    removed_at?: string;
    suspended_at?: string;
    expires_at?: string;
    expired?: boolean;
};
type Activity = {
    id: number;
    actor: string | null;
    action: string;
    subject: string;
    reason: string | null;
    created_at: string;
};
export type PeoplePage = {
    items: (Person | Activity)[];
    page: number;
    pages: number;
    total: number;
    active: number;
    pending: number;
    replies: number;
};
const tabs = { members: "Members", invitations: "Invitations", activity: "Activity" };
type Tab = keyof typeof tabs;
const labels: Record<string, string> = {
    promote: "Made company admin",
    demote: "Changed to employee",
    suspend: "Suspended access",
    restore: "Restored access",
    remove: "Removed from workspace",
    invite: "Invited",
    revoke: "Revoked invitation",
    resend: "Resent invitation",
    join: "Joined workspace",
};
const timestamp = (value: string) =>
    new Date(value).toLocaleString("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }) + " UTC";

export default function PeoplePanel({ initial, workspace }: { initial: PeoplePage; workspace: Workspace }) {
    const [data, setData] = useState(initial);
    const [tab, setTab] = useState<Tab>("members");
    const [status, setStatus] = useState("all");
    const [query, setQuery] = useState("");
    const [term, setTerm] = useState("");
    const [target, setTarget] = useState<Person | null>(null);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const base = "/api/workspaces/" + workspace.id;

    async function load(next: Tab, filter = "all", q = "", page = 1, message = "") {
        setBusy(true);
        setNotice(message);
        setError("");
        try {
            const params = new URLSearchParams({ tab: next, status: filter, q, page: String(page) });
            const response = await fetch(base + "/people?" + params, { cache: "no-store" });
            if ([401, 403, 404].includes(response.status)) return window.location.replace("/workspaces");
            if (!response.ok) throw new Error();
            setData(await response.json());
            setTab(next);
            setTerm(q);
            setQuery(q);
            setStatus(filter);
        } catch {
            setError("Couldn’t refresh the list. The previous results are still shown.");
        } finally {
            setBusy(false);
        }
    }

    function saved(message: string, invitations: boolean) {
        setTarget(null);
        if (invitations) void load("invitations", "all", "", 1, message);
        else
            void load(
                tab,
                status,
                term,
                data.items.length === 1 ? Math.max(1, data.page - 1) : data.page,
                message,
            );
    }

    return (
        <section className="space-y-6 text-ink">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">People</h1>
                    <p className="mt-1 text-sm text-muted wrap-anywhere">
                        {workspace.name} · {workspace.is_owner ? "Owner" : "Company admin"}
                    </p>
                </div>
                <InviteMemberDialog
                    workspace={workspace}
                    onInvited={() => saved("Invitation queued.", true)}
                />
            </div>
            <dl className="grid grid-cols-3 divide-x divide-hairline rounded-card border border-hairline bg-surface py-4">
                {(
                    [
                        ["Active members", data.active],
                        ["Pending invites", data.pending],
                        ["AI replies · 30 days", data.replies],
                    ] as const
                ).map(([label, value]) => (
                    <div key={label} className="flex flex-col-reverse justify-end gap-1 px-3 sm:px-6">
                        <dt className="text-xs text-muted sm:text-sm">{label}</dt>
                        <dd className="text-xl font-semibold tabular-nums sm:text-2xl">
                            {value.toLocaleString("en-US")}
                        </dd>
                    </div>
                ))}
            </dl>
            <div
                className="flex gap-5 border-b border-hairline sm:gap-8"
                role="group"
                aria-label="People sections"
            >
                {(Object.keys(tabs) as Tab[]).map((key) => (
                    <button
                        key={key}
                        onClick={() => load(key)}
                        disabled={busy}
                        aria-pressed={tab === key}
                        className="border-b-2 border-transparent pb-3 text-sm font-medium text-muted aria-pressed:border-brand aria-pressed:text-brand-ink hover:text-ink"
                    >
                        {tabs[key]}
                    </button>
                ))}
            </div>
            {tab !== "activity" && (
                <form
                    className="flex flex-wrap gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!busy) void load(tab, status, query.trim());
                    }}
                >
                    <input
                        className="field-frame min-h-11 min-w-0 flex-1 basis-40 rounded-control px-3 text-base"
                        type="search"
                        maxLength={100}
                        aria-label="Search people"
                        placeholder={tab === "members" ? "Name or email" : "Email address"}
                        value={query}
                        disabled={busy}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    <Button type="submit" disabled={busy} variant="secondary">
                        Search
                    </Button>
                    {tab === "members" && (
                        <select
                            className="field-frame min-h-11 rounded-control px-3 text-sm"
                            value={status}
                            aria-label="Filter members"
                            disabled={busy}
                            onChange={(event) => load(tab, event.target.value, term)}
                        >
                            <option value="all">All members</option>
                            <option value="active">Active</option>
                            <option value="admin">Company admins</option>
                            <option value="suspended">Suspended</option>
                            <option value="removed">Removed</option>
                        </select>
                    )}
                    {term && (
                        <Button disabled={busy} variant="ghost" onClick={() => load(tab, status)}>
                            Clear search
                        </Button>
                    )}
                </form>
            )}
            {error && <Alert tone="error">{error}</Alert>}
            {notice && (
                <p role="status" className="text-sm text-success-ink">
                    {notice}
                </p>
            )}
            <div aria-busy={busy} className="overflow-hidden rounded-card border border-hairline bg-surface">
                <ul className="divide-y divide-hairline">
                    {data.items.map((item) => {
                        if ("action" in item)
                            return (
                                <li key={item.id} className="space-y-1 p-4 text-sm wrap-anywhere sm:px-6">
                                    <p>
                                        <strong>{labels[item.action] ?? item.action}</strong> · {item.subject}
                                    </p>
                                    {item.reason && <p>{item.reason}</p>}
                                    <p className="text-xs text-muted">
                                        {item.actor ?? "Former user"} · {timestamp(item.created_at)}
                                    </p>
                                </li>
                            );
                        const owner = !item.expires_at && workspace.owner_id === item.id;
                        const admin = item.role === "admin";
                        const expired = item.expired;
                        const state = item.expires_at
                            ? expired
                                ? "Expired"
                                : "Invited"
                            : item.removed_at
                              ? "Removed"
                              : item.suspended_at
                                ? "Suspended"
                                : "Active";
                        return (
                            <li key={item.id} className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
                                <div className="flex min-w-0 basis-full items-center gap-3 sm:flex-1">
                                    <UserAvatar name={item.name ?? item.email} size="md" />
                                    <div className="min-w-0 text-sm wrap-anywhere">
                                        <p className="font-medium">{item.name ?? item.email}</p>
                                        {item.name && (
                                            <p className="mt-0.5 text-xs text-muted">{item.email}</p>
                                        )}
                                    </div>
                                </div>
                                {!item.expires_at && !item.removed_at && (
                                    <span className="text-xs text-muted">
                                        {owner ? "Owner" : admin ? "Company admin" : "Employee"}
                                    </span>
                                )}
                                <Badge
                                    tone={
                                        state === "Active"
                                            ? "success"
                                            : state === "Suspended" || expired
                                              ? "danger"
                                              : "muted"
                                    }
                                >
                                    {state}
                                </Badge>
                                <div className="ms-auto text-end sm:w-20">
                                    {!owner && (!admin || workspace.is_owner) && (
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            disabled={busy}
                                            aria-label={"Manage " + item.email}
                                            onClick={() => setTarget(item)}
                                        >
                                            Manage
                                        </Button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
                {!data.items.length && (
                    <p className="p-8 text-center text-sm text-muted">
                        {term || status !== "all"
                            ? "No matches. Try another filter."
                            : tab === "activity"
                              ? "No activity yet."
                              : "No pending invitations."}
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-2 border-t border-hairline px-3 py-2 text-xs text-muted sm:px-6">
                    <span>
                        {data.total} total · Page {data.page} of {data.pages}
                    </span>
                    <div className="ms-auto flex">
                        <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => load(tab, status, term, data.page)}
                        >
                            Refresh
                        </Button>
                        {data.pages > 1 && (
                            <>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={busy || data.page <= 1}
                                    onClick={() => load(tab, status, term, data.page - 1)}
                                >
                                    Previous
                                </Button>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={busy || data.page >= data.pages}
                                    onClick={() => load(tab, status, term, data.page + 1)}
                                >
                                    Next
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </div>
            {target && (
                <PeopleActionDialog
                    person={target}
                    workspace={workspace.name}
                    base={base}
                    owner={workspace.is_owner}
                    onClose={() => setTarget(null)}
                    onSaved={saved}
                />
            )}
        </section>
    );
}
