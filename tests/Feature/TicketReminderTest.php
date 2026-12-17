<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TicketReminderTest extends TestCase
{
    use RefreshDatabase;

    private function unclaimedTicket(Department $department, User $requester): Ticket
    {
        $ticket = Ticket::create([
            'subject' => 'Printer rusak',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $requester->id,
            'department_id' => $department->id,
        ]);

        $ticket->forceFill(['created_at' => now()->subDay()])->save();

        return $ticket;
    }

    public function test_unclaimed_ticket_gets_daily_reminders_to_staff_and_manager_for_three_days(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $requester = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $operatorElsewhere = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);

        $ticket = $this->unclaimedTicket($department, $requester);

        $this->artisan('tickets:remind-unclaimed')->assertSuccessful();

        // Staf dan manager satu department, tanpa pemohon/operator.
        $this->assertDatabaseCount('notifications', 2);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $manager->id]);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $staff->id]);
        $this->assertDatabaseMissing('notifications', ['notifiable_id' => $requester->id]);
        $this->assertDatabaseMissing('notifications', ['notifiable_id' => $operatorElsewhere->id]);
        $this->assertSame(1, $ticket->refresh()->reminder_count);

        // Hari yang sama tidak dikirim ulang.
        $this->artisan('tickets:remind-unclaimed')->assertSuccessful();
        $this->assertDatabaseCount('notifications', 2);

        // Hari berikutnya: pengingat 2, lalu 3, lalu berhenti.
        $this->travel(1)->days();
        $this->artisan('tickets:remind-unclaimed')->assertSuccessful();
        $this->assertSame(2, $ticket->refresh()->reminder_count);

        $this->travel(1)->days();
        $this->artisan('tickets:remind-unclaimed')->assertSuccessful();
        $this->assertSame(3, $ticket->refresh()->reminder_count);
        $this->assertDatabaseCount('notifications', 6);

        $this->travel(1)->days();
        $this->artisan('tickets:remind-unclaimed')->assertSuccessful();
        $this->assertSame(3, $ticket->refresh()->reminder_count);
        $this->assertDatabaseCount('notifications', 6);
    }

    public function test_new_or_finished_tickets_are_not_reminded(): void
    {
        $department = Department::create(['name' => 'IT']);
        User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $requester = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);

        $newTicket = Ticket::create([
            'subject' => 'Baru',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_LOW,
            'requester_id' => $requester->id,
            'department_id' => $department->id,
        ]);

        $doneTicket = $this->unclaimedTicket($department, $requester);
        $doneTicket->update(['status' => Ticket::STATUS_DONE]);

        $this->artisan('tickets:remind-unclaimed')->assertSuccessful();

        $this->assertDatabaseCount('notifications', 0);
        $this->assertSame(0, $newTicket->refresh()->reminder_count);
        $this->assertSame(0, $doneTicket->refresh()->reminder_count);
    }
}
