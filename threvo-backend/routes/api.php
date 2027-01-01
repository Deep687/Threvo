<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AdminSetupController;
use App\Http\Controllers\AskController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceInvitationController;
use App\Http\Controllers\WorkspacePeopleController;
use App\Http\Middleware\AccountAccess;
use Illuminate\Support\Facades\Route;

/*
    |--------------------------------------------------------------------------
    | Authentication
    |--------------------------------------------------------------------------
    */

Route::prefix('admin-setup')->name('admin-setup.')
    ->middleware('throttle:20,1,setup')
    ->controller(AdminSetupController::class)->group(function () {
        Route::post('/activate', 'activate')->name('activate');
        Route::post('/resume', 'resume')->name('resume');
        Route::post('/pair', 'pair')->name('pair');
        Route::post('/complete', 'complete')->middleware('throttle:6,1,setup-otp')->name('complete');
    });

Route::prefix('auth')->group(function () {

    Route::post('/register', [AuthController::class, 'register'])
        ->middleware('throttle:auth')
        ->name('auth.register');

    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:auth')
        ->name('auth.login');

    Route::post('/logout', [AuthController::class, 'logout'])
        ->middleware('throttle:session-token')
        ->name('auth.logout');

    Route::get('/email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])
        ->middleware(['signed', 'throttle:verify-email'])
        ->name('verification.verify');

    Route::middleware(['auth:sanctum', AccountAccess::class])->group(function () {

        Route::get('/me', [AuthController::class, 'me'])->name('auth.me');
        Route::put('/me', [AuthController::class, 'update'])->name('auth.update');

        Route::post('/email/resend', [AuthController::class, 'resendVerificationEmail'])
            ->middleware('throttle:verify-resend')
            ->name('verification.resend');
    });
});

/**
 * Token refresh auth
 */
Route::post('/auth/refresh', [AuthController::class, 'refresh'])
    ->name('auth.refresh')->middleware(['throttle:session-token', 'SanctumRefresh']);
/*
    |--------------------------------------------------------------------------
    | Workspace invitations
    |--------------------------------------------------------------------------
    */

/**
 * The preview sits outside the auth group because the invitee typically has no account yet;
 * the unguessable token is the only credential it needs, and it grants nothing but a look at
 * the workspace name. Accepting stays behind `auth:sanctum` + `verified` — membership requires
 * a real, verified identity to attach to.
 */
Route::get('/workspaces/invitations/{token}', [WorkspaceInvitationController::class, 'show'])
    ->middleware('throttle:invitations')
    ->name('workspaces.invitations.show');

Route::post('/workspaces/invitations/{token}/accept', [WorkspaceInvitationController::class, 'accept'])
    ->middleware(['auth:sanctum', AccountAccess::class, 'verified', 'throttle:invitations'])
    ->name('workspaces.invitations.accept');

/*
    |--------------------------------------------------------------------------
    | Workspaces
    |--------------------------------------------------------------------------
    */

Route::middleware(['auth:sanctum', AccountAccess::class, 'verified'])->group(function () {

    Route::get('/workspaces/{workspace}/people', [WorkspacePeopleController::class, 'index'])->name('workspaces.people');
    Route::patch('/workspaces/{workspace}/people', [WorkspacePeopleController::class, 'update'])->middleware('throttle:30,1')->name('workspaces.people.update');

    Route::get('/workspaces/{workspace}/members', [WorkspaceController::class, 'members'])->name('workspaces.members');

    Route::get('/workspaces/{workspace}/invitations', [WorkspaceInvitationController::class, 'index'])
        ->name('workspaces.invitations.index');

    Route::post('/workspaces/{workspace}/invitations', [WorkspaceInvitationController::class, 'store'])
        ->middleware('throttle:invitations')->name('workspaces.invitations.store');

    Route::apiResource('workspaces', WorkspaceController::class);
});

/*
    |--------------------------------------------------------------------------
    | Documents, asking & conversations
    |--------------------------------------------------------------------------
    |
    | Scoped bindings: `{document}` resolves only through `$workspace->documents()`, so another
    | tenant's document id is a 404 even to a user who passes this workspace's policy.
    */

Route::middleware(['auth:sanctum', AccountAccess::class, 'verified'])->scopeBindings()->group(function () {

    Route::get('/workspaces/{workspace}/documents', [DocumentController::class, 'index'])
        ->name('workspaces.documents.index');

    Route::post('/workspaces/{workspace}/documents', [DocumentController::class, 'store'])
        ->middleware('throttle:uploads')
        ->name('workspaces.documents.store');

    Route::get('/workspaces/{workspace}/documents/{document}', [DocumentController::class, 'show'])
        ->name('workspaces.documents.show');

    Route::get('/workspaces/{workspace}/documents/{document}/preview', [DocumentController::class, 'preview'])
        ->name('workspaces.documents.preview');

    Route::patch('/workspaces/{workspace}/documents/{document}', [DocumentController::class, 'update'])
        ->name('workspaces.documents.update');

    Route::delete('/workspaces/{workspace}/documents/{document}', [DocumentController::class, 'destroy'])
        ->name('workspaces.documents.destroy');

    Route::get('/workspaces/{workspace}/conversations', [ConversationController::class, 'index'])
        ->name('workspaces.conversations.index');

    Route::get('/workspaces/{workspace}/conversations/{conversation}', [ConversationController::class, 'show'])
        ->name('workspaces.conversations.show');

    Route::delete('/workspaces/{workspace}/conversations/{conversation}', [ConversationController::class, 'destroy'])
        ->name('workspaces.conversations.destroy');

    Route::post('/workspaces/{workspace}/ask', AskController::class)
        ->middleware('throttle:ask')
        ->name('workspaces.ask');
});

/*
    |--------------------------------------------------------------------------
    | Users
    |--------------------------------------------------------------------------
    */

Route::middleware(['auth:sanctum', AccountAccess::class, 'verified'])->group(function () {

    Route::get('/users/{user}', [UserController::class, 'show'])->name('users.show');
});

Route::prefix('admin')->name('admin.')->middleware(['auth:sanctum', AccountAccess::class, 'verified', 'throttle:60,1'])->group(function () {
    Route::get('/', [AdminController::class, 'index'])->name('overview');
    Route::patch('/{type}/{id}', [AdminController::class, 'access'])->whereIn('type', ['users', 'workspaces'])->whereNumber('id')->name('access');
});
