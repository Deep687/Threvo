<?php

namespace Tests\Feature\Workspace;

use App\Events\WorkspaceInvitationCreated;
use App\Listeners\SendWorkspaceInvitationEmail;
use App\Models\Conversation;
use App\Models\Document;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceInvitation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WorkspacePeopleTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $admin;

    private User $employee;

    private Workspace $team;

    private string $path;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->owner = User::factory()->create();
        $this->admin = User::factory()->create();
        $this->employee = User::factory()->create();
        $this->team = Workspace::factory()->ownedBy($this->owner)->withMembers([$this->admin, $this->employee])->create();
        $this->path = '/api/workspaces/'.$this->team->id;
        Sanctum::actingAs($this->owner);
        $this->change('promote', $this->admin->id)->assertNoContent();
    }

    private function change(string $action, int $id, int $revision = 0)
    {
        return $this->patchJson($this->path.'/people', compact('action', 'id', 'revision') + ['reason' => 'Access review']);
    }

    public function test_admin_authority_is_local_and_protected(): void
    {
        Sanctum::actingAs($this->employee);
        $this->getJson($this->path.'/people?tab=activity')->assertForbidden();
        $this->change('promote', $this->employee->id)->assertForbidden();
        Sanctum::actingAs($this->admin);
        $this->getJson($this->path)->assertJsonPath('data.company_admin', true);
        $this->getJson($this->path.'/people?status=admin')->assertOk()->assertJsonPath('total', 1);
        $this->getJson($this->path.'/people?tab=activity')->assertOk()->assertJsonPath('items.0.action', 'promote');
        $this->getJson('/api/admin')->assertForbidden();
        $this->deleteJson($this->path)->assertForbidden();
        $this->change('suspend', $this->owner->id)->assertForbidden();
        $this->change('remove', $this->admin->id, 1)->assertForbidden();
        $this->change('promote', $this->employee->id)->assertForbidden();
        $this->change('remove', User::factory()->create()->id)->assertNotFound();
        $other = Workspace::factory()->withMembers([$this->admin])->create();
        $this->getJson('/api/workspaces/'.$other->id.'/people')->assertForbidden();
        Sanctum::actingAs($this->owner);
        $this->change('promote', $this->employee->id)->assertNoContent();
        Sanctum::actingAs($this->admin);
        $this->change('suspend', $this->employee->id, 1)->assertForbidden();
        Sanctum::actingAs($this->owner);
        $this->change('demote', $this->admin->id, 1)->assertNoContent();
        Sanctum::actingAs($this->admin);
        $this->getJson($this->path.'/people')->assertForbidden();
    }

    public function test_suspension_blocks_tenant_data_and_replay_without_affecting_other_memberships(): void
    {
        $other = Workspace::factory()->withMembers([$this->employee])->create();
        $chat = Conversation::factory()->create(['workspace_id' => $this->team->id, 'user_id' => $this->employee->id]);
        Sanctum::actingAs($this->admin);
        $this->patchJson($this->path.'/people', ['action' => 'suspend', 'id' => $this->employee->id, 'revision' => 0])->assertUnprocessable();
        $this->change('suspend', $this->employee->id)->assertNoContent();
        $this->change('remove', $this->employee->id)->assertConflict();
        $this->postJson($this->path.'/invitations', ['email' => $this->employee->email])->assertUnprocessable();
        $this->getJson($this->path.'/people?status=suspended')->assertJsonPath('total', 1);
        Sanctum::actingAs($this->employee);
        foreach (['', '/members', '/documents', '/conversations', '/conversations/'.$chat->id] as $suffix) {
            $this->getJson($this->path.$suffix)->assertForbidden();
        }
        $this->postJson($this->path.'/ask', ['question' => 'What is the policy?'])->assertForbidden();
        $this->getJson('/api/workspaces')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $other->id);
        Sanctum::actingAs($this->admin);
        $this->change('restore', $this->employee->id, 1)->assertNoContent();
        Sanctum::actingAs($this->employee);
        $this->getJson($this->path)->assertOk();
    }

    public function test_removed_admin_requires_new_invitation_and_rejoins_as_employee(): void
    {
        $this->change('remove', $this->admin->id, 1)->assertNoContent();
        $this->change('restore', $this->admin->id, 2)->assertNotFound();
        $this->getJson($this->path.'/people?status=removed')->assertJsonPath('total', 1);
        $this->postJson($this->path.'/invitations', ['email' => $this->admin->email])->assertCreated();
        $this->team->invitations()->firstOrFail()->update(['token_hash' => hash('sha256', 'new-token')]);
        Sanctum::actingAs($this->admin);
        $this->getJson('/api/workspaces')->assertJsonPath('restricted', true)->assertJsonCount(0, 'data');
        $this->postJson('/api/workspaces/invitations/new-token/accept')->assertOk()->assertJsonPath('data.company_admin', false);
        $this->getJson($this->path.'/people')->assertForbidden();
    }

    public function test_invites_rotate_and_revocation_is_tenant_scoped(): void
    {
        Sanctum::actingAs($this->admin);
        $invite = WorkspaceInvitation::factory()->token('old-link')->create(['workspace_id' => $this->team->id]);
        $this->postJson($this->path.'/invitations', ['email' => $invite->email])->assertCreated();
        $this->getJson('/api/workspaces/invitations/old-link')->assertNotFound();
        $this->getJson($this->path.'/people?tab=invitations')->assertJsonMissingPath('items.0.token_hash');
        $this->change('revoke', $invite->id)->assertConflict();
        $this->change('revoke', WorkspaceInvitation::factory()->create()->id)->assertNotFound();
        $this->change('revoke', $invite->id, 1)->assertNoContent();
        $this->assertDatabaseMissing('workspace_invitations', ['id' => $invite->id]);
    }

    public function test_stale_email_jobs_cannot_reissue_revoked_or_replaced_links(): void
    {
        $invite = WorkspaceInvitation::factory()->create(['workspace_id' => $this->team->id]);
        $stale = new WorkspaceInvitationCreated($invite, $this->owner);
        $invite->update(['revision' => 1, 'token_hash' => null]);

        $listener = app(SendWorkspaceInvitationEmail::class);
        $listener->handle($stale);
        $this->assertNull($invite->refresh()->token_hash);

        $pending = new WorkspaceInvitationCreated($invite, $this->owner);
        $this->change('revoke', $invite->id, 1)->assertNoContent();
        $listener->handle($pending);
        Mail::assertNothingSent();
    }

    public function test_member_search_and_audit_queries_are_tenant_scoped(): void
    {
        $outside = User::factory()->create();
        $other = Workspace::factory()->ownedBy($this->owner)->withMembers([$outside])->create();
        $this->patchJson("/api/workspaces/{$other->id}/people", [
            'action' => 'suspend',
            'id' => $outside->id,
            'revision' => 0,
            'reason' => 'Confidential review',
        ])->assertNoContent();

        Sanctum::actingAs($this->admin);
        $this->getJson($this->path.'/people?q='.urlencode($outside->email))
            ->assertOk()->assertJsonPath('total', 0);
        $this->getJson($this->path.'/people?tab=activity')
            ->assertOk()->assertDontSee('Confidential review')->assertDontSee($outside->email);
    }

    public function test_admin_can_manage_shared_documents_only(): void
    {
        Storage::fake(config('filesystems.documents'));
        Sanctum::actingAs($this->admin);
        $base = $this->path.'/documents';
        $secret = Document::factory()->ownersOnly()->create(['workspace_id' => $this->team->id]);
        $shared = Document::factory()->create(['workspace_id' => $this->team->id]);
        $this->getJson($base)->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $shared->id);
        $this->getJson($base.'/'.$secret->id.'/preview')->assertNotFound();
        $this->deleteJson($base.'/'.$secret->id)->assertNotFound();
        $this->patchJson($base.'/'.$shared->id, ['audience' => 'owners'])->assertForbidden();
        $this->postJson($base, ['file' => UploadedFile::fake()->createWithContent('test.txt', 'Company policy'), 'audience' => 'owners'])->assertForbidden();
        $this->deleteJson($base.'/'.$shared->id)->assertOk();
    }
}
