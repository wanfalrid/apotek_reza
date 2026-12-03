<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Prescription;
use App\Models\User;

class PrescriptionPolicy
{
    /** The file and details: the patient who uploaded it, pharmacists, and admins. Nobody else. */
    public function view(User $user, Prescription $prescription): bool
    {
        return $user->id === $prescription->user_id || $user->hasAppRole(Role::Apoteker, Role::Admin);
    }

    public function create(User $user): bool
    {
        return $user->hasAppRole(Role::Customer);
    }
}
