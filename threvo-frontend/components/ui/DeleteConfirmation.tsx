"use client";

import { useState } from "react";
import Alert from "./Alert";
import { Button } from "./Button";
import Dialog from "./Dialog";

type DeleteConfirmationProps = {
    kind: "document" | "chat";
    name: string;
    onClose: () => void;
    onDelete: () => Promise<void>;
};

export default function DeleteConfirmation({ kind, name, onClose, onDelete }: DeleteConfirmationProps) {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function confirmDelete() {
        if (busy) return;
        setBusy(true);
        setFailed(false);
        try {
            await onDelete();
            onClose();
        } catch {
            setBusy(false);
            setFailed(true);
        }
    }

    return (
        <Dialog
            open
            busy={busy}
            onClose={onClose}
            title={`Delete this ${kind}?`}
            tone="danger"
            description={
                <div className="space-y-3">
                    <p className="max-h-[22dvh] overflow-y-auto font-medium text-ink wrap-anywhere">“{name}”</p>
                    <p>
                        {kind === "document"
                            ? "This removes the document from the workspace. New answers won’t use it."
                            : "This removes the conversation and its messages from your history."}
                        {" "}This can’t be undone.
                    </p>
                </div>
            }
        >
            {failed && <Alert tone="error">Couldn’t delete this {kind}. Please try again.</Alert>}
            <div className="mt-4 flex flex-wrap justify-end gap-3">
                <Button variant="ghost" data-initial-focus disabled={busy} onClick={onClose}>Cancel</Button>
                <Button variant="danger" loading={busy} onClick={confirmDelete}>
                    {busy ? "Deleting…" : `Delete ${kind}`}
                </Button>
            </div>
        </Dialog>
    );
}
