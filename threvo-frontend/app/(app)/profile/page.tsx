"use client"
import { useState } from "react";
import axios from "axios";
import AvatarPicker from "../_components/AvatarPicker";
import Alert from "@/components/ui/Alert";
import { Button, linkClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Icon from "@/components/ui/Icon";
import Badge from "@/components/ui/Badge";
import { useWorkspaces } from "@/components/WorkspacesContext";
import { PaletteSettings } from "@/components/AppearanceControls";
import Link from "@/components/AppLink";
import TextField from "@/components/ui/TextField";
import WorkspaceAvatar from "@/components/WorkspaceAvatar";
import UserAvatar from "@/components/ui/UserAvatar";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { setUser } from "@/lib/features/userSlice";
import { assetUrl } from "@/lib/api";

/** Mirrors `UpdateProfileRequest`: `avatar => image|max:2048` (kilobytes). */
const AVATAR_MAX_BYTES = 2048 * 1024;
const AVATAR_ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** Your own profile: a read view, and an edit form for name and avatar. */
export default function ProfilePage() {
    const user = useAppSelector((state) => state.user.data);
    const dispatch = useAppDispatch();
    const workspaces = useWorkspaces();

    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(user?.name ?? "");
    const [avatar, setAvatar] = useState<File | null>(null);
    const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(
        user?.avatar ? assetUrl(user.avatar) : null
    );
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [avatarError, setAvatarError] = useState("");

    if (!user) {
        return null;
    }

    const memberSince = user.created_at
        ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
        : null;

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            return;
        }

        const problem = !AVATAR_ACCEPTED.includes(file.type)
            ? "Choose a JPG, PNG, WebP or GIF image."
            : file.size > AVATAR_MAX_BYTES
                ? "That image is larger than 2 MB."
                : "";

        setAvatarError(problem);

        if (problem) {
            e.target.value = "";
            setAvatar(null);
            setAvatarPreviewUrl(user.avatar ? assetUrl(user.avatar) : null);
            return;
        }

        setAvatar(file);
        setAvatarPreviewUrl(URL.createObjectURL(file));
    };

    // Seeds the form from the store when editing starts: `useState` above ran before the user
    // loaded on a direct visit, so its initial values can be empty.
    const startEditing = () => {
        setName(user.name);
        setAvatar(null);
        setAvatarPreviewUrl(user.avatar ? assetUrl(user.avatar) : null);
        setError("");
        setAvatarError("");
        setEditing(true);
    };

    const handleCancel = () => {
        setEditing(false);
        setName(user.name);
        setAvatar(null);
        setAvatarPreviewUrl(user.avatar ? assetUrl(user.avatar) : null);
        setError("");
        setAvatarError("");
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSaving(true);
        setError("");

        const formData = new FormData();
        formData.append("name", name);
        if (avatar) {
            formData.append("avatar", avatar);
        }

        try {
            const response = await axios.post("/api/auth/me", formData);
            dispatch(setUser(response.data.data.user));
            setAvatar(null);
            setEditing(false);
        } catch (err) {
            console.error(err);
            setError("Something went wrong while updating your profile. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    if (editing) {
        return (
            <div className="mx-auto max-w-xl">
                <Card ruled stacked className="px-7 pt-10 pb-8 sm:px-8">
                    <p className="eyebrow">Profile · Editing</p>
                    <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink">Edit profile</h1>
                    <p className="mt-1.5 text-sm text-muted">Your name and avatar are visible to members of your workspaces.</p>

                    <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-5">
                        {error && <Alert tone="error">{error}</Alert>}

                        <AvatarPicker
                            label="Avatar"
                            shape="round"
                            preview={avatarPreviewUrl ?? ""}
                            fallback={
                                <span className="flex size-full items-center justify-center rounded-full bg-surface-muted font-serif text-2xl font-semibold text-brand-ink italic ring-1 ring-hairline">
                                    {name.charAt(0).toUpperCase()}
                                </span>
                            }
                            file={avatar}
                            accept={AVATAR_ACCEPTED.join(",")}
                            onChange={handleAvatarChange}
                            chooseLabel={avatarPreviewUrl ? "Change image" : "Choose image"}
                            hint="JPG, PNG, WebP or GIF · up to 2 MB. Square works best."
                            error={avatarError}
                        />

                        <TextField
                            name="name"
                            label="Name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            maxLength={255}
                            autoComplete="name"
                        />

                        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                            <Button variant="ghost" onClick={handleCancel}>Cancel</Button>
                            <Button type="submit" loading={saving}>
                                {saving ? "Saving…" : "Save changes"}
                            </Button>
                        </div>
                    </form>
                </Card>
            </div>
        );
    }

    const owned = workspaces.filter((w) => w.is_owner).length;

    return (
        <div className="flex flex-col gap-8">
            <h1 className="text-3xl font-semibold tracking-tight">Account settings</h1>
            <Card className="p-5 sm:p-7">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                    <UserAvatar name={user.name} avatar={user.avatar} size="lg" />
                    <div className="min-w-0 flex-1 basis-40">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-2xl font-semibold tracking-tight wrap-anywhere">{user.name}</h2>
                            {user.email_verified_at ? (
                                <Badge tone="success"><Icon name="check" className="size-3" />Verified</Badge>
                            ) : (
                                <Badge tone="accent">Unverified</Badge>
                            )}
                        </div>
                        <p className="mt-1 text-sm text-muted wrap-anywhere">{user.email}</p>
                    </div>
                    <Button variant="secondary" onClick={startEditing}>
                        <Icon name="edit" className="size-4" />
                        Edit profile
                    </Button>
                </div>
                <dl className="mt-6 grid gap-4 border-t border-hairline pt-5 text-sm sm:grid-cols-3">
                    <Stat label="Workspaces" value={String(workspaces.length)} />
                    <Stat label="Owned by you" value={String(owned)} />
                    {memberSince && <Stat label="Member since" value={memberSince} />}
                </dl>
            </Card>

            <div className="grid items-start gap-8 lg:grid-cols-5">
                <Card as="section" className="px-6 pt-6 pb-7 lg:col-span-3">
                    <div className="flex items-end justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold tracking-tight text-ink">Your workspaces</h2>
                        </div>
                        <Link href="/workspaces" className={`text-sm ${linkClass}`}>View all</Link>
                    </div>

                    <div aria-hidden="true" className="mt-3 border-t border-hairline" />

                    {workspaces.length === 0 ? (
                        <p className="mt-4 text-sm text-muted">Ask your workspace owner for an invitation to join your team.</p>
                    ) : (
                        <ol className="mt-1">
                            {workspaces.map((workspace) => (
                                <li key={workspace.id}>
                                    <Link
                                        href={`/workspaces/${workspace.id}`}
                                        className="group flex items-center gap-3 border-b border-hairline py-3 motion-safe:transition-colors hover:text-brand-ink"
                                    >
                                        <WorkspaceAvatar avatar={workspace.avatar} name={workspace.name} size="sm" />
                                        <span className="min-w-0 flex-1 truncate text-sm text-ink group-hover:text-brand-ink">{workspace.name}</span>
                                        {workspace.is_owner ? <Badge>Owner</Badge> : <Badge tone="muted">{workspace.company_admin ? "Company admin" : "Employee"}</Badge>}
                                    </Link>
                                </li>
                            ))}
                        </ol>
                    )}
                </Card>

                <Card as="section" className="p-5 lg:col-span-2">
                    <PaletteSettings />
                    <p className="mt-3 text-xs text-muted">Your color choice applies to this browser.</p>
                </Card>
            </div>
        </div>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-baseline justify-between gap-1 sm:flex-col">
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold text-ink">{value}</dd>
        </div>
    );
}
