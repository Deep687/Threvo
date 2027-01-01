"use client";

import { useState, type FormEvent } from "react";
import Alert from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import TextField from "@/components/ui/TextField";
import type { Person } from "./PeoplePanel";

const actions = {
    promote: [
        "Make company admin",
        "They’ll be able to invite and manage employees, manage shared documents and review activity. Owner-only documents stay private.",
    ],
    demote: [
        "Change to employee",
        "They’ll keep employee access and lose administration permissions in this workspace.",
    ],
    suspend: [
        "Suspend access",
        "They’ll lose access to this workspace until restored. Other workspaces and saved data stay intact.",
    ],
    restore: ["Restore access", "They’ll regain their previous role and access in this workspace."],
    remove: [
        "Remove from workspace",
        "They’ll lose access to this workspace. To return, they’ll need to accept a new invitation as an employee.",
    ],
    revoke: ["Revoke invitation", "The existing invitation link will stop working immediately."],
    resend: ["Resend invitation", "We’ll invalidate the previous link and email a new one."],
    invite: ["Invite again", "They’ll rejoin as an employee only after accepting a new invitation."],
} as const;

type Action = keyof typeof actions;
type Props = {
    person: Person;
    owner: boolean;
    workspace: string;
    base: string;
    onClose: () => void;
    onSaved: (notice: string, invitations: boolean) => void;
};

export default function PeopleActionDialog({ person, owner, workspace, base, onClose, onSaved }: Props) {
    const [action, setAction] = useState<Action | null>(null);
    const [reason, setReason] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const invite = action === "resend" || action === "invite";
    const danger = action === "remove" || action === "suspend" || action === "revoke";
    const options: Action[] = [];
    if (person.expires_at) options.push("resend", "revoke");
    else if (person.removed_at) options.push("invite");
    else {
        if (owner && !person.suspended_at) options.push(person.role === "admin" ? "demote" : "promote");
        options.push(person.suspended_at ? "restore" : "suspend", "remove");
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (!action || saving) return;
        if (!invite && reason.trim().length < 5)
            return setError("Enter a reason of at least five characters.");
        setSaving(true);
        setError("");
        try {
            const response = await fetch(base + (invite ? "/invitations" : "/people"), {
                method: invite ? "POST" : "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                    invite
                        ? { email: person.email }
                        : {
                              id: person.id,
                              revision: person.revision,
                              action,
                              reason: reason.trim(),
                          },
                ),
            });
            if (response.ok) {
                onSaved(
                    invite
                        ? "Invitation queued."
                        : action === "revoke"
                          ? "Invitation revoked."
                          : "Workspace access updated.",
                    invite,
                );
                return;
            }
            if (response.status === 403)
                return setError("You no longer have permission to make this change.");
            if ([404, 409, 422].includes(response.status))
                return setError("This record has changed. Close this dialog and refresh the list.");
            if (response.status === 429) return setError("Too many requests. Try again in a minute.");
            setError("Couldn’t save this change. Refresh the list and try again.");
        } catch {
            setError("Couldn’t confirm this change. Check the activity log before retrying.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Dialog
            open
            busy={saving}
            onClose={onClose}
            tone={danger ? "danger" : "default"}
            title={action ? actions[action][0] + "?" : "Manage access"}
            description={
                <>
                    <strong className="block wrap-anywhere text-ink">{person.email}</strong>
                    <span className="block mb-3 wrap-anywhere">{workspace}</span>
                    {action && actions[action][1]}
                </>
            }
        >
            {!action ? (
                <div className="flex flex-col gap-2">
                    {options.map((key) => (
                        <Button
                            key={key}
                            variant={key === "remove" || key === "revoke" ? "danger-soft" : "secondary"}
                            onClick={() => setAction(key)}
                        >
                            {actions[key][0]}
                        </Button>
                    ))}
                </div>
            ) : (
                <form noValidate onSubmit={submit} className="space-y-5">
                    {!invite && (
                        <TextField
                            name="reason"
                            label="Reason"
                            rows={3}
                            required
                            maxLength={500}
                            value={reason}
                            hint="Visible to workspace managers in Activity. Leave out sensitive details."
                            readOnly={saving}
                            onChange={(event) => setReason(event.target.value)}
                        />
                    )}
                    {error && <Alert tone="error">{error}</Alert>}
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button disabled={saving} variant="ghost" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button loading={saving} type="submit" variant={danger ? "danger" : "primary"}>
                            {actions[action][0]}
                        </Button>
                    </div>
                </form>
            )}
        </Dialog>
    );
}
