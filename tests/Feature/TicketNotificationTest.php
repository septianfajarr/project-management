<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Ticket;
use App\Models\User;
use App\Notifications\TicketNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TicketNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_assigning_a_ticket_notifies_the_assignee(): void
    {
        [$manager, $assignee, $ticket] = $this->setupTicket();

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/assign", ['assignee_id' => $assignee->id])
            ->assertRedirect();

        $this->assertSame(1, $assignee->unreadNotifications()->count());
        $this->assertSame(0, $manager->unreadNotifications()->count());
    }

    public function test_status_change_notifies_requester_and_assignee_except_actor(): void
    {
        [$manager, $assignee, $ticket, $requester] = $this->setupTicket();

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/status", ['status' => Ticket::STATUS_DONE])
            ->assertRedirect();

        $this->assertSame(1, $requester->unreadNotifications()->count());
        $this->assertSame(1, $assignee->unreadNotifications()->count());
        $this->assertSame(0, $manager->unreadNotifications()->count());
    }

    public function test_comment_notifies_the_other_party(): void
    {
        [, $assignee, $ticket, $requester] = $this->setupTicket();

        $this->actingAs($requester)
            ->post("/tickets/{$ticket->id}/comments", ['body' => 'Any update?'])
            ->assertRedirect();

        $this->assertSame(1, $assignee->unreadNotifications()->count());
        $this->assertSame(0, $requester->unreadNotifications()->count());
    }

    public function test_notification_can_be_opened_and_marked_as_read(): void
    {
        $user = User::factory()->create();
        $user->notify(new TicketNotification(['title' => 'Test notification', 'href' => '/tickets']));

        $notification = $user->unreadNotifications()->firstOrFail();

        $this->actingAs($user)
            ->get("/notifications/{$notification->id}/open")
            ->assertRedirect('/tickets');

        $this->assertNotNull($notification->refresh()->read_at);
    }

    public function test_user_cannot_open_another_users_notification(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $owner->notify(new TicketNotification(['title' => 'Private', 'href' => '/tickets']));

        $notification = $owner->unreadNotifications()->firstOrFail();

        $this->actingAs($other)->get("/notifications/{$notification->id}/open")->assertNotFound();
    }

    /**
     * @return array{0: User, 1: User, 2: Ticket, 3: User}
     */
    private function setupTicket(): array
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $assignee = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $requester = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);

        $ticket = Ticket::create([
            'subject' => 'Printer offline',
            'description' => 'The printer is offline.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $requester->id,
            'assignee_id' => $assignee->id,
            'department_id' => $department->id,
        ]);

        return [$manager, $assignee, $ticket, $requester];
    }
}
