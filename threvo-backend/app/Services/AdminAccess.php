<?php

namespace App\Services;

use App\Models\RefreshToken;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use PragmaRX\Google2FA\Google2FA;

final class AdminAccess
{
    public const ABILITY = 'platform:admin-mfa';

    public const MINUTES = 15;

    public function __construct(private Google2FA $totp) {}

    /** Caller holds the user row lock so concurrent logins cannot consume one code twice. */
    public function consume(User $user, #[\SensitiveParameter] string $code): bool
    {
        if (! $user->admin_totp_secret || ! preg_match('/^[0-9]{6}$/D', $code)) {
            return false;
        }
        $step = $this->totp->verifyKeyNewer($user->admin_totp_secret, $code, (int) $user->admin_totp_step, 1);
        if ($step === false) {
            return false;
        }
        $user->forceFill(['admin_totp_step' => $step])->save();

        return true;
    }

    public static function revoke(User $user): void
    {
        $user->tokens()->delete();
        RefreshToken::where('user_id', $user->id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
        if (config('session.driver') === 'database') {
            DB::table(config('session.table', 'sessions'))->where('user_id', $user->id)->delete();
        }
    }

    public static function record(User $actor, string $action, string $type, int $id, ?string $reason = null): void
    {
        DB::table('admin_events')->insert([
            'actor_id' => $actor->id, 'action' => $action,
            'target_type' => $type, 'target_id' => $id, 'reason' => $reason,
        ]);
    }
}
