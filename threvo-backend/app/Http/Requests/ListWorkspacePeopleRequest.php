<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ListWorkspacePeopleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('manageMembers', $this->route('workspace'));
    }

    public function rules(): array
    {
        return [
            'tab' => ['sometimes', 'in:members,invitations,activity'],
            'status' => ['sometimes', 'in:all,active,suspended,removed,admin'],
            'q' => ['nullable', 'string', 'max:100'],
            'page' => ['sometimes', 'integer', 'between:1,100000'],
        ];
    }
}
