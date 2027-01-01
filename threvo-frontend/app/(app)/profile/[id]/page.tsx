import { API_ROUTES } from "@/lib/api";
import { fetchFromBackend } from "@/lib/serverFetch";
import type { ApiResponse } from "@/lib/types";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Banner from "@/components/ui/Banner";
import { ButtonLink } from "@/components/ui/Button";
import UserAvatar from "@/components/ui/UserAvatar";

type PublicUser = {
    id: number;
    name: string;
    avatar: string | null;
    created_at: string;
};

/** Another user's public profile: only name, avatar and join date are exposed. */
export default async function PublicProfilePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const response = await fetchFromBackend<ApiResponse<PublicUser>>(
        `${API_ROUTES.users}/${encodeURIComponent(id)}`
    );
    const user = response?.data;

    if (!user) {
        return (
            <div className="mx-auto max-w-lg">
                <EmptyState
                    icon="user"
                    title="User not found"
                    action={<ButtonLink href="/workspaces" variant="secondary">Back to workspaces</ButtonLink>}
                >
                    This profile doesn&apos;t exist, or it&apos;s no longer available.
                </EmptyState>
            </div>
        );
    }

    const memberSince = new Date(user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

    return (
        <div className="mx-auto max-w-xl">
            <Card stacked className="overflow-hidden">
                <Banner className="h-24" initial={user.name} />

                <div className="relative px-7 pb-8">
                    <span className="-mt-10 inline-block rounded-full bg-surface p-1.5 ring-1 ring-hairline">
                        <UserAvatar name={user.name} avatar={user.avatar} size="lg" />
                    </span>

                    <p className="eyebrow mt-4">Member profile</p>
                    <h1 className="mt-2 font-serif text-4xl leading-[1.05] font-semibold tracking-tight text-ink">{user.name}</h1>

                    <div aria-hidden="true" className="rule-double mt-6" />

                    <dl className="mt-4 font-mono text-xs tracking-[0.08em] uppercase">
                        <div className="flex items-baseline">
                            <dt className="text-muted">Member since</dt>
                            <span aria-hidden="true" className="leader" />
                            <dd className="font-semibold text-ink">{memberSince}</dd>
                        </div>
                    </dl>
                </div>
            </Card>
        </div>
    );
}
