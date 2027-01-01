"use client"
import { useCallback, useState } from "react";
import axios from "axios";

import Alert from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import Icon from "@/components/ui/Icon";
import TextField from "@/components/ui/TextField";
import type { Workspace } from "@/lib/types";

/**
 * Invite by email, since the invitee may not have an account yet. Non-422 failures get one
 * generic message: the backend deliberately won't reveal whether an address has an account.
 */

type InviteMemberDialogProps = {
    workspace: Workspace;
    onInvited: () => void;
};


export default function InviteMemberDialog({ workspace, onInvited }: InviteMemberDialogProps) {
    const [showPopup, setShowPopup] = useState(false);


    type InviteFormType = {
        email: string
    }

    const [inviteForm, setInviteForm] = useState<InviteFormType>({
        email: ""
    });
    const [errors, setErrors] = useState<{ email?: string[] }>({});
    const [submitError, setSubmitError] = useState('');
    const [loading, setLoading] = useState(false);

    const closePopup = useCallback(() => {
        setShowPopup(false);
        setInviteForm({ email: "" });
        setErrors({});
        setSubmitError('');
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setInviteForm({
            ...inviteForm,
            [e.target.name]: e.target.value,
        });
    }

    const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (loading) return;
        setLoading(true);
        setErrors({});
        setSubmitError('');

        try {
            await axios.post(`/api/workspaces/${workspace.id}/invitations`, inviteForm);
            closePopup();
            onInvited();
        } catch (error) {
            if (axios.isAxiosError(error) && error.response?.status === 422) {
                setErrors(error.response.data.errors ?? {});
            } else {
                setSubmitError('Could not send the invite. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <Button variant="secondary" size="sm" onClick={() => setShowPopup(true)}>
                <Icon name="mail" className="size-3.5" />
                Invite employee
            </Button>

            <Dialog
                open={showPopup}
                busy={loading}
                onClose={closePopup}
                title="Invite an employee"
                description="We’ll email a single-use invitation to this address."
            >
                <form className="flex flex-col gap-5" onSubmit={handleFormSubmit}>
                    {submitError && <Alert tone="error">{submitError}</Alert>}

                    {/* No autocomplete on purpose: suggestions would need a user search endpoint,
                        exposing every account on the instance to every workspace owner. */}
                    <TextField
                        name="email"
                        type="email"
                        label="Email address"
                        value={inviteForm.email}
                        onChange={handleChange}
                        autoComplete="off"
                        placeholder="name@company.com"
                        required
                        readOnly={loading}
                        error={errors.email?.[0]}
                    />

                    <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                        <Button variant="ghost" onClick={closePopup} disabled={loading}>Cancel</Button>
                        <Button type="submit" loading={loading}>
                            <Icon name="send" className="size-4" />
                            {loading ? 'Sending…' : 'Send invite'}
                        </Button>
                    </div>
                </form>
            </Dialog>
        </>
    )
}
