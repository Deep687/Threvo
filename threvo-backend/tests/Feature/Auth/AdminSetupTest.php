<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Models\User;
use App\Services\AdminSetup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class AdminSetupTest extends TestCase
{
    use RefreshDatabase;

    private const DETAILS = [
        'name' => 'First Operator',
        'email' => 'admin@example.test',
        'password' => 'unique test passphrase',
        'password_confirmation' => 'unique test passphrase',
    ];

    private function start(?string $email = null): string
    {
        $token = app(AdminSetup::class)->issue($email);

        return $this->withToken($token)->postJson('/api/admin-setup/activate')
            ->assertOk()->assertHeaderContains('Cache-Control', 'no-store')->json('session');
    }

    public function test_enrollment_is_permanent_and_requires_fresh_mfa_to_log_in(): void
    {
        $session = $this->start();
        $secret = $this->withToken($session)->postJson('/api/admin-setup/pair', self::DETAILS)
            ->assertOk()->assertHeaderContains('Cache-Control', 'no-store')->json('secret');
        $this->assertDatabaseMissing('admin_setup', ['encrypted_secret' => $secret]);
        $this->assertDatabaseCount('users', 0);
        $code = (new Google2FA)->getCurrentOtp($secret);
        $body = self::DETAILS + ['otp' => $code];

        $this->postJson('/api/admin-setup/complete', $body)->assertNoContent();
        $this->postJson('/api/admin-setup/complete', $body)->assertGone();
        $this->postJson('/api/admin-setup/resume')->assertGone();
        $user = User::sole();
        $this->assertTrue($user->isSuperAdmin());
        $this->assertTrue(Hash::check($body['password'], $user->password));
        $this->assertDatabaseHas('admin_setup', ['session_hash' => null, 'encrypted_secret' => null, 'invitation_hash' => null]);
        $this->assertDatabaseHas('admin_events', ['actor_id' => $user->id, 'action' => 'admin_enrolled']);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->postJson('/api/auth/login', self::DETAILS)->assertStatus(202);
        $this->postJson('/api/auth/login', $body)->assertUnauthorized();
        $user->delete();
        $this->assertNull(app(AdminSetup::class)->issue(null));
    }

    public function test_setup_denies_missing_forged_used_and_expired_grants(): void
    {
        $this->postJson('/api/admin-setup/activate')->assertGone();
        $this->withToken(str_repeat('a', 64))->postJson('/api/admin-setup/pair', self::DETAILS)->assertGone();
        $service = app(AdminSetup::class);
        $old = $service->issue(null);
        $fresh = $service->issue(null);
        $this->withToken($old)->postJson('/api/admin-setup/activate')->assertGone();
        $session = $this->withToken($fresh)->postJson('/api/admin-setup/activate')->assertOk()->json('session');
        $this->postJson('/api/admin-setup/activate')->assertGone();
        $this->withToken($session)->postJson('/api/admin-setup/resume')->assertOk()->assertJsonMissingPath('secret');
        $this->travel(16)->minutes();
        $this->postJson('/api/admin-setup/complete', self::DETAILS + ['otp' => '111111'])->assertGone();
        $token = $service->issue(null);
        $this->travel(31)->minutes();
        $this->withToken($token)->postJson('/api/admin-setup/activate')->assertGone();
        $this->assertDatabaseCount('users', 0);
    }

    public function test_incorrect_code_invalid_password_and_existing_identity_never_create_an_admin(): void
    {
        $session = $this->start();
        $this->withToken($session)->postJson('/api/admin-setup/pair', ['password' => 'short'] + self::DETAILS)
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $secret = $this->postJson('/api/admin-setup/pair', self::DETAILS)->assertOk()->json('secret');
        $otp = (new Google2FA)->getCurrentOtp($secret);
        $this->postJson('/api/admin-setup/complete', self::DETAILS + ['otp' => $otp === '999999' ? '888888' : '999999'])
            ->assertUnprocessable()->assertJsonValidationErrors('otp');
        User::factory()->create(['email' => self::DETAILS['email']]);
        $this->postJson('/api/admin-setup/complete', self::DETAILS + ['otp' => $otp])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertFalse(User::sole()->isSuperAdmin());
        $this->assertDatabaseCount('admin_events', 0);
    }

    public function test_invitation_is_bound_to_address_and_existing_admin_closes_pending_sessions(): void
    {
        $session = $this->start('specific@example.test');
        $this->withToken($session)->postJson('/api/admin-setup/pair', self::DETAILS)
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->postJson('/api/admin-setup/complete', self::DETAILS + ['otp' => '123456'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        User::factory()->create(['role' => UserRole::SuperAdmin]);
        $this->postJson('/api/admin-setup/resume')->assertGone();
        $this->artisan('admin:setup-link')->assertFailed();
    }

    public function test_nonlocal_installations_require_https_and_preapproved_email(): void
    {
        config(['app.frontend_url' => 'http://app.example.test']);
        $this->artisan('admin:setup-link', ['--email' => self::DETAILS['email']])->assertFailed();
        config(['app.frontend_url' => 'https://app.example.test']);
        $this->artisan('admin:setup-link')->assertFailed();
        $this->artisan('admin:setup-link', ['--email' => self::DETAILS['email']])->assertSuccessful();
        $this->assertSame(self::DETAILS['email'], DB::table('admin_setup')->value('email'));
    }
}
