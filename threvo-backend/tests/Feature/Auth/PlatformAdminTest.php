<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Models\Conversation;
use App\Models\ConversationMessage;
use App\Models\User;
use App\Models\Workspace;
use App\Services\AdminAccess;
use App\Services\TokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class PlatformAdminTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Google2FA $totp;

    private string $secret;

    protected function setUp(): void
    {
        parent::setUp();
        $this->totp = new Google2FA;
        $this->secret = $this->totp->generateSecretKey(32);
        $this->admin = User::factory()->create(['role' => UserRole::SuperAdmin, 'admin_totp_secret' => $this->secret]);
    }

    public function test_console_enrollment_requires_verified_factor_and_protects_existing_accounts(): void
    {
        $email = 'operator@example.test';
        $this->partialMock(Google2FA::class, function ($mock) {
            $mock->shouldReceive('generateSecretKey')->with(32)->andReturn($this->secret);
        });
        $this->artisan('admin:provision', ['email' => $email])
            ->expectsConfirmation("Have you verified the operator identity and ownership of {$email}?", 'yes')
            ->expectsQuestion('Name', 'Operator')
            ->expectsQuestion('New password (16–72 bytes)', 'test-password-long')
            ->expectsQuestion('Confirm password', 'test-password-long')
            ->expectsQuestion('Current authenticator code', $this->totp->getCurrentOtp($this->secret))
            ->assertSuccessful();
        $operator = User::whereEmail($email)->firstOrFail();
        $this->assertTrue($operator->isSuperAdmin());
        $this->assertDatabaseHas('admin_events', ['actor_id' => $operator->id, 'action' => 'admin_enrolled']);
        $this->artisan('admin:provision', ['email' => $email])->assertFailed();
        $this->artisan('admin:provision', ['email' => User::factory()->create()->email, '--rotate' => true])->assertFailed();
    }

    private function login(): string
    {
        return $this->postJson('/api/auth/login', ['email' => $this->admin->email, 'password' => 'password',
            'otp' => $this->totp->getCurrentOtp($this->secret)])->assertOk()
            ->assertJsonPath('data.user.role', 'super_admin')->assertJsonMissingPath('data.refresh_token')
            ->assertDontSee($this->secret)->json('data.access_token');
    }

    private function asToken(string $token): self
    {
        Auth::forgetGuards();

        return $this->withToken($token);
    }

    public function test_mfa_is_required_and_codes_cannot_be_replayed(): void
    {
        $body = ['email' => $this->admin->email, 'password' => 'password'];
        $this->postJson('/api/auth/login', $body)->assertStatus(202)->assertJsonPath('data.mfa_required', true)->assertJsonMissingPath('data.access_token');
        $this->assertSame(0, $this->admin->tokens()->count());
        $code = $this->totp->getCurrentOtp($this->secret);
        $this->postJson('/api/auth/login', $body + ['otp' => $code === '999999' ? '888888' : '999999'])->assertUnauthorized();
        $token = $this->login();
        $this->postJson('/api/auth/login', $body + ['otp' => $code])->assertUnauthorized();
        $this->assertNotSame($this->secret, $this->admin->getRawOriginal('admin_totp_secret'));
        $this->asToken($token)->getJson('/api/admin')->assertOk();
        $this->travel(AdminAccess::MINUTES + 1)->minutes();
        $this->asToken($token)->getJson('/api/admin')->assertUnauthorized();
    }

    public function test_admin_access_requires_both_role_and_explicit_mfa_token(): void
    {
        $user = User::factory()->create();
        foreach ([$user->createToken('fake', [AdminAccess::ABILITY], now()->addMinutes(5)), $this->admin->createToken('legacy')] as $token) {
            $this->asToken($token->plainTextToken)->getJson('/api/admin')->assertForbidden();
            $this->asToken($token->plainTextToken)->patchJson('/api/admin/users/'.$user->id)->assertForbidden();
        }
        $this->admin->forceFill(['admin_totp_secret' => null])->save();
        $this->postJson('/api/auth/login', ['email' => $this->admin->email, 'password' => 'password'])->assertUnauthorized();
    }

    public function test_suspension_revokes_sessions_and_restoration_requires_login(): void
    {
        $account = User::factory()->create();
        $sessions = [app(TokenService::class)->generateToken($account), app(TokenService::class)->generateToken($account)];
        $token = $this->login();
        $path = '/api/admin/users/'.$account->id;
        $this->asToken($token)->patchJson($path, ['suspended' => true])->assertUnprocessable();
        $this->asToken($token)->patchJson('/api/admin/users/'.$this->admin->id, ['suspended' => true, 'reason' => 'self lock'])->assertForbidden();
        $this->asToken($token)->patchJson($path, ['suspended' => true, 'reason' => 'Account review'])->assertOk();
        $this->assertDatabaseHas('admin_events', ['actor_id' => $this->admin->id, 'reason' => 'Account review', 'target_id' => $account->id]);
        $this->assertSame(0, $account->tokens()->count());
        $this->assertDatabaseMissing('refresh_token', ['user_id' => $account->id, 'revoked_at' => null]);
        $this->postJson('/api/auth/login', ['email' => $account->email, 'password' => 'password'])->assertUnauthorized();
        $stale = $account->createToken('stale')->plainTextToken;
        $this->asToken($stale)->getJson('/api/auth/me')->assertUnauthorized();
        $this->asToken($token)->patchJson($path, ['suspended' => false, 'reason' => 'Review complete'])->assertOk();
        $this->asToken($stale)->getJson('/api/auth/me')->assertUnauthorized();
        foreach ($sessions as $session) {
            $this->asToken($session['access_token'])->getJson('/api/auth/me')->assertUnauthorized();
            $this->postJson('/api/auth/refresh', [], ['X-Refresh-Token' => $session['refresh_token']])->assertUnauthorized();
        }
        $this->postJson('/api/auth/login', ['email' => $account->email, 'password' => 'password'])->assertOk()->assertJsonPath('data.user.role', 'user');
    }

    public function test_workspace_suspension_and_aggregate_reporting_are_isolated(): void
    {
        $member = User::factory()->create();
        $workspace = Workspace::factory()->ownedBy($member)->create(['description' => 'private workspace note']);
        $thread = Conversation::factory()->for($member)->for($workspace)->create(['title' => 'private question']);
        ConversationMessage::factory()->for($thread)->assistant('secret response')->create(['usage' => ['prompt_tokens' => 100, 'output_tokens' => 20]]);
        config(['admin.input_per_million' => 1, 'admin.output_per_million' => 5]);
        $token = $this->login();
        $this->asToken($token)->getJson('/api/admin?tab=workspaces')->assertOk()->assertJsonPath('summary.input', 100)
            ->assertJsonPath('summary.cost', 0.0002)->assertDontSee('private workspace note')->assertDontSee('secret response')->assertDontSee('private question');
        $this->asToken($token)->getJson('/api/workspaces/'.$workspace->id.'/documents')->assertForbidden();
        $memberToken = $member->createToken('user')->plainTextToken;
        $path = '/api/admin/workspaces/'.$workspace->id;
        $this->asToken($token)->patchJson($path, ['suspended' => true, 'reason' => 'Pause workspace'])->assertOk();
        $this->asToken($memberToken)->getJson('/api/workspaces/'.$workspace->id.'/documents')->assertNotFound();
        $this->asToken($memberToken)->getJson('/api/workspaces')->assertJsonCount(0, 'data');
        $this->asToken($token)->patchJson($path, ['suspended' => false, 'reason' => 'Resume workspace'])->assertOk();
        $this->asToken($memberToken)->getJson('/api/workspaces/'.$workspace->id.'/documents')->assertOk();
        $this->asToken($token)->getJson('/api/admin?tab=audit')->assertOk()->assertSee('Pause workspace');
    }
}
