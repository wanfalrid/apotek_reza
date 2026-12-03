<?php

namespace App\Policies;

use App\Enums\ConsultationStatus;
use App\Enums\Role;
use App\Models\Consultation;
use App\Models\User;

/**
 * Only the two participants read a session; admins read everything (read-only).
 * Pharmacists see the waiting queue (topic and subject) but not the messages until they take a session.
 */
class ConsultationPolicy
{
    public function view(User $user, Consultation $c): bool
    {
        return $c->isParticipant($user) || $user->hasAppRole(Role::Admin);
    }

    public function create(User $user): bool
    {
        return $user->hasAppRole(Role::Customer);
    }

    public function reply(User $user, Consultation $c): bool
    {
        if ($c->status === ConsultationStatus::Selesai) {
            return false;
        }
        if ($user->id === $c->user_id) {
            return true;
        }

        return $c->status === ConsultationStatus::Aktif && $c->pharmacist_id === $user->id && $user->hasAppRole(Role::Apoteker);
    }

    public function claim(User $user, Consultation $c): bool
    {
        return $user->hasAppRole(Role::Apoteker) && $c->status === ConsultationStatus::Menunggu;
    }

    public function close(User $user, Consultation $c): bool
    {
        if ($c->status === ConsultationStatus::Selesai) {
            return false;
        }
        // The buyer may withdraw a question nobody has picked up yet.
        if ($user->id === $c->user_id) {
            return $c->status === ConsultationStatus::Menunggu;
        }

        return $c->pharmacist_id === $user->id && $user->hasAppRole(Role::Apoteker);
    }
}
