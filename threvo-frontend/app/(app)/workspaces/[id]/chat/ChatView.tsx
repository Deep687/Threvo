"use client"
import { ProgressLine, useAppNavigation } from "@/components/AppLink";
import { useChatDraft } from "@/components/ChatDrafts";
import Navbar from "@/components/Navbar";
import WorkspaceAvatar from "@/components/WorkspaceAvatar";
import DocumentReader from "@/components/DocumentReader";
import DeleteConfirmation from "@/components/ui/DeleteConfirmation";
import Modal from "@/components/ui/Modal";
import AskPanel from "../AskPanel";
import QuestionComposer from "@/components/ui/QuestionComposer";
import Link from "@/components/AppLink";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import Icon from "@/components/ui/Icon";
import type { ApiResponse, AskDone, AskError, AskSource, AskSources, Conversation, ConversationMessage, Workspace } from "@/lib/types";

/** Mirrors `RagService::DONT_KNOW`. Only used to avoid flashing the raw sentence while it streams. */
const DONT_KNOW = "I don't know based on the provided documents.";

/** One bubble pair as the UI tracks it: saved messages and the one being streamed share this shape. */
type Exchange = {
    key: string;
    question: string;
    answer: string;
    /** Every retrieved passage while streaming; only the cited ones once loaded from history. */
    sources: AskSource[];
    cited: number[] | null;
    answered: boolean | null;
    error: AskError | null;
};

type ChatViewProps = {
    workspace: Workspace;
    initialConversations: Conversation[];
    initialConversation: Conversation | null;
    initialError: string;
    readyCount: number | null;
    hasDocuments: boolean;
    panel: "members" | "documents" | "settings" | null;
    children: React.ReactNode;
};

/**
 * Chat over one workspace's documents. Threads are saved server-side and private to the asker;
 * switching threads happens client-side and only rewrites the URL, so it costs one small fetch.
 */
export default function ChatView({ workspace, initialConversations, initialConversation, initialError, readyCount, hasDocuments, panel, children }: ChatViewProps) {
    const [conversations, setConversations] = useState<Conversation[]>(initialConversations);
    const [activeId, setActiveId] = useState<number | null>(initialConversation?.id ?? null);
    const [exchanges, setExchanges] = useState<Exchange[]>(() => toExchanges(initialConversation?.messages ?? []));
    const { question, setQuestion, clearThread } = useChatDraft(workspace.id, activeId);
    const [streaming, setStreaming] = useState(false);
    const [loadingThread, setLoadingThread] = useState(false);
    const [pendingDelete, setPendingDelete] = useState<Conversation | null>(null);
    const [threadsOpen, setThreadsOpen] = useState(false);
    const [loadError, setLoadError] = useState(initialError);

    const abort = useRef<AbortController | null>(null);
    const shell = useRef<HTMLDivElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const stickToBottom = useRef(true);
    const textarea = useRef<HTMLTextAreaElement>(null);
    const navigate = useAppNavigation()!;
    const base = `/workspaces/${workspace.id}`;

    // Revalidate the open tenant independently from the platform login.
    useEffect(() => {
        const controller = new AbortController();
        const check = async () => {
            if (document.hidden) return;
            try {
                const response = await fetch("/api" + base, { cache: "no-store", signal: controller.signal });
                if ([403,404].includes(response.status)) {
                    abort.current?.abort();
                    window.location.replace("/workspaces");
                } else if (response.ok) {
                    const {data} = await response.json();
                    if (data.company_admin !== workspace.company_admin) window.location.reload();
                }
            } catch { /* Retry on the next check after connectivity returns. */ }
        };
        const timer = window.setInterval(check, 30000);
        document.addEventListener("visibilitychange",check);
        window.addEventListener("pageshow",check);
        return () => {
            controller.abort();
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange",check);
            window.removeEventListener("pageshow",check);
        };
    }, [base,workspace.company_admin]);

    const canAsk = (readyCount ?? 0) > 0;

    // Some mobile keyboards resize only the visual viewport. Keep Send above them.
    useEffect(() => {
        const viewport = window.visualViewport;
        const element = shell.current;
        if (!viewport || !element) return;
        const resize = () => {
            if (viewport.scale !== 1) return;
            element.style.setProperty("--workspace-height", `${viewport.height}px`);
            if (textarea.current === document.activeElement && !scroller.current) {
                textarea.current?.form?.scrollIntoView({ block: "nearest" });
            }
        };
        resize();
        viewport.addEventListener("resize", resize);
        return () => viewport.removeEventListener("resize", resize);
    }, []);

    // Leaving the page mid-answer cancels the request, which stops the model call upstream.
    useEffect(() => () => abort.current?.abort(), []);

    // Follow the stream only while the reader is at the bottom; scrolling up to re-read pauses it.
    useLayoutEffect(() => {
        if (stickToBottom.current && scroller.current) {
            scroller.current.scrollTop = scroller.current.scrollHeight;
        }
    }, [exchanges]);

    const onScroll = () => {
        const el = scroller.current;
        if (el) {
            stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }
    };

    const setUrl = (conversationId: number | null) => {
        const url = conversationId ? `?c=${conversationId}` : window.location.pathname;
        window.history.replaceState(null, "", url);
    };

    const updateLast = (patch: (e: Exchange) => Partial<Exchange>) =>
        setExchanges((all) => all.map((e, i) => (i === all.length - 1 ? { ...e, ...patch(e) } : e)));

    const ask = useCallback(async (text: string) => {
        const q = text.trim();

        if (!q || streaming || !canAsk) {
            return;
        }

        abort.current = new AbortController();
        stickToBottom.current = true;
        setStreaming(true);
        setExchanges((all) => [...all, {
            key: `pending-${Date.now()}`, question: q, answer: "", sources: [],
            cited: null, answered: null, error: null,
        }]);

        try {
            const response = await fetch(`/api/workspaces/${workspace.id}/ask`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: q, conversation_id: activeId }),
                signal: abort.current.signal,
            });

            if (!response.ok || !response.body) {
                const message = await requestError(response);
                updateLast(() => ({ error: { message, reference: "" } }));
                return;
            }

            let completed = false;
            for await (const event of readEvents(response.body)) {
                if (event.name === "conversation") {
                    const thread = event.data as { id: number; title: string };
                    setActiveId(thread.id);
                    setUrl(thread.id);
                    // New threads go on top; an existing one moves there, since it was just used.
                    setConversations((all) => [
                        { id: thread.id, title: thread.title, created_at: "", updated_at: new Date().toISOString() },
                        ...all.filter((c) => c.id !== thread.id),
                    ]);
                } else if (event.name === "sources") {
                    const data = event.data as AskSources;
                    updateLast(() => ({ sources: data.items }));
                } else if (event.name === "delta") {
                    updateLast((e) => ({ answer: e.answer + (event.data as { text: string }).text }));
                } else if (event.name === "done") {
                    completed = true;
                    const done = event.data as AskDone;
                    updateLast(() => ({ cited: done.cited, answered: done.answered }));
                } else if (event.name === "error") {
                    completed = true;
                    updateLast(() => ({ error: event.data as AskError }));
                }
            }
            if (!completed) throw new Error("Stream ended early");
        } catch (err) {
            const aborted = err instanceof DOMException && err.name === "AbortError";
            updateLast(() => ({
                error: { message: aborted ? "Stopped." : "The connection dropped before the answer finished.", reference: "" },
            }));
        } finally {
            setStreaming(false);
            abort.current = null;
            if (document.activeElement === document.body && !window.matchMedia("(pointer: coarse)").matches) textarea.current?.focus();
        }
    }, [streaming, canAsk, workspace.id, activeId]);

    const openThread = async (id: number) => {
        if (streaming || loadingThread || id === activeId) {
            setThreadsOpen(false);
            return;
        }

        setThreadsOpen(false);
        if (panel) {
            navigate(`${base}?c=${id}`);
            return;
        }
        setLoadingThread(true);
        setLoadError("");

        try {
            const { data } = await axios.get<ApiResponse<Conversation>>(`/api/workspaces/${workspace.id}/conversations/${id}`);
            setActiveId(id);
            setExchanges(toExchanges(data.data.messages ?? []));
            setUrl(id);
            stickToBottom.current = true;
        } catch {
            setLoadError("Could not open that conversation.");
        } finally {
            setLoadingThread(false);
        }
    };

    const newThread = () => {
        if (streaming || loadingThread) {
            return;
        }

        if (panel) {
            setThreadsOpen(false);
            navigate(base);
            return;
        }
        setLoadError("");
        setActiveId(null);
        setExchanges([]);
        setUrl(null);
        setThreadsOpen(false);
        requestAnimationFrame(() => textarea.current?.focus());
    };

    const deleteThread = async (conversation: Conversation) => {
        await axios.delete(`/api/workspaces/${workspace.id}/conversations/${conversation.id}`);
        clearThread(conversation.id);
        setConversations((all) => all.filter((c) => c.id !== conversation.id));
        if (conversation.id === activeId) newThread();
    };

    const retry = () => {
        const last = exchanges[exchanges.length - 1];

        if (last) {
            setExchanges((all) => all.slice(0, -1));
            ask(last.question);
        }
    };

    const activeTitle = conversations.find((c) => c.id === activeId)?.title;

    const closeMenu = () => setThreadsOpen(false);
    const navItem = "flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-sm font-medium text-muted hover:bg-brand/5 hover:text-ink aria-[current=page]:bg-brand/10 aria-[current=page]:text-brand-ink";
    const navigation = (
        <div className="flex h-full flex-col gap-4 overflow-y-auto bg-surface-muted/60 p-4">
            <div className="flex items-center gap-2">
                <Link href="/workspaces" className="flex min-w-0 flex-1 items-center gap-3 rounded-control p-2 hover:bg-surface" aria-label={`Switch workspace, current workspace: ${workspace.name}`}>
                    <WorkspaceAvatar name={workspace.name} avatar={workspace.avatar} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{workspace.name}</span>
                    <Icon name="chevron" className="size-4 text-muted" />
                </Link>
                <button className="grid size-10 place-items-center md:hidden" onClick={closeMenu} aria-label="Close menu"><Icon name="close" /></button>
            </div>
            <nav aria-label="Workspace" className="space-y-1">
                <button type="button" onClick={newThread} disabled={streaming || loadingThread}
                    className="mb-3 flex min-h-11 w-full items-center gap-3 rounded-control bg-brand px-3 text-sm font-medium text-on-brand hover:bg-brand-strong">
                    <Icon name="plus" className="size-5" />New chat
                </button>
                {(["documents", "members", "settings"] as const).map((view) => (
                    <Link key={view} href={`${base}?view=${view}`} onClick={closeMenu}
                        className={navItem} aria-current={panel === view ? "page" : undefined}>
                        <Icon name={view === "documents" ? "document" : view === "members" ? "members" : "settings"} className="size-5" />
                        {view === "documents" ? "Documents" : view === "members" ? "People" : "Workspace settings"}
                    </Link>
                ))}
            </nav>
            <nav aria-label="Chat history" className="flex-1 border-t border-hairline pt-5">
                <h2 className="mb-2 px-3 text-xs font-semibold text-muted">Chat history</h2>
                {conversations.length === 0 ? (
                    <p className="px-3 py-2 text-sm text-muted">No conversations yet.</p>
                ) : (
                    <ul className="space-y-1">
                        {conversations.map((conversation) => (
                            <li key={conversation.id} className="group relative">
                                <button type="button" disabled={streaming || loadingThread}
                                    onClick={() => openThread(conversation.id)}
                                    aria-current={conversation.id === activeId ? "page" : undefined}
                                    className={`${navItem} block! py-2 pe-10 text-start`}>
                                    <span className="block truncate">{conversation.title}</span>
                                    <span className="block text-xs font-normal text-muted">{relativeTime(conversation.updated_at)}</span>
                                </button>
                                <button type="button" disabled={streaming || loadingThread} onClick={() => setPendingDelete(conversation)}
                                    aria-label={`Delete conversation ${conversation.title}`}
                                    className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-control text-muted hover:bg-surface hover:text-danger-ink focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100">
                                    <Icon name="trash" className="size-4" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </nav>
            <Link href="/profile" className={`${navItem} shrink-0`}><Icon name="user" />Account settings</Link>
        </div>
    );

    const composer = (
        <QuestionComposer id="chat-input" inputRef={textarea} workspace={workspace}
            canAsk={canAsk} value={question} onChange={setQuestion}
            onSend={(text) => {
                setQuestion("");
                void ask(text);
            }}
            onStop={streaming ? () => abort.current?.abort() : undefined} />
    );

    return (
        <div ref={shell} className="workspace-shell flex h-dvh min-h-0 flex-col overflow-hidden">
            <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-3">Skip to content</a>
            <Navbar onMenuClick={() => setThreadsOpen(true)} />
            <div className="flex min-h-0 flex-1">
                <aside className="hidden w-60 shrink-0 border-e border-hairline md:block xl:w-72">{navigation}</aside>
                {threadsOpen && <Modal drawer label="Workspace menu" onClose={closeMenu}>{navigation}</Modal>}
                {pendingDelete && (
                    <DeleteConfirmation
                        kind="chat"
                        name={pendingDelete.title}
                        onClose={() => setPendingDelete(null)}
                        onDelete={() => deleteThread(pendingDelete)}
                    />
                )}
                {loadingThread && <ProgressLine label="Opening chat…" />}
                <main aria-busy={loadingThread} inert={loadingThread} id="main-content" className="flex min-w-0 flex-1 flex-col">
                    <header className={`flex min-h-12 shrink-0 items-center gap-2 border-b border-hairline px-4 text-sm sm:px-6 ${!activeTitle && !panel ? "md:hidden" : ""}`}>
                        <Link href="/workspaces" className="max-w-[45%] truncate font-medium text-muted hover:text-brand-ink md:hidden">{workspace.name}</Link>
                        <Icon name="chevron" className="size-4 -rotate-90 text-muted md:hidden" />
                        <span className="truncate font-medium">{panel === "members" ? "People" : panel ? panel[0].toUpperCase() + panel.slice(1) : activeTitle ?? "New chat"}</span>
                        {!panel && <button onClick={newThread} disabled={streaming || loadingThread} className="ms-auto grid size-10 shrink-0 place-items-center md:hidden" aria-label="New chat"><Icon name="plus" /></button>}
                    </header>
                    {loadError && <p role="alert" className="px-5 py-3 text-sm text-danger-ink">{loadError}</p>}
                    {panel ? (
                        <div className="min-h-0 flex-1 overflow-y-auto">
                            <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-12">{children}</div>
                        </div>
                    ) : !exchanges.length ? (
                        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                            <AskPanel workspace={workspace} readyCount={readyCount} hasDocuments={hasDocuments} onPick={ask}>{composer}</AskPanel>
                        </div>
                    ) : (
                        <>
                            <div className="sr-only" role="status">{streaming ? "Searching workspace documents" : "Response finished"}</div>
                            <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto">
                                <ol className="mx-auto w-full max-w-3xl space-y-9 px-4 py-6 sm:px-6">
                                    {exchanges.map((exchange, i) => (
                                        <li key={exchange.key}>
                                            <ExchangeView exchange={exchange} workspace={workspace}
                                                streaming={streaming && i === exchanges.length - 1}
                                                onRetry={canAsk && i === exchanges.length - 1 && !streaming ? retry : undefined} />
                                        </li>
                                    ))}
                                </ol>
                            </div>
                            <div className="shrink-0 px-3 pt-2 pb-3 sm:px-6">
                                {composer}
                                <p className="mx-auto mt-3 hidden text-center text-xs text-muted sm:block">Enter to send · Shift+Enter for a new line</p>
                            </div>
                        </>
                    )}
                </main>
            </div>
        </div>
    );
}

function ExchangeView({ exchange, workspace, streaming, onRetry }: {
    exchange: Exchange;
    workspace: Workspace;
    streaming: boolean;
    onRetry?: () => void;
}) {
    const [source, setSource] = useState<AskSource | null>(null);

    const finished = exchange.answered !== null;
    const notCovered = exchange.answered === false;
    // While the fallback sentence is still arriving, keep showing "searching" instead of the raw line.
    const mayBeNotCovered = !finished && exchange.answer !== "" && DONT_KNOW.startsWith(exchange.answer.trim());
    const cited = exchange.sources.filter((source) =>
        exchange.cited?.includes(source.n) || exchange.answer.includes(`[${source.n}]`));

    return (
        <div className="space-y-3">
            {/* The employee's message */}
            <div className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand/12 px-4 py-2.5 text-[0.9375rem] whitespace-pre-wrap wrap-anywhere text-ink">
                    {exchange.question}
                </p>
            </div>

            {/* The assistant's reply */}
            <div className="flex gap-3">
                <span aria-hidden="true" className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-control text-brand-ink">
                    <Icon name="sparkle" className="size-3.5" />
                </span>

                <div className="min-w-0 flex-1">
                    {notCovered ? (
                        <p className="text-base leading-7 text-ink">
                            I couldn’t verify that from the available documents. If you know the policy name or section, include it in your question.
                        </p>
                    ) : exchange.answer && !mayBeNotCovered ? (
                        <div className="space-y-3 text-base leading-7 wrap-anywhere text-ink">
                            {answerBlocks(exchange.answer).map((block, index) => {
                                const render = (text: string) => (
                                    <CitedText text={text} sources={exchange.sources} onOpen={setSource} />
                                );
                                return block.list ? (
                                    <ul key={index} className="list-disc space-y-1.5 ps-5 marker:text-muted">
                                        {block.lines.map((line, i) => <li key={i}>{render(line)}</li>)}
                                    </ul>
                                ) : <p key={index} className="whitespace-pre-wrap">{render(block.lines.join("\n"))}</p>;
                            })}
                        </div>
                    ) : streaming ? (
                        <p role="status" className="flex items-center gap-2 text-sm text-muted">
                            <span className="inline-flex gap-1" aria-hidden="true">
                                <span className="size-1.5 motion-safe:animate-bounce rounded-full bg-muted [animation-delay:-0.2s]" />
                                <span className="size-1.5 motion-safe:animate-bounce rounded-full bg-muted [animation-delay:-0.1s]" />
                                <span className="size-1.5 motion-safe:animate-bounce rounded-full bg-muted" />
                            </span>
                            {exchange.sources.length ? "Checking the answer against the sources…" : `Searching documents in ${workspace.name}…`}
                        </p>
                    ) : null}

                    {exchange.error && (
                        <div role="alert" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-danger/30 bg-danger/5 px-4 py-2.5 text-sm text-danger-ink">
                            <span>{exchange.error.message}</span>
                            {exchange.error.reference && <span className="font-mono text-xs text-muted">Ref {exchange.error.reference}</span>}
                            {onRetry && (
                                <button type="button" onClick={onRetry} className="ms-auto font-medium text-ink underline underline-offset-2">
                                    Retry
                                </button>
                            )}
                        </div>
                    )}

                    {cited.length > 0 && (
                        <div className="mt-4 divide-y divide-hairline overflow-hidden rounded-xl border border-hairline">
                            {cited.map((item) => (
                                <button key={item.n} type="button" onClick={() => setSource(item)} aria-haspopup="dialog"
                                    className="flex min-h-14 w-full items-center gap-3 px-3 text-start text-sm hover:bg-surface-muted focus-visible:-outline-offset-2">
                                    <span className="rounded bg-brand/10 px-1.5 text-xs font-semibold text-brand-ink">{item.n}</span>
                                    <Icon name="document" className="size-4 shrink-0 text-muted" />
                                    <span className="min-w-0 flex-1 truncate font-medium">{item.filename}</span>
                                    {item.page && <span className="shrink-0 text-muted">Page {item.page}</span>}
                                    <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-muted" />
                                </button>
                            ))}
                        </div>
                    )}
                    {source && <DocumentReader workspaceId={workspace.id} documentId={source.document_id}
                        filename={source.filename} page={source.page} excerpt={source.excerpt} onClose={() => setSource(null)} />}
                </div>
            </div>
        </div>
    );
}

/** Pairs saved messages into exchanges. A question with no reply (a failed answer) stands alone. */
function toExchanges(messages: ConversationMessage[]): Exchange[] {
    const exchanges: Exchange[] = [];

    for (const message of messages) {
        if (message.role === "user") {
            exchanges.push({
                key: `m-${message.id}`, question: message.content, answer: "", sources: [],
                cited: null, answered: null, error: null,
            });
            continue;
        }

        const last = exchanges[exchanges.length - 1];
        if (last && last.answered === null) {
            last.answer = message.content;
            last.sources = message.sources;
            last.cited = message.cited;
            last.answered = message.answered ?? true;
        }
    }

    // A saved question without a reply means the answer failed at the time.
    return exchanges.map((e) => (e.answered === null
        ? { ...e, error: { message: "This question wasn't answered.", reference: "" } }
        : e));
}

function answerBlocks(answer: string) {
    const blocks: { list: boolean; lines: string[] }[] = [];
    let current: (typeof blocks)[number] | undefined;
    for (const line of answer.split(/\r?\n/)) {
        if (!line.trim()) {
            current = undefined;
            continue;
        }
        const bullet = line.match(/^\s*[-*•]\s+(.+)/);
        if (!current || current.list !== Boolean(bullet)) {
            current = { list: Boolean(bullet), lines: [] };
            blocks.push(current);
        }
        current.lines.push(bullet?.[1] ?? line);
    }
    return blocks;
}

/** Turns "[2]" markers into citation buttons; numbers that match no source stay plain text. */
function CitedText({ text, sources, onOpen }: {
    text: string;
    sources: AskSource[];
    onOpen: (source: AskSource) => void;
}) {
    return text.split(/(\[\d+\])/g).map((part, i) => {
        const n = Number(part.match(/^\[(\d+)\]$/)?.[1]);

        const source = sources.find((s) => s.n === n);
        if (!source) {
            return part;
        }

        return (
            <button
                key={i}
                type="button"
                onClick={() => onOpen(source)}
                aria-label={`Show source ${n}`}
                aria-haspopup="dialog"
                className="mx-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded bg-brand/15 px-1 align-[2px] text-xs font-semibold text-brand-ink hover:bg-brand/25"
            >
                {n}
            </button>
        );
    });
}

function relativeTime(iso: string): string {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);

    if (Number.isNaN(minutes) || minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} min ago`;
    if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
    if (minutes < 10080) return `${Math.round(minutes / 1440)} d ago`;

    return new Date(iso).toLocaleDateString();
}

/** Parses an SSE byte stream into `{ name, data }` events, buffering across chunk boundaries. */
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<{ name: string; data: unknown }> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
        const { value, done } = await reader.read();

        if (done) {
            return;
        }

        buffer += decoder.decode(value, { stream: true });

        let boundary;
        while ((boundary = buffer.indexOf("\n\n")) !== -1) {
            const block = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);

            const name = block.match(/^event: (.*)$/m)?.[1];
            const data = block.match(/^data: (.*)$/m)?.[1];

            if (name && data !== undefined) {
                yield { name, data: JSON.parse(data) };
            }
        }
    }
}

async function requestError(response: Response): Promise<string> {
    if (response.status === 429) {
        return "You're asking too quickly. Wait a minute and try again.";
    }

    if (response.status === 422) {
        const body = await response.json().catch(() => null);
        return body?.errors?.question?.[0] ?? "That question can't be asked.";
    }

    if (response.status === 404) {
        return "This conversation no longer exists. Start a new chat.";
    }

    if (response.status === 401 || response.status === 403) {
        return "Your session has ended. Sign in again to keep asking.";
    }

    return "The assistant is unavailable right now. Try again in a moment.";
}
