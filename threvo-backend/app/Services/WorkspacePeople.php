<?php

namespace App\Services;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;

final class WorkspacePeople
{
    /** Serialize role changes, invites and redemption on the same tenant row. */
    public static function lock(Workspace $workspace, User $actor): Workspace
    {
        $current = Workspace::whereNull('suspended_at')->lockForUpdate()->findOrFail($workspace->id);
        abort_unless($actor->can('manageMembers', $current), 403);

        return $current;
    }

    public static function record(
        Workspace $workspace,
        User $actor,
        string $action,
        string $subject,
        ?string $reason = null,
    ): void {
        DB::table('workspace_events')->insert([
            'workspace_id' => $workspace->id,
            'actor_id' => $actor->id,
            'action' => $action,
            'subject' => $subject,
            'reason' => $reason,
        ]);
    }
}
