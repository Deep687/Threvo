"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Drafts = {
    values: ReadonlyMap<string, string>;
    write: (key: string, text: string) => void;
};

const DraftContext = createContext<Drafts | null>(null);

// Lives only for the lifetime of the signed-in layout. Never persist policy questions to disk.
export function ChatDrafts({ children }: { children: ReactNode }) {
    const [values, setValues] = useState(() => new Map<string, string>());
    const write = useCallback((key: string, text: string) => {
        setValues((current) => {
            if ((current.get(key) ?? "") === text) return current;
            const next = new Map(current);
            if (text) next.set(key, text);
            else next.delete(key);
            return next;
        });
    }, []);

    return <DraftContext.Provider value={{ values, write }}>{children}</DraftContext.Provider>;
}

export function useChatDraft(workspaceId: number, conversationId: number | null) {
    const drafts = useContext(DraftContext);
    if (!drafts) throw new Error("Chat must be inside ChatDrafts");
    const key = `${workspaceId}/${conversationId ?? "new"}`;
    return {
        question: drafts.values.get(key) ?? "",
        setQuestion: (text: string) => drafts.write(key, text),
        clearThread: (id: number) => drafts.write(`${workspaceId}/${id}`, ""),
    };
}
