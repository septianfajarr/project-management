<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TicketingTest extends TestCase
{
    use RefreshDatabase;

    public function test_ticket_page_renders_for_authenticated_user(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['department_id' => $department->id]);

        $this->actingAs($staff)
            ->get('/tickets')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Ticketing/Index')
                ->has('tickets'));
    }

    public function test_guests_cannot_access_tickets(): void
    {
        $this->get('/tickets')->assertRedirect(route('login'));
    }

    public function test_non_it_user_is_sent_home_and_request_page_is_gone(): void
    {
        $department = Department::create(['name' => 'PPIC']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);

        $this->actingAs($staff)->get('/tickets')->assertRedirect(route('home'));
        $this->actingAs($staff)->get('/requests')->assertNotFound();
    }

    public function test_only_the_creator_can_edit_ticket_content(): void
    {
        $department = Department::create(['name' => 'IT']);
        $creator = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $other = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $ticket = $this->ticket($creator, $department);

        $this->actingAs($other)
            ->patch("/tickets/{$ticket->id}", ['subject' => 'Changed', 'description' => 'Changed'])
            ->assertForbidden();

        $this->actingAs($creator)
            ->patch("/tickets/{$ticket->id}", ['subject' => 'Changed', 'description' => 'Changed', 'priority' => Ticket::PRIORITY_HIGH])
            ->assertRedirect();

        $this->assertSame('Changed', $ticket->refresh()->subject);
    }

    public function test_assignee_and_creator_can_comment_but_other_users_cannot(): void
    {
        $department = Department::create(['name' => 'IT']);
        $creator = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $assignee = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $other = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $ticket = $this->ticket($creator, $department, ['assignee_id' => $assignee->id]);

        $this->actingAs($assignee)
            ->post("/tickets/{$ticket->id}/comments", ['body' => 'Working on it.'])
            ->assertRedirect();

        $this->actingAs($creator)
            ->post("/tickets/{$ticket->id}/comments", ['body' => 'Thank you.'])
            ->assertRedirect();

        $this->actingAs($other)
            ->post("/tickets/{$ticket->id}/comments", ['body' => 'Can I help?'])
            ->assertForbidden();

        $this->assertSame(2, $ticket->comments()->count());
        $this->actingAs($other)->get("/tickets/{$ticket->id}")->assertOk();
    }

    public function test_manager_can_manage_tickets_in_their_department(): void
    {
        $department = Department::create(['name' => 'IT']);
        $otherDepartment = Department::create(['name' => 'Finance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $otherManager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $otherDepartment->id]);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $ticket = $this->ticket($operator, $department);

        $this->actingAs($otherManager)
            ->patch("/tickets/{$ticket->id}/assign", ['assignee_id' => $operator->id])
            ->assertForbidden();

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/assign", ['assignee_id' => $operator->id])
            ->assertRedirect();

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/status", ['status' => Ticket::STATUS_DONE])
            ->assertRedirect();

        $this->assertSame(Ticket::STATUS_DONE, $ticket->refresh()->status);
        $this->assertNotNull($ticket->done_at);

        $this->actingAs($manager)->delete("/tickets/{$ticket->id}")->assertRedirect(route('tickets.index'));
        $this->assertDatabaseMissing('tickets', ['id' => $ticket->id]);
    }

    public function test_superuser_can_delete_any_ticket(): void
    {
        $department = Department::create(['name' => 'IT']);
        $superuser = User::factory()->superuser()->create();
        $ticket = $this->ticket($superuser, $department);

        $this->actingAs($superuser)
            ->delete("/tickets/{$ticket->id}")
            ->assertRedirect(route('tickets.index'));

        $this->assertDatabaseMissing('tickets', ['id' => $ticket->id]);
    }

    public function test_superuser_can_bulk_delete_tickets_in_one_request(): void
    {
        $department = Department::create(['name' => 'IT']);
        $superuser = User::factory()->superuser()->create();
        $first = $this->ticket($superuser, $department);
        $second = $this->ticket($superuser, $department);

        $this->actingAs($superuser)
            ->delete('/tickets', ['ids' => [$first->id, $second->id]])
            ->assertRedirect(route('tickets.index'));

        $this->assertDatabaseMissing('tickets', ['id' => $first->id]);
        $this->assertDatabaseMissing('tickets', ['id' => $second->id]);
    }

    public function test_non_superuser_cannot_bulk_delete_tickets(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create([
            'role' => User::ROLE_STAFF,
            'department_id' => $department->id,
            'manage_ticket' => true,
        ]);
        $ticket = $this->ticket($staff, $department);

        $this->actingAs($staff)
            ->delete('/tickets', ['ids' => [$ticket->id]])
            ->assertForbidden();

        $this->assertDatabaseHas('tickets', ['id' => $ticket->id]);
    }

    public function test_manage_ticket_permission_allows_management_but_not_deletion(): void
    {
        $department = Department::create(['name' => 'IT']);
        $ticketAdmin = User::factory()->create([
            'role' => User::ROLE_STAFF,
            'department_id' => $department->id,
            'manage_ticket' => true,
        ]);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $ticket = $this->ticket($operator, $department);

        $this->actingAs($ticketAdmin)
            ->patch("/tickets/{$ticket->id}/assign", ['assignee_id' => $operator->id])
            ->assertRedirect();

        $this->actingAs($ticketAdmin)
            ->patch("/tickets/{$ticket->id}/status", ['status' => Ticket::STATUS_PROGRESS])
            ->assertRedirect();

        $this->actingAs($ticketAdmin)->delete("/tickets/{$ticket->id}")->assertForbidden();
    }

    public function test_ticket_can_only_be_assigned_to_staff_or_operator_in_the_same_department(): void
    {
        $department = Department::create(['name' => 'IT']);
        $otherDepartment = Department::create(['name' => 'Finance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $otherStaff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $otherDepartment->id]);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $ticket = $this->ticket($manager, $department);

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/assign", ['assignee_id' => $manager->id])
            ->assertSessionHasErrors('assignee_id');

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/assign", ['assignee_id' => $otherStaff->id])
            ->assertSessionHasErrors('assignee_id');

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/assign", ['assignee_id' => $operator->id])
            ->assertRedirect();

        $this->assertSame($operator->id, $ticket->refresh()->assignee_id);
    }

    public function test_ticket_status_must_be_valid(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $ticket = $this->ticket($manager, $department);

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/status", ['status' => 'Closed'])
            ->assertSessionHasErrors('status');
    }

    public function test_hold_status_requires_a_reason(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $ticket = $this->ticket($manager, $department);

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/status", ['status' => Ticket::STATUS_HOLD])
            ->assertSessionHasErrors('hold_reason');

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/status", [
                'status' => Ticket::STATUS_HOLD,
                'hold_reason' => 'Waiting for the vendor.',
            ])
            ->assertRedirect();

        $this->assertSame('Waiting for the vendor.', $ticket->refresh()->hold_reason);

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/status", ['status' => Ticket::STATUS_PROGRESS])
            ->assertRedirect();

        $this->assertNull($ticket->refresh()->hold_reason);
    }

    public function test_creator_and_manager_can_reopen_a_done_ticket(): void
    {
        $department = Department::create(['name' => 'IT']);
        $creator = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $other = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $ticket = $this->ticket($creator, $department, [
            'status' => Ticket::STATUS_DONE,
            'done_at' => now(),
        ]);

        $this->actingAs($other)->patch("/tickets/{$ticket->id}/reopen")->assertForbidden();

        $this->actingAs($creator)->patch("/tickets/{$ticket->id}/reopen")->assertRedirect();
        $this->assertSame(Ticket::STATUS_PROGRESS, $ticket->refresh()->status);

        $ticket->update(['status' => Ticket::STATUS_DONE, 'done_at' => now()]);
        $this->actingAs($manager)->patch("/tickets/{$ticket->id}/reopen")->assertRedirect();
        $this->assertSame(Ticket::STATUS_PROGRESS, $ticket->refresh()->status);
    }

    public function test_manager_can_triage_a_ticket_but_staff_cannot(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $ticket = $this->ticket($staff, $department);

        $this->actingAs($staff)
            ->patch("/tickets/{$ticket->id}/triage", ['category' => 'Troubleshoot Jaringan', 'difficulty' => Ticket::DIFFICULTY_HIGH])
            ->assertForbidden();

        $this->actingAs($manager)
            ->patch("/tickets/{$ticket->id}/triage", ['category' => 'Troubleshoot Jaringan', 'difficulty' => Ticket::DIFFICULTY_HIGH])
            ->assertRedirect();

        $this->assertSame('Troubleshoot Jaringan', $ticket->refresh()->category);
        $this->assertSame(Ticket::DIFFICULTY_HIGH, $ticket->difficulty);
    }

    public function test_requester_can_submit_csat_only_after_the_ticket_is_done(): void
    {
        $department = Department::create(['name' => 'IT']);
        $requester = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $other = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $open = $this->ticket($requester, $department);
        $done = $this->ticket($requester, $department, ['status' => Ticket::STATUS_DONE, 'done_at' => now()]);

        $this->actingAs($requester)
            ->patch("/tickets/{$open->id}/csat", ['csat' => 5])
            ->assertStatus(422);

        $this->actingAs($other)
            ->patch("/tickets/{$done->id}/csat", ['csat' => 5])
            ->assertForbidden();

        $this->actingAs($requester)
            ->patch("/tickets/{$done->id}/csat", ['csat' => 4])
            ->assertRedirect();

        $this->assertSame(4, $done->refresh()->csat);
    }

    public function test_cannot_submit_manual_csat_on_trisco_synced_ticket(): void
    {
        $department = Department::create(['name' => 'IT']);
        $requester = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);

        $ticket = $this->ticket($requester, $department, [
            'external_source' => 'trisco',
            'external_id' => '99',
            'external_payload' => ['Activity_Ticket' => 'A-99', 'Status' => 'Solved'],
            'status' => Ticket::STATUS_DONE,
            'done_at' => now(),
            'csat' => 5,
            'csat_source' => 'trisco_auto',
        ]);

        $this->actingAs($requester)
            ->patch("/tickets/{$ticket->id}/csat", ['csat' => 4])
            ->assertStatus(422);

        $this->assertSame(5, $ticket->refresh()->csat);
        $this->assertSame('trisco_auto', $ticket->refresh()->csat_source);
    }

    public function test_first_response_is_recorded_on_a_non_requester_comment(): void
    {
        $department = Department::create(['name' => 'IT']);
        $requester = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $assignee = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $ticket = $this->ticket($requester, $department, ['assignee_id' => $assignee->id]);

        $this->actingAs($requester)
            ->post("/tickets/{$ticket->id}/comments", ['body' => 'Any update?'])
            ->assertRedirect();

        $this->assertNull($ticket->refresh()->first_response_at);

        $this->actingAs($assignee)
            ->post("/tickets/{$ticket->id}/comments", ['body' => 'Working on it.'])
            ->assertRedirect();

        $this->assertNotNull($ticket->refresh()->first_response_at);
    }

    public function test_assignee_can_update_ticket_status(): void
    {
        $department = Department::create(['name' => 'IT']);
        $requester = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $assignee = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $other = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $ticket = $this->ticket($requester, $department, ['assignee_id' => $assignee->id]);

        // Operator lain yang bukan assignee tidak boleh.
        $this->actingAs($other)
            ->patch("/tickets/{$ticket->id}/status", ['status' => Ticket::STATUS_HOLD, 'hold_reason' => 'Cek'])
            ->assertForbidden();

        $this->actingAs($assignee)
            ->patch("/tickets/{$ticket->id}/status", ['status' => Ticket::STATUS_PROGRESS])
            ->assertRedirect();
        $this->assertSame(Ticket::STATUS_PROGRESS, $ticket->refresh()->status);

        $this->actingAs($assignee)
            ->patch("/tickets/{$ticket->id}/status", [
                'status' => Ticket::STATUS_HOLD,
                'hold_reason' => 'Menunggu sparepart',
            ])
            ->assertRedirect();
        $this->assertSame(Ticket::STATUS_HOLD, $ticket->refresh()->status);

        $this->actingAs($assignee)
            ->patch("/tickets/{$ticket->id}/status", [
                'status' => Ticket::STATUS_DONE,
                'closed_reason' => 'Sudah diperbaiki',
            ])
            ->assertRedirect();
        $this->assertSame(Ticket::STATUS_DONE, $ticket->refresh()->status);
    }

    public function test_trisco_evidence_is_served_from_payload(): void
    {
        $department = Department::create(['name' => 'IT']);
        $user = User::factory()->create(['department_id' => $department->id]);
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');

        $ticket = $this->ticket($user, $department, [
            'external_source' => 'trisco',
            'external_id' => '1',
            'external_payload' => ['Activity_Ticket' => 'A-1', 'Trouble_Evidence' => base64_encode($png)],
        ]);

        $this->actingAs($user)
            ->get("/tickets/{$ticket->id}/evidence/trouble")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');

        $this->actingAs($user)
            ->get("/tickets/{$ticket->id}/evidence/solved")
            ->assertNotFound();
    }

    public function test_site_falls_back_to_the_pic_issue_text(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $ticket = $this->ticket($staff, $department, [
            'external_source' => 'trisco',
            'external_id' => 'SITE-1',
            'external_payload' => [
                'Activity_Ticket' => 'IT-2-0001',
                'Site' => null,
                'Issue_Date' => '2026-12-07T08:54:03.000Z',
                'Respon_Date' => '2026-12-07T09:10:00.000Z',
                'PIC_Issue' => 'Nama : Budi, Bagian : PPIC, Site : 2, IP : 10.1.1.1, Keluhan : printer mati',
            ],
        ]);

        $this->actingAs($staff)
            ->get('/tickets')
            ->assertInertia(fn (Assert $page) => $page
                ->where('tickets.0.id', $ticket->id)
                ->where('tickets.0.site', '2')
                ->where('tickets.0.respondDate', '2026-12-07T02:10:00+00:00'));

        $this->actingAs($staff)
            ->get("/tickets/{$ticket->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('trisco.Site', '2')
                ->where('trisco.Issue_Date', '2026-12-07T01:54:03+00:00')
                ->where('trisco.Respon_Date', '2026-12-07T02:10:00+00:00'));
    }

    private function ticket(User $requester, Department $department, array $overrides = []): Ticket
    {
        return Ticket::create([
            'subject' => 'Printer offline',
            'description' => 'The printer is offline.',
            'status' => Ticket::STATUS_REQUEST,
            'requester_id' => $requester->id,
            'department_id' => $department->id,
            ...$overrides,
        ]);
    }
}
