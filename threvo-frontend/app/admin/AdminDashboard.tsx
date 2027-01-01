"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import AppLogo from "@/components/AppLogo";
import AppearanceMenu from "@/components/AppearanceControls";
import Dialog from "@/components/ui/Dialog";
import TextField from "@/components/ui/TextField";
import Alert from "@/components/ui/Alert";
import Icon from "@/components/ui/Icon";
import Badge from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { broadcastLogout } from "@/lib/authChannel";

const tabs = { users: "Users", workspaces: "Workspaces", audit: "Audit log" };
type Tab = keyof typeof tabs;
type Entry = {
    id: number; name: string; suspended_at?: string | null; email?: string; role?: string;
    owner?: { email: string }; members_count?: number; email_verified_at?: string | null;
    action?: string; actor?: string; actor_id?: number; target_id?: number; target_type?: string;
    reason?: string; created_at: string;
};
export type Overview = {
    tab: Tab; items: Entry[]; page: number; pages: number; total: number; expires_at: string;
    summary: { users: number; suspended: number; workspaces: number; paused: number;
        replies: number; input: number; output: number; cost: number | null };
};
const format = (n: number) => n.toLocaleString("en-US");
const date = (iso: string) => new Date(iso).toLocaleString("en-GB", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
}) + " UTC";
const actions: Record<string, string> = {
    admin_login: "Admin logged in", admin_enrolled: "Admin enrolled", credentials_rotated: "Credentials rotated",
    mfa_failed: "Verification failed", suspended: "Access suspended", restored: "Access restored",
};
async function logout() {
    try {
        await fetch("/api/auth/logout", { method: "POST" });
    } finally {
        broadcastLogout();
        window.location.replace("/login");
    }
}

export default function AdminDashboard({ initial, email }: { initial: Overview; email: string }) {
    const [data, setData] = useState(initial);
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [target, setTarget] = useState<Entry | null>(null);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [dialogError, setDialogError] = useState("");
    const pending = useRef(false);
    const { tab, page, pages, summary } = data;
    const isAudit = tab === "audit";
    const isUser = tab === "users";
    const restoring = Boolean(target?.suspended_at);
    const verb = restoring ? "Restore" : "Suspend";
    const kind = isUser ? "user" : "workspace";

    useEffect(() => {
        const expiry = new Date(initial.expires_at).getTime();
        const check = () => { if (Date.now() >= expiry) window.location.replace("/login"); };
        const timer = window.setTimeout(check, Math.max(0, expiry - Date.now()) + 100);
        window.addEventListener("focus", check);
        return () => { window.clearTimeout(timer); window.removeEventListener("focus", check); };
    }, [initial.expires_at]);

    async function load(nextTab: Tab, nextPage = 1, term = "") {
        setBusy(true);
        setError("");
        try {
            const params = new URLSearchParams({ tab: nextTab, page: String(nextPage), q: term });
            const response = await fetch("/api/admin?" + params, { cache: "no-store" });
            if ([401,403].includes(response.status)) return window.location.replace("/login");
            if (!response.ok) throw new Error();
            setData(await response.json());
            setQuery(term);
            setSearch(term);
        } catch {
            setError("Couldn’t update this list. The last loaded results are still shown. Try refreshing.");
        } finally {
            setBusy(false);
        }
    }

    async function save(event: FormEvent) {
        event.preventDefault();
        if (!target || pending.current) return;
        if (reason.trim().length < 5) return setDialogError("Enter a reason of at least five characters.");
        pending.current = true;
        setSaving(true);
        setDialogError("");
        try {
            const response = await fetch("/api/admin", {
                method: "PATCH", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: tab, id: target.id, suspended: !restoring, reason: reason.trim() }),
            });
            if (response.status === 401) return window.location.replace("/login");
            if (response.status === 409) {
                setTarget(null);
                setNotice("Access had already changed. The list has been refreshed.");
            } else {
                if (!response.ok) throw new Error();
                setTarget(null);
                setNotice(`Access ${restoring ? "restored" : "suspended"} for ${target.email ?? target.name}.`);
            }
            await load(tab, page, query);
        } catch {
            setDialogError("Couldn’t confirm the change. Refresh the list to check access before retrying.");
        } finally {
            pending.current = false;
            setSaving(false);
        }
    }

    const metrics = [
        ["Users", format(summary.users), `${format(summary.suspended)} suspended`],
        ["Workspaces", format(summary.workspaces), `${format(summary.paused)} suspended`],
        ["AI replies", format(summary.replies), "Last 30 days"],
        ["Recorded tokens", format(summary.input + summary.output), `${format(summary.input)} input · ${format(summary.output)} output`],
    ];

    return (
        <div className="min-h-dvh bg-surface-muted/45 text-ink">
            <header className="border-b border-hairline bg-surface">
                <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-8">
                    <AppLogo href="/admin" />
                    <span className="hidden sm:block"><Badge>Super admin</Badge></span>
                    <span className="ms-auto hidden truncate text-sm text-muted md:block">{email}</span>
                    <div className="ms-auto md:ms-0"><AppearanceMenu /></div>
                    <Button variant="secondary" onClick={logout}>Log out</Button>
                </div>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-7 sm:px-8 sm:py-11">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Platform overview</h1>
                    <span className="flex items-center gap-2 text-xs text-muted"><Icon name="shield" className="size-4 text-success-ink" />Session ends {date(data.expires_at)}</span>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-y-6 rounded-2xl border border-hairline bg-surface py-6 md:grid-cols-4">
                    {metrics.map(([label,value,note]) => <div key={label} className="min-w-0 border-hairline px-4 even:border-s sm:px-6 md:not-first:border-s">
                        <p className="text-sm font-medium text-muted">{label}</p>
                        <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums wrap-anywhere sm:text-3xl">{value}</p>
                        <p className="mt-1 text-xs text-muted">{note}</p>
                    </div>)}
                </div>
                <p className="mt-3 text-xs leading-5 text-muted">
                    {summary.cost === null ? "Set token rates to estimate costs." : `Estimated chat cost over 30 days · $${summary.cost.toFixed(4)} USD.`}
                    {" "}Usage covers saved replies and excludes embeddings, query rewrites and deleted chats.
                </p>
                <div className="mt-8 flex gap-5 border-b border-hairline sm:gap-8" role="group" aria-label="Platform sections">
                    {(Object.keys(tabs) as Tab[]).map(key =>
                        <button key={key} disabled={busy} aria-pressed={key === tab} onClick={() => { setNotice(""); void load(key); }}
                            className="min-h-12 border-b-2 border-transparent text-sm font-medium text-muted hover:text-ink aria-pressed:border-brand aria-pressed:text-brand-ink">
                            {tabs[key]}
                        </button>)}
                </div>
                <div className="my-5 flex flex-wrap items-center justify-between gap-3">
                    {!isAudit ? <form role="search" className="flex min-w-0 flex-1 gap-2" onSubmit={e => {
                        e.preventDefault(); if (!busy) { setNotice(""); void load(tab, 1, search.trim()); }
                    }}>
                        <input aria-label={`Search ${tabs[tab]}`} placeholder={isUser ? "Name or email" : "Workspace name"}
                            value={search} type="search" maxLength={100} onChange={e => setSearch(e.target.value)} disabled={busy}
                            className="field-frame min-h-11 w-full min-w-0 max-w-sm rounded-control bg-surface px-3 text-base sm:text-sm" />
                        <Button type="submit" variant="secondary" disabled={busy}>Search</Button>
                    </form> : <p className="text-sm text-muted">Recent platform events · UTC</p>}
                    <Button variant="ghost" size="sm" loading={busy} onClick={() => { setNotice(""); void load(tab,page,query); }}>Refresh</Button>
                </div>
                {query && <button className="mb-4 text-sm text-brand-ink hover:underline" disabled={busy} onClick={() => load(tab)}>Clear search for “{query}”</button>}
                {error && <Alert tone="error">{error}</Alert>}
                {notice && <div role="status" className="mb-4"><Alert tone="success">{notice}</Alert></div>}
                <section aria-label={tabs[tab]} aria-busy={busy} className="overflow-hidden rounded-2xl border border-hairline bg-surface">
                    <ul className="divide-y divide-hairline">
                        {data.items.map(item => <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
                            {isAudit ? <div className="min-w-0 w-full text-sm wrap-anywhere">
                                <div className="flex flex-wrap justify-between gap-1"><strong className="font-semibold">{actions[item.action!] ?? item.action}</strong><time className="text-xs text-muted">{date(item.created_at)}</time></div>
                                <p className="mt-1 text-muted">{item.actor ?? `Admin #${item.actor_id}`} · {item.target_type === "users" ? "User" : "Workspace"} #{item.target_id}</p>
                                {item.reason && <p className="mt-1">{item.reason}</p>}
                            </div> : <>
                                <div className="hidden size-10 place-items-center rounded-xl bg-brand/10 text-brand-ink sm:grid"><Icon name={isUser ? "user" : "workspace"} /></div>
                                <div className="w-full min-w-0 text-sm wrap-anywhere sm:flex-1">
                                    <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{item.name}</span>
                                        <span className="text-xs text-muted">#{item.id}</span>
                                        {item.role === "super_admin" && <Badge>Super admin</Badge>}
                                    </div>
                                    <p className="mt-1 text-muted">{isUser ? item.email : `${item.members_count} members · Owner ${item.owner?.email ?? "unavailable"}`}</p>
                                </div>
                                <Badge tone={item.suspended_at ? "danger" : isUser && !item.email_verified_at ? "muted" : "success"}>
                                    {item.suspended_at ? "Suspended" : isUser && !item.email_verified_at ? "Unverified" : "Active"}
                                </Badge>
                                <div className="ms-auto text-end sm:w-28">
                                    {item.role === "super_admin" ? <span className="text-xs text-muted">Protected</span> :
                                        <Button size="sm" variant={item.suspended_at ? "secondary" : "ghost"} disabled={busy}
                                            aria-label={`${item.suspended_at ? "Restore" : "Suspend"} ${item.email ?? item.name}`}
                                            onClick={() => { setReason(""); setDialogError(""); setNotice(""); setTarget(item); }}>
                                            {item.suspended_at ? "Restore" : "Suspend"}
                                        </Button>}
                                </div>
                            </>}
                        </li>)}
                    </ul>
                    {!data.items.length && <p className="p-10 text-center text-sm text-muted">{query ? "No results. Try a different search." : "Nothing to show yet."}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-3 text-xs text-muted sm:px-6">
                        <span>{format(data.total)} total · Page {page} of {pages}</span>
                        <div className="flex gap-1"><Button variant="ghost" size="sm" disabled={page <= 1 || busy} onClick={() => load(tab,page-1,query)}>Previous</Button>
                        <Button variant="ghost" size="sm" disabled={page >= pages || busy} onClick={() => load(tab,page+1,query)}>Next</Button></div>
                    </div>
                </section>
            </main>
            <Dialog open={!!target} onClose={() => setTarget(null)} busy={saving} title={`${verb} ${kind} access?`}
                tone={restoring ? "default" : "danger"}
                description={<><strong className="block wrap-anywhere text-ink">{target?.email ?? target?.name} · #{target?.id}</strong>
                    {isUser ? restoring ? "They’ll need to log in again. Their data and memberships are unchanged." : "This signs them out on all devices and blocks new logins. Their data stays intact."
                        : restoring ? "Members will regain access with their previous permissions." : "All members will lose access to this workspace. Their other workspaces stay available."}</>}>
                <form className="space-y-5" onSubmit={save}>
                    <TextField name="reason" label="Reason" rows={3} value={reason} readOnly={saving} required maxLength={500}
                        hint="Recorded in the audit log. Leave out sensitive details." onChange={e => setReason(e.target.value)} />
                    {dialogError && <Alert tone="error">{dialogError}</Alert>}
                    <div className="flex justify-end gap-2"><Button variant="ghost" disabled={saving} onClick={() => setTarget(null)}>Cancel</Button>
                        <Button variant={restoring ? "primary" : "danger"} loading={saving} type="submit">{verb} access</Button></div>
                </form>
            </Dialog>
        </div>
    );
}
