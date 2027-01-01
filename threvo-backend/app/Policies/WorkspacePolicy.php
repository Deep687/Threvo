<?php

namespace App\Policies;

use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\Workspace;

/** Tenant access always depends on an active workspace membership. */
class WorkspacePolicy
{
    /**
     * Any authenticated user may ask for their workspaces, but the listing only ever returns
     * the ones they belong to — see `WorkspaceService::fetchMyWorkspaces()`. There is no
     * platform-wide workspace index, because private-only leaves nothing to browse.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Workspace $workspace): bool
    {
        return $workspace->hasMember($user);
    }

    /**
     * Only company registrants may create a workspace; invited employees join one, never found one.
     */
    public function create(User $user): bool
    {
        return $user->can_create_workspaces;
    }

    public function update(User $user, Workspace $workspace): bool
    {
        return $workspace->owner_id === $user->id;
    }

    public function delete(User $user, Workspace $workspace): bool
    {
        return $workspace->owner_id === $user->id;
    }

    public function manageMembers(User $user, Workspace $workspace): bool
    {
        return $workspace->owner_id === $user->id || $workspace->hasMemberWithRole($user, WorkspaceRole::Admin);
    }

    /**
     * Read the workspace's documents. Owners and members both qualify; a future read-only
     * Viewer role would qualify here too, which is why this is not an ownership check.
     */
    public function viewDocuments(User $user, Workspace $workspace): bool
    {
        return $workspace->hasMember($user);
    }

    public function uploadDocument(User $user, Workspace $workspace): bool
    {
        return $this->manageMembers($user, $workspace);
    }

    public function updateDocument(User $user, Workspace $workspace): bool
    {
        return $workspace->owner_id === $user->id;
    }

    public function manageMember(User $actor, Workspace $workspace, User $target, string $action): bool
    {
        if ($target->is($actor) || $workspace->owner_id === $target->id) {
            return false;
        }

        if ($workspace->owner_id === $actor->id) {
            return true;
        }

        return $workspace->hasMemberWithRole($actor, WorkspaceRole::Admin)
            && $target->pivot->role === WorkspaceRole::Member->value
            && in_array($action, ['suspend', 'restore', 'remove'], true);
    }

    public function deleteDocument(User $user, Workspace $workspace): bool
    {
        return $this->manageMembers($user, $workspace);
    }

    /**
     * Ask a grounded question against this workspace's documents.
     *
     * Passing this check is necessary but not sufficient: the retrieval query still filters
     * chunks by `workspace_id` and audience, so a bug here cannot on its own leak content.
     */
    public function ask(User $user, Workspace $workspace): bool
    {
        return $workspace->hasMember($user);
    }

    public function restore(User $user, Workspace $workspace): bool
    {
        return false;
    }

    public function forceDelete(User $user, Workspace $workspace): bool
    {
        return false;
    }
}
