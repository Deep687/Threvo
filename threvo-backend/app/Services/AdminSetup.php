<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PragmaRX\Google2FA\Google2FA;
use stdClass;

class AdminSetup
{
    public function __construct(
        private Google2FA $totp,
        private AdminAccess $access,
    ) {}

    /** Only the trusted operator command issues grants. No HTTP route can mint one. */
    public function issue(?string $email): ?string
    {
        return DB::transaction(function () use ($email) {
            if (! $this->available($this->lock())) {
                return null;
            }

            $token = bin2hex(random_bytes(32));
            DB::table('admin_setup')->where('id', 1)->update([
                'email' => $email,
                'invitation_hash' => hash('sha256', $token),
                'session_hash' => null,
                'encrypted_secret' => null,
                'expires_at' => now()->addMinutes(30),
            ]);

            return $token;
        });
    }

    public function activate(#[\SensitiveParameter] string $invitation): array
    {
        return DB::transaction(function () use ($invitation) {
            $grant = $this->lock();
            $this->verify($grant, $grant->invitation_hash, $invitation);

            $session = bin2hex(random_bytes(32));
            $expiry = now()->addMinutes(15);
            DB::table('admin_setup')->where('id', 1)->update([
                'invitation_hash' => null,
                'session_hash' => hash('sha256', $session),
                'encrypted_secret' => Crypt::encryptString($this->totp->generateSecretKey(32)),
                'expires_at' => $expiry,
            ]);

            return ['session' => $session, 'email' => $grant->email, 'expires_at' => $expiry];
        });
    }

    public function resume(#[\SensitiveParameter] string $session): array
    {
        $grant = DB::table('admin_setup')->find(1);
        $this->verify($grant, $grant->session_hash, $session);

        return ['email' => $grant->email, 'expires_at' => Carbon::parse($grant->expires_at)];
    }

    public function pairingKey(#[\SensitiveParameter] string $session, string $email): string
    {
        $grant = DB::table('admin_setup')->find(1);
        $this->verify($grant, $grant->session_hash, $session);
        $this->checkEmail($grant, $email);

        return Crypt::decryptString($grant->encrypted_secret);
    }

    public function complete(#[\SensitiveParameter] string $session, #[\SensitiveParameter] array $input): void
    {
        try {
            DB::transaction(function () use ($session, $input) {
                $grant = $this->lock();
                $this->verify($grant, $grant->session_hash, $session);
                $this->checkEmail($grant, $input['email']);

                $admin = new User;
                $admin->forceFill([
                    'name' => $input['name'],
                    'email' => $input['email'],
                    'password' => $input['password'],
                    'email_verified_at' => now(),
                    'role' => UserRole::SuperAdmin,
                    'admin_totp_secret' => Crypt::decryptString($grant->encrypted_secret),
                    'admin_totp_step' => 0,
                ]);

                // consume persists only on success, including the time step used for enrollment.
                if (! $this->access->consume($admin, $input['otp'])) {
                    throw ValidationException::withMessages(['otp' => 'Check the code or wait for the next one.']);
                }

                AdminAccess::record($admin, 'admin_enrolled', 'users', $admin->id);
                self::close();
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'Use an unused email address.']);
        }
    }

    /** Console and browser enrollment share this lock and permanent completion marker. */
    public static function lock(): stdClass
    {
        return DB::table('admin_setup')->where('id', 1)->lockForUpdate()->firstOrFail();
    }

    public static function close(): void
    {
        DB::table('admin_setup')->where('id', 1)->whereNull('completed_at')->update([
            'completed_at' => now(),
            'session_hash' => null,
            'invitation_hash' => null,
            'encrypted_secret' => null,
            'email' => null,
            'expires_at' => null,
        ]);
    }

    private function available(stdClass $grant): bool
    {
        return ! $grant->completed_at
            && ! User::where('role', UserRole::SuperAdmin)->exists()
            && ! DB::table('admin_events')->where('action', 'admin_enrolled')->exists();
    }

    private function verify(stdClass $grant, ?string $digest, #[\SensitiveParameter] string $token): void
    {
        abort_unless($digest && hash_equals($digest, hash('sha256', $token))
            && $grant->expires_at && Carbon::parse($grant->expires_at)->isFuture()
            && $this->available($grant), 410);
    }

    private function checkEmail(stdClass $grant, string $email): void
    {
        if (($grant->email && $grant->email !== $email) || User::where('email', $email)->exists()) {
            throw ValidationException::withMessages(['email' => 'Use an unused email address authorized for this invitation.']);
        }
    }
}
