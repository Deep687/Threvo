<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateWorkspacePeopleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('manageMembers', $this->route('workspace'));
    }

    public function rules(): array
    {
        return [
            'action' => ['required', 'in:promote,demote,suspend,restore,remove,revoke'],
            'id' => ['required', 'integer:strict', 'min:1'],
            'revision' => ['required', 'integer:strict', 'min:0'],
            'reason' => ['required', 'string', 'between:5,500'],
        ];
    }
}
