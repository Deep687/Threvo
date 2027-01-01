<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Workspace;
use App\Services\AdminAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class AdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $input = $request->validate([
            'tab' => 'sometimes|in:users,workspaces,audit',
            'page' => 'sometimes|integer|min:1|max:100000',
            'q' => 'nullable|string|max:100',
        ]);
        $tab = $input['tab'] ?? 'users';
        $search = trim($input['q'] ?? '');
        $query = match ($tab) {
            'users' => User::select('id', 'name', 'email', 'role', 'suspended_at', 'email_verified_at')
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q->whereLike('name', "%{$search}%")->orWhereLike('email', "%{$search}%"))),
            'workspaces' => Workspace::select('id', 'name', 'owner_id', 'suspended_at')
                ->with('owner:id,email')->withCount('members')
                ->when($search !== '', fn ($q) => $q->whereLike('name', "%{$search}%")),
            'audit' => DB::table('admin_events')->leftJoin('users', 'users.id', '=', 'admin_events.actor_id')
                ->select('admin_events.*', 'users.email as actor'),
        };
        $records = $query->orderByDesc($tab === 'audit' ? 'admin_events.id' : 'id')->paginate(15);
        $usage = DB::table('conversation_messages')->where('role', 'assistant')
            ->where('created_at', '>=', now()->subDays(30))
            ->selectRaw("count(*) as replies, coalesce(sum((usage->>'prompt_tokens')::bigint),0) as input, coalesce(sum((usage->>'output_tokens')::bigint),0) as output")
            ->first();
        $in = config('admin.input_per_million');
        $out = config('admin.output_per_million');
        $cost = is_numeric($in) && is_numeric($out) && $in >= 0 && $out >= 0
            ? round(($usage->input * $in + $usage->output * $out) / 1000000, 4) : null;

        return response()->json([
            'tab' => $tab, 'items' => $records->items(), 'page' => $records->currentPage(),
            'pages' => $records->lastPage(), 'total' => $records->total(),
            'expires_at' => $request->user()->currentAccessToken()->expires_at,
            'summary' => [
                'users' => User::count(), 'suspended' => User::whereNotNull('suspended_at')->count(),
                'workspaces' => Workspace::count(), 'paused' => Workspace::whereNotNull('suspended_at')->count(),
                'replies' => (int) $usage->replies, 'input' => (int) $usage->input,
                'output' => (int) $usage->output, 'cost' => $cost,
            ],
        ])->header('Cache-Control', 'no-store, private');
    }

    public function access(Request $request, string $type, int $id): JsonResponse
    {
        $input = $request->validate(['suspended' => 'required|boolean', 'reason' => 'required|string|min:5|max:500']);
        $suspend = (bool) $input['suspended'];
        DB::transaction(function () use ($request, $type, $id, $input, $suspend) {
            $target = ($type === 'users' ? User::query() : Workspace::query())->lockForUpdate()->findOrFail($id);
            abort_if($target instanceof User && $target->isSuperAdmin(), 403, 'Administrator accounts require operator access.');
            abort_if((bool) $target->suspended_at === $suspend, 409, 'Access has already changed. Refresh the list.');
            $target->forceFill(['suspended_at' => $suspend ? now() : null])->save();
            if ($target instanceof User) {
                AdminAccess::revoke($target);
            }
            AdminAccess::record($request->user(), $suspend ? 'suspended' : 'restored', $type, $id, trim($input['reason']));
        });

        return response()->json(['ok' => true])->header('Cache-Control', 'no-store');
    }
}
