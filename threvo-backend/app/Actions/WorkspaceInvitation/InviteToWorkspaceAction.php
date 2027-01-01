<?php

namespace App\Actions\WorkspaceInvitation;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceInvitation;
use App\Services\WorkspacePeople;
use Illuminate\Support\Facades\DB;

/**
 * Issues a pending invitation for an email address to join a workspace.
 *
 * Re-inviting a still-pending address refreshes the row instead of failing. The token is
 * not set here — SendWorkspaceInvitationEmail generates it, so it never enters the queue.
 */
class InviteToWorkspaceAction
{
    /**
     * @param  User  $user
     * @param  Workspace  $workspace
     * @param  string  $email
     * @return WorkspaceInvitation With `token_hash` still null until the listener runs.
     */
    public function handle(User $user, Workspace $workspace, string $email): WorkspaceInvitation
    {
        return DB::transaction(function () use ($workspace, $user, $email) {
            $workspace = WorkspacePeople::lock($workspace, $user);
            abort_if($workspace->roster()->wherePivotNull('removed_at')->where('email', $email)->exists(), 409);
            $previous = $workspace->invitations()->pending()->where('email', $email)->first();
            $invitation = WorkspaceInvitation::updateOrCreate(
                [
                    'workspace_id' => $workspace->id,
                    'email' => $email,
                    'accepted_at' => null,
                ],
                [
                    'revision' => ($previous?->revision ?? 0) + 1,
                    'token_hash' => null,
                    'invited_by' => $user->id,
                    'expires_at' => now()->addHours((int) config('invitations.expiration_in_hours')),
                ]
            );

            WorkspacePeople::record($workspace, $user, $previous ? 'resend' : 'invite', $email);

            return $invitation;
        });
    }
}
