<?php

namespace App\Http\Resources;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WorkspacePeopleResource extends JsonResource
{
    public static $wrap = null;

    public function toArray(Request $request): array
    {
        $page = $this->resource['records'];

        return [
            'items' => $page->items(),
            'page' => $page->currentPage(),
            'pages' => $page->lastPage(),
            'total' => $page->total(),
            'active' => $this->resource['active'],
            'pending' => $this->resource['pending'],
            'replies' => $this->resource['replies'],
        ];
    }

    public function withResponse(Request $request, JsonResponse $response): void
    {
        $response->header('Cache-Control', 'private, no-store');
    }
}
