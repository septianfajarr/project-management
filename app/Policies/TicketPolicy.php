<?php

namespace App\Policies;

use App\Models\Ticket;
use App\Models\User;

class TicketPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isItSupport();
    }

    public function view(User $user, Ticket $ticket): bool
    {
        return $user->isItSupport()
            || $ticket->requester_id === $user->id
            || $ticket->assignee_id === $user->id
            || $this->manages($user, $ticket);
    }

    public function create(User $user): bool
    {
        return $user->isItSupport();
    }

    public function update(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser()
            || $ticket->requester_id === $user->id
            || $this->manages($user, $ticket);
    }

    public function assign(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser() || $this->manages($user, $ticket);
    }

    public function updateStatus(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser()
            || $ticket->assignee_id === $user->id
            || $this->manages($user, $ticket);
    }

    public function delete(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser()
            || ($user->role === User::ROLE_MANAGER && $this->sameDepartment($user, $ticket));
    }

    public function comment(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser()
            || $ticket->requester_id === $user->id
            || $ticket->assignee_id === $user->id;
    }

    public function reopen(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser()
            || $ticket->requester_id === $user->id
            || ($user->role === User::ROLE_MANAGER && $this->sameDepartment($user, $ticket));
    }

    public function triage(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser() || $this->manages($user, $ticket);
    }

    public function queueCall(User $user, Ticket $ticket): bool
    {
        return $user->isSuperuser() || $this->manages($user, $ticket);
    }

    public function rateCsat(User $user, Ticket $ticket): bool
    {
        // CSAT belongs to the requester only, never to an administrator acting on their behalf.
        return $ticket->requester_id === $user->id;
    }

    private function manages(User $user, Ticket $ticket): bool
    {
        return $this->sameDepartment($user, $ticket)
            && ($user->role === User::ROLE_MANAGER || $user->manage_ticket);
    }

    private function sameDepartment(User $user, Ticket $ticket): bool
    {
        return $user->department_id !== null && $ticket->department_id === $user->department_id;
    }
}
