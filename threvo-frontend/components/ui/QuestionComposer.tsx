"use client";

import { useEffect, type RefObject } from "react";
import WorkspaceAvatar from "@/components/WorkspaceAvatar";
import type { Workspace } from "@/lib/types";
import Icon from "./Icon";

type Props = {
    id: string;
    workspace: Workspace;
    canAsk: boolean;
    inputRef: RefObject<HTMLTextAreaElement | null>;
    value: string;
    onChange: (value: string) => void;
    onSend: (question: string) => void;
    onStop?: () => void;
};

// Mirrors AskQuestionRequest.
const MAX_QUESTION = 1000;

export default function QuestionComposer({ id, workspace, canAsk, inputRef, value, onChange, onSend, onStop }: Props) {
    useEffect(() => {
        const field = inputRef.current;
        if (field) {
            field.style.height = "auto";
            field.style.height = `${field.scrollHeight}px`;
            if (document.activeElement === field && field.form &&
                field.form.getBoundingClientRect().bottom > (window.visualViewport?.height ?? innerHeight)) {
                field.form.scrollIntoView({ block: "nearest" });
            }
        }
    }, [inputRef, value]);

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                if (canAsk && !onStop && value.trim()) onSend(value.trim());
            }}
            className="field-frame mx-auto w-full max-w-3xl rounded-[1.125rem] p-3 sm:p-4"
        >
            <label className="sr-only" htmlFor={id}>Ask about {workspace.name} policies</label>
            <textarea
                id={id}
                ref={inputRef}
                rows={2}
                value={value}
                disabled={!canAsk}
                maxLength={MAX_QUESTION}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                    }
                }}
                placeholder={canAsk ? "Ask a question…" : "No documents are ready yet."}
                className="block max-h-[min(20dvh,180px)] min-h-12 w-full resize-none bg-transparent px-1 text-base leading-6 text-ink placeholder:text-muted focus:outline-none disabled:cursor-not-allowed"
            />
            <div className="mt-2 flex items-center gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2 ps-1 text-sm text-muted">
                    <WorkspaceAvatar name={workspace.name} avatar={workspace.avatar} size="sm" />
                    <span className="truncate">{workspace.name}</span>
                </div>
                {value.length >= MAX_QUESTION - 100 && (
                    <span className="text-xs text-muted tabular-nums">{value.length}/{MAX_QUESTION}</span>
                )}
                {onStop ? (
                    <button type="button" onClick={onStop} aria-label="Stop answering" className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-canvas hover:opacity-90">
                        <span className="size-3 rounded-[2px] bg-current" />
                    </button>
                ) : (
                    <button type="submit" aria-label="Send question" disabled={!canAsk || !value.trim()}
                        className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-on-brand motion-safe:transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-brand/15 disabled:text-brand-ink">
                        <Icon name="arrow" className="size-6 -rotate-90" />
                    </button>
                )}
            </div>
        </form>
    );
}
