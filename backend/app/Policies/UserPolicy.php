<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\User;

class UserPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasAppRole(Role::Admin);
    }

    public function view(User $actor, User $target): bool
    {
        return $actor->is($target) || $actor->hasAppRole(Role::Admin);
    }

    public function create(User $actor): bool
    {
        return $actor->hasAppRole(Role::Admin);
    }

    public function update(User $actor, User $target): bool
    {
        return $actor->hasAppRole(Role::Admin);
    }

    /** An admin may not demote or deactivate themselves: the shop must never lose its last admin by accident. */
    public function changeAccess(User $actor, User $target): bool
    {
        return $actor->hasAppRole(Role::Admin) && ! $actor->is($target);
    }
}
