<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use App\Services\AdminAccess;
use App\Services\AdminSetup;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

final class ProvisionAdmin extends Command
{
    protected $signature = 'admin:provision {email} {--rotate : Replace an existing administrator password and factor}';

    protected $description = 'Enroll a dedicated platform administrator on a trusted interactive console';

    public function handle(Google2FA $totp, AdminAccess $access): int
    {
        $email = Str::lower(trim($this->argument('email')));
        $rotate = $this->option('rotate');
        $existing = User::where('email', $email)->first();
        if (! $this->input->isInteractive() || ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || ($rotate ? ! $existing?->isSuperAdmin() : $existing !== null)) {
            $this->error('Use an interactive terminal and an unused email, or --rotate for a platform administrator.');

            return self::FAILURE;
        }
        if (! $this->confirm("Have you verified the operator identity and ownership of {$email}?")) {
            return self::FAILURE;
        }
        $name = $existing?->name ?? trim((string) $this->ask('Name'));
        $password = $this->secret('New password (16–72 bytes)');
        if (! $name || mb_strlen($name) > 255 || ! is_string($password) || strlen($password) < 16 || strlen($password) > 72
            || $password !== $this->secret('Confirm password')) {
            $this->error('Invalid name, password length or password confirmation.');

            return self::FAILURE;
        }
        $secret = $totp->generateSecretKey(32);
        $this->warn('Enter this setup key in a trusted authenticator (time-based, 6 digits, 30 seconds). Keep it private.');
        $this->line($secret);
        $code = (string) $this->secret('Current authenticator code');
        $ok = DB::transaction(function () use ($existing, $email, $name, $password, $secret, $code, $access) {
            AdminSetup::lock();
            $admin = $existing ? User::lockForUpdate()->findOrFail($existing->id) : new User;
            if ($existing && (! $admin->isSuperAdmin() || $admin->suspended_at)) {
                return false;
            }
            $admin->forceFill(['name' => $name, 'email' => $email, 'password' => $password,
                'role' => UserRole::SuperAdmin, 'email_verified_at' => now(),
                'admin_totp_secret' => $secret, 'admin_totp_step' => 0]);
            if (! $access->consume($admin, $code)) {
                return false;
            }
            AdminSetup::close();
            AdminAccess::revoke($admin);
            AdminAccess::record($admin, $existing ? 'credentials_rotated' : 'admin_enrolled', 'users', $admin->id);

            return true;
        });
        if (! $ok) {
            $this->error('Enrollment failed. No changes saved.');

            return self::FAILURE;
        }
        $this->info('Enrollment complete. Use the next authenticator code at /login.');

        return self::SUCCESS;
    }
}
