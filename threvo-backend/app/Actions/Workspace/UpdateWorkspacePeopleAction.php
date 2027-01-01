<?php

namespace App\Actions\Workspace;

use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\Workspace;
use App\Services\WorkspacePeople;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class UpdateWorkspacePeopleAction
{
    /** @param array{action:string,id:int,revision:int,reason:string} $input */
    public function handle(Workspace $workspace, User $actor, array $input): void
    {
        DB::transaction(function () use ($workspace, $actor, $input) {
            $current = WorkspacePeople::lock($workspace, $actor);

            $email = $input['action'] === 'revoke'
                ? $this->revokeInvitation($current, $input['id'], $input['revision'])
                : $this->updateMembership($current, $actor, $input);

            WorkspacePeople::record($current, $actor, $input['action'], $email, $input['reason']);
        });
    }

    private function revokeInvitation(Workspace $workspace, int $id, int $revision): string
    {
        $invitation = $workspace->invitations()->pending()->lockForUpdate()->findOrFail($id);

        abort_if($invitation->revision !== $revision, 409);
        $invitation->delete();

        return $invitation->email;
    }

    private function updateMembership(Workspace $workspace, User $actor, array $input): string
    {
        $target = $workspace->roster()->wherePivotNull('removed_at')->findOrFail($input['id']);
        $action = $input['action'];

        Gate::forUser($actor)->authorize('manageMember', [$workspace, $target, $action]);
        abort_if($target->pivot->revision !== $input['revision'], 409);

        $changes = $this->transition($target->pivot, $action);
        $changes['revision'] = $input['revision'] + 1;
        $workspace->roster()->updateExistingPivot($target->id, $changes);

        if (in_array($action, ['remove', 'suspend'], true)) {
            $workspace->invitations()->pending()->where('email', $target->email)->delete();
        }

        return $target->email;
    }

    private function transition(Pivot $membership, string $action): array
    {
        $active = $membership->suspended_at === null;
        $admin = $membership->role === WorkspaceRole::Admin->value;

        return match (true) {
            $action === 'promote' && $active && ! $admin => ['role' => WorkspaceRole::Admin->value],
            $action === 'demote' && $admin => ['role' => WorkspaceRole::Member->value],
            $action === 'suspend' && $active => ['suspended_at' => now()],
            $action === 'restore' && ! $active => ['suspended_at' => null],
            $action === 'remove' => [
                'removed_at' => now(),
                'suspended_at' => null,
                'role' => WorkspaceRole::Member->value,
            ],
            default => abort(409, 'This membership has changed. Refresh the list.'),
        };
    }
}
