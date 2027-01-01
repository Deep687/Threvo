<?php

namespace App\Http\Controllers;

use App\Http\Requests\CompleteAdminSetupRequest;
use App\Services\AdminSetup;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class AdminSetupController extends Controller
{
    public function __construct(private AdminSetup $setup) {}

    private function privateResponse(array $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'private, no-store');
    }

    public function activate(Request $request): JsonResponse
    {
        return $this->privateResponse($this->setup->activate((string) $request->bearerToken()));
    }

    public function resume(Request $request): JsonResponse
    {
        return $this->privateResponse($this->setup->resume((string) $request->bearerToken()));
    }

    public function pair(CompleteAdminSetupRequest $request): JsonResponse
    {
        $key = $this->setup->pairingKey($request->bearerToken(), $request->validated('email'));

        return $this->privateResponse(['secret' => $key]);
    }

    public function complete(CompleteAdminSetupRequest $request): Response
    {
        $this->setup->complete($request->bearerToken(), $request->validated());

        return response()->noContent();
    }
}
