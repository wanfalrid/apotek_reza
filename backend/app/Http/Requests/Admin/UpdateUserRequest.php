<?php

namespace App\Http\Requests\Admin;

use App\Enums\Role;
use App\Http\Requests\Auth\RegisterRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        $target = $this->route('user');

        if (! Gate::allows('update', $target)) {
            return false;
        }

        // Role and active flag are access controls: an admin cannot change their own.
        if ($this->hasAny(['role', 'is_active']) && ! Gate::allows('changeAccess', $target)) {
            return false;
        }

        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('phone')) {
            $this->merge(['phone' => $this->filled('phone') ? preg_replace('/[\s\-().]/', '', (string) $this->input('phone')) : null]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:100'],
            'phone' => ['sometimes', 'nullable', 'string', 'regex:'.RegisterRequest::PHONE_REGEX],
            'password' => ['sometimes', Password::defaults()],
            'role' => ['sometimes', Rule::enum(Role::class)],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    protected function failedAuthorization(): void
    {
        throw new \Illuminate\Auth\Access\AuthorizationException('Anda tidak dapat mengubah role atau status akun Anda sendiri.');
    }
}
