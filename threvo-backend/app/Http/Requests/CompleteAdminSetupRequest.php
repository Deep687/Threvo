<?php

namespace App\Http\Requests;

use App\Traits\NormalizesEmail;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class CompleteAdminSetupRequest extends FormRequest
{
    use NormalizesEmail;

    public function authorize(): bool
    {
        return (bool) $this->bearerToken();
    }

    public function rules(): array
    {
        $rules = [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:254'],
            'password' => ['bail', 'required', 'string', 'min:16', 'confirmed',
                function (string $attribute, string $value, Closure $fail) {
                    if (strlen($value) > 72 || str_contains($value, "\0")) {
                        $fail('Use a password of at most 72 bytes without null characters.');
                    }
                },
            ],
        ];

        if ($this->routeIs('admin-setup.complete')) {
            $rules['otp'] = ['required', 'string', 'regex:/^[0-9]{6}$/D'];
        }

        return $rules;
    }
}
