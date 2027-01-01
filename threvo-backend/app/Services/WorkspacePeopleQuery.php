<?php

namespace App\Services;

use App\Models\Workspace;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class WorkspacePeopleQuery
{
    private const PAGE_SIZE = 15;

    public function fetch(Workspace $workspace, array $filters): array
    {
        $search = trim($filters['q'] ?? '');
        $query = match ($filters['tab'] ?? 'members') {
            'members' => $this->members($workspace, $filters['status'] ?? 'all', $search),
            'invitations' => $this->invitations($workspace, $search),
            'activity' => $this->activity($workspace),
        };

        return [
            'records' => $query->paginate(self::PAGE_SIZE, page: (int) ($filters['page'] ?? 1)),
            'active' => $workspace->members()->count(),
            'pending' => $workspace->invitations()->pending()->whereFuture('expires_at')->count(),
            'replies' => $this->recentReplies($workspace),
        ];
    }

    private function members(Workspace $workspace, string $status, string $search): Builder
    {
        $query = DB::table('workspace_user as membership')
            ->join('users', 'users.id', '=', 'membership.user_id')
            ->where('membership.workspace_id', $workspace->id)
            ->select([
                'users.id', 'users.name', 'users.email',
                'membership.role', 'membership.revision', 'membership.joined_at',
                'membership.suspended_at', 'membership.removed_at',
            ]);

        if ($status === 'removed') {
            $query->whereNotNull('membership.removed_at');
        } else {
            $query->whereNull('membership.removed_at');
        }

        match ($status) {
            'admin' => $query->where('membership.role', 'admin'),
            'active' => $query->whereNull('membership.suspended_at'),
            'suspended' => $query->whereNotNull('membership.suspended_at'),
            default => null,
        };

        if ($search !== '') {
            // Keep both alternatives inside the workspace predicate.
            $query->where(function (Builder $names) use ($search) {
                $names->whereLike('users.name', "%{$search}%")
                    ->orWhereLike('users.email', "%{$search}%");
            });
        }

        return $query->orderByRaw('case when users.id = ? then 0 else 1 end', [$workspace->owner_id])
            ->orderBy('users.name')
            ->orderBy('users.id');
    }

    private function invitations(Workspace $workspace, string $search): Builder
    {
        return $workspace->invitations()->pending()
            ->select(['id', 'email', 'revision', 'expires_at'])
            ->selectRaw('expires_at <= ? as expired', [now()])
            ->when($search !== '', fn ($query) => $query->whereLike('email', "%{$search}%"))
            ->latest('id')
            ->toBase();
    }

    private function activity(Workspace $workspace): Builder
    {
        return DB::table('workspace_events as events')
            ->leftJoin('users', 'users.id', '=', 'events.actor_id')
            ->where('events.workspace_id', $workspace->id)
            ->select([
                'events.id', 'events.action', 'events.subject',
                'events.reason', 'events.created_at', 'users.name as actor',
            ])
            ->latest('events.id');
    }

    private function recentReplies(Workspace $workspace): int
    {
        return DB::table('conversation_messages as messages')
            ->join('conversations', 'conversations.id', '=', 'messages.conversation_id')
            ->where('conversations.workspace_id', $workspace->id)
            ->where('messages.role', 'assistant')
            ->where('messages.created_at', '>=', now()->subDays(30))
            ->count();
    }
}
