<?php

namespace App\Http\Middleware;

use App\Models\Workspace;
use App\Services\AdminAccess;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

final class AccountAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_if(! $user || $user->suspended_at, 401);
        $admin = $request->routeIs('admin.*');
        if ($admin || $user->isSuperAdmin()) {
            $token = $user->currentAccessToken();
            // Sanctum's wildcard and transient session grants do not prove MFA.
            abort_unless($user->isSuperAdmin() && $user->hasVerifiedEmail()
                && $user->getRawOriginal('admin_totp_secret')
                && $token instanceof PersonalAccessToken
                && $token->abilities === [AdminAccess::ABILITY]
                && $token->expires_at?->isFuture()
                && $token->created_at->gt(now()->subMinutes(AdminAccess::MINUTES)), 403);
            abort_unless($admin || $request->routeIs('auth.me'), 403);
        }
        $workspace = $request->route('workspace');
        abort_if($workspace instanceof Workspace && $workspace->suspended_at !== null, 404);

        return $next($request);
    }
}
