import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import UserAvatar from "@/components/ui/UserAvatar";
import type { WorkspaceMember } from "@/lib/types";

export default function MembersPanel({ members }: {members: WorkspaceMember[] | null}) {
    if (!members) return <Alert tone="error">Couldn’t load people. Please try again.</Alert>;
    return <Card as="section" className="p-5 sm:p-7">
        <h2 className="text-xl font-semibold">People · {members.length}</h2>
        <ul className="mt-3 divide-y divide-hairline">
            {members.map(member => <MemberRow key={member.id} member={member} />)}
        </ul>
    </Card>;
}

function MemberRow({ member }: { member: WorkspaceMember }) {
    return (
        <li className="flex items-center gap-3 py-3">
            <UserAvatar name={member.name} size="md" />

            <div className="min-w-0 flex-1">
                <div className="flex items-baseline">
                    <p className="min-w-0 truncate text-sm font-medium text-ink">{member.name}</p>
                    <span aria-hidden="true" className="mx-1 flex-1" />
                    {member.is_owner ? <Badge>Owner</Badge> : <Badge tone="muted">{member.role === "admin" ? "Company admin" : "Employee"}</Badge>}
                </div>
                <p className="truncate text-xs text-muted">{member.email}</p>
            </div>
        </li>
    );
}
