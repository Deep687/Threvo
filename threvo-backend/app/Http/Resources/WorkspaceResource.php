<?php

namespace App\Http\Resources;

use App\Enums\WorkspaceRole;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Workspace
 */
class WorkspaceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'avatar' => $this->avatar,
            'company_admin' => $this->pivot
                ? $this->pivot->role === WorkspaceRole::Admin->value
                : $this->roleOf($request->user()) === WorkspaceRole::Admin,
            'owner_id' => $this->owner_id,
            'is_owner' => $this->owner_id === $request->user()->id,
            'created_at' => $this->created_at,
        ];
    }
}
