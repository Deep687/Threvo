<?php

namespace App\Http\Controllers;

use App\Actions\Workspace\UpdateWorkspacePeopleAction;
use App\Http\Requests\ListWorkspacePeopleRequest;
use App\Http\Requests\UpdateWorkspacePeopleRequest;
use App\Http\Resources\WorkspacePeopleResource;
use App\Models\Workspace;
use App\Services\WorkspacePeopleQuery;
use Illuminate\Http\Response;

class WorkspacePeopleController extends Controller
{
    public function index(
        ListWorkspacePeopleRequest $request,
        Workspace $workspace,
        WorkspacePeopleQuery $query,
    ): WorkspacePeopleResource {
        $people = $query->fetch($workspace, $request->validated());

        return new WorkspacePeopleResource($people);
    }

    public function update(
        UpdateWorkspacePeopleRequest $request,
        Workspace $workspace,
        UpdateWorkspacePeopleAction $action,
    ): Response {
        $action->handle($workspace, $request->user(), $request->validated());

        return response()->noContent();
    }
}
