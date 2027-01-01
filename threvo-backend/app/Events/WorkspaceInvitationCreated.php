<?php

namespace App\Events;

use App\Models\User;
use App\Models\WorkspaceInvitation;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class WorkspaceInvitationCreated
{
    use Dispatchable, SerializesModels;

    public int $revision = 0;

    public function __construct(
        public WorkspaceInvitation $invitation,
        public User $user
    ) {
        $this->revision = (int) $invitation->revision;
    }
}
