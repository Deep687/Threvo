<?php

namespace App\Http\Controllers;

use App\Actions\User\UpdateProfileAction;
use App\Enums\EmailVerificationOutcome;
use App\Http\Requests\CreateUserRequest;
use App\Http\Requests\LoginUserRequest;
use App\Http\Requests\ResendVerificationRequest;
use App\Http\Requests\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AdminAccess;
use App\Services\AuthService;
use App\Services\TokenService;
use App\Traits\ApiResponser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Handles authentication-related requests like registration, login, logout, and token refreshing.
 */
class AuthController extends Controller
{
    use ApiResponser;

    /**
     * @param  AuthService  $authService
     * @param  TokenService  $tokenService
     * @param  UpdateProfileAction  $updateProfileAction
     */
    public function __construct(
        private AuthService $authService,
        private TokenService $tokenService,
        private UpdateProfileAction $updateProfileAction
    ) {}

    /**
     * Register a new user.
     *
     * @param  CreateUserRequest  $request
     * @return JsonResponse
     */
    public function register(CreateUserRequest $request): JsonResponse
    {
        $validatedData = $request->validated();

        $user = $this->authService->register($validatedData, $validatedData['next'] ?? null);

        return $this->success([
            'user' => new UserResource($user),
        ], 201, 'User registered successfully');
    }

    /**
     * Authenticate a user and return tokens.
     *
     * @param  LoginUserRequest  $request
     * @return JsonResponse
     */
    public function login(LoginUserRequest $request, AdminAccess $admin): JsonResponse
    {
        $validated = $request->validated();
        $candidate = $this->authService->attemptLogin($validated);
        if (! $candidate) {
            return $this->error(null, 401, 'Invalid credentials');
        }

        return DB::transaction(function () use ($candidate, $validated, $admin) {
            $user = User::lockForUpdate()->find($candidate->id);
            if (! $user || $user->suspended_at || $candidate->password !== $user->password) {
                return $this->error(null, 401, 'Invalid credentials');
            }
            if ($user->isSuperAdmin()) {
                if (! $user->hasVerifiedEmail() || ! $user->getRawOriginal('admin_totp_secret')) {
                    return $this->error(null, 401, 'Invalid credentials');
                }
                if (! isset($validated['otp'])) {
                    return $this->success(['mfa_required' => true], 202, 'Authenticator code required');
                }
                if (! $admin->consume($user, $validated['otp'])) {
                    AdminAccess::record($user, 'mfa_failed', 'users', $user->id);

                    return $this->error(null, 401, 'Invalid credentials');
                }
                $token = $user->createToken('admin', [AdminAccess::ABILITY], now()->addMinutes(AdminAccess::MINUTES));
                AdminAccess::record($user, 'admin_login', 'users', $user->id);
                $tokens = ['access_token' => $token->plainTextToken, 'access_expires_in' => AdminAccess::MINUTES * 60];
            } else {
                $tokens = $this->tokenService->generateToken($user);
            }

            return $this->success(['user' => new UserResource($user), ...$tokens], 200, 'User logged in successfully');
        });
    }

    /**
     * Log out the authenticated user by invalidating their tokens.
     *
     * @param  Request  $request
     * @return JsonResponse
     */
    public function logout(Request $request): JsonResponse
    {

        $this->authService->attemptLogout($request->bearerToken());

        return $this->success(null, 200, 'Logged out successfully');
    }

    /**
     * Refresh the authentication tokens for the currently authenticated user.
     *
     * @param  Request  $request
     * @return JsonResponse
     */
    public function refresh(Request $request): JsonResponse
    {
        // Serialize rotation and issuance against suspension, always locking the user first.
        return DB::transaction(function () use ($request) {
            $user = User::lockForUpdate()->find($request->user()->id);
            if (! $user || $user->suspended_at || $user->isSuperAdmin()
                || ! ($rotated = $this->authService->invalidateTokensAfterRefresh($request))) {
                return $this->error(null, 401, 'Refresh token is no longer valid');
            }
            $tokens = $this->tokenService->generateToken($user, $rotated->session_started_at);

            return $this->success(['user' => new UserResource($user), ...$tokens], 200, 'Token refreshed successfully');
        });
    }

    /**
     * Get the currently authenticated user.
     *
     * @param  Request  $request
     * @return JsonResponse
     */
    public function me(Request $request): JsonResponse
    {
        return $this->success([
            'user' => new UserResource($request->user()),
        ]);
    }

    /**
     * Update the currently authenticated user's profile.
     *
     * @param  UpdateProfileRequest  $request
     * @return JsonResponse
     */
    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $this->updateProfileAction->handle(
            $request->user(),
            $request->validated(),
            $request->file('avatar')
        );

        return $this->success([
            'user' => new UserResource($user),
        ], 200, 'Profile updated successfully');
    }

    /**
     * Confirm a user's email address from a signed verification link.
     *
     * @param  Request  $request
     * @param  int  $id
     * @param  string  $hash
     * @return JsonResponse
     */
    public function verifyEmail(Request $request, int $id, string $hash): JsonResponse
    {
        $outcome = $this->authService->verifyEmail($id, $hash);

        return $outcome === EmailVerificationOutcome::Invalid
            ? $this->error(null, $outcome->status(), $outcome->message())
            : $this->success(null, $outcome->status(), $outcome->message());
    }

    /**
     * Resend the email verification notification to the authenticated user.
     *
     * @param  ResendVerificationRequest  $request
     * @return JsonResponse
     */
    public function resendVerificationEmail(ResendVerificationRequest $request): JsonResponse
    {
        $sent = $this->authService->resendVerificationEmail(
            $request->user(),
            $request->validated('next')
        );

        return $sent
            ? $this->success(null, 200, 'Verification email sent')
            : $this->success(null, 200, 'Email already verified');
    }
}
