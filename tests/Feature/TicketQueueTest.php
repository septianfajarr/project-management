<?php

namespace Tests\Feature;

use App\Events\TicketChanged;
use App\Http\Middleware\RestrictAnnouncementUser;
use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketQueueCall;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TicketQueueTest extends TestCase
{
    use RefreshDatabase;

    public function test_manager_can_call_ticket_to_queue(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create([
            'role' => User::ROLE_MANAGER,
            'department_id' => $department->id,
            'manage_ticket' => true,
        ]);
        $ticket = Ticket::create([
            'subject' => 'Antrian tes',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $manager->id,
            'assignee_id' => $manager->id,
            'department_id' => $department->id,
        ]);

        $this->actingAs($manager)
            ->post("/tickets/{$ticket->id}/queue-call")
            ->assertRedirect();

        $this->assertSame(Ticket::STATUS_PROGRESS, $ticket->refresh()->status);
        $this->assertDatabaseHas('ticket_queue_calls', [
            'ticket_id' => $ticket->id,
            'called_by' => $manager->id,
            'status' => 'called',
        ]);
    }

    public function test_superuser_can_call_ticket_from_any_department(): void
    {
        $department = Department::create(['name' => 'IT']);
        $superuser = User::factory()->superuser()->create();
        $ticket = Ticket::create([
            'subject' => 'Cross-department ticket',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $superuser->id,
            'department_id' => $department->id,
        ]);

        $this->actingAs($superuser)
            ->post("/tickets/{$ticket->id}/queue-call")
            ->assertRedirect();

        $this->assertSame(Ticket::STATUS_PROGRESS, $ticket->refresh()->status);
        $this->assertCount(1, TicketQueueCall::where('ticket_id', $ticket->id)->get());
    }

    public function test_staff_cannot_call_ticket(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $ticket = Ticket::create([
            'subject' => 'Staff ticket',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $staff->id,
            'department_id' => $department->id,
        ]);

        $this->actingAs($staff)
            ->post("/tickets/{$ticket->id}/queue-call")
            ->assertForbidden();

        $this->assertSame(Ticket::STATUS_REQUEST, $ticket->refresh()->status);
        $this->assertCount(0, TicketQueueCall::where('ticket_id', $ticket->id)->get());
    }

    public function test_queue_index_shows_tickets_along_the_status_path(): void
    {
        $department = Department::create(['name' => 'IT']);
        $announcement = User::factory()->create([
            'role' => User::ROLE_ANNOUNCEMENT,
            'department_id' => $department->id,
        ]);
        $request = Ticket::create([
            'subject' => 'Tiket request',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $announcement->id,
            'department_id' => $department->id,
        ]);
        $progress = Ticket::create([
            'subject' => 'Tiket progress',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_PROGRESS,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $announcement->id,
            'department_id' => $department->id,
        ]);
        $hold = Ticket::create([
            'subject' => 'Tiket hold',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_HOLD,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $announcement->id,
            'department_id' => $department->id,
        ]);
        $done = Ticket::create([
            'subject' => 'Tiket done',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_DONE,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $announcement->id,
            'department_id' => $department->id,
        ]);

        $this->actingAs($announcement)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Ticketing/Queue')
                ->where('tickets.0.id', $request->id)
                ->where('tickets.0.status', Ticket::STATUS_REQUEST)
                ->where('tickets.0.requester', $announcement->name)
                ->where('tickets.1.id', $progress->id)
                ->where('tickets.1.status', Ticket::STATUS_PROGRESS)
                ->where('tickets.2.id', $hold->id)
                ->where('tickets.2.status', Ticket::STATUS_HOLD)
                ->where('tickets.3.id', $done->id)
                ->where('tickets.3.status', Ticket::STATUS_DONE)
                ->where('stats.request', 1)
                ->where('stats.progress', 1)
                ->where('stats.hold', 1)
                ->has('technicians')
                ->has('holdReminderMinutes')
                ->has('holdReminderUrl')
                ->has('holdReminderText'));
    }

    public function test_daily_queue_numbers_follow_jakarta_date(): void
    {
        $department = Department::create(['name' => 'IT']);
        $announcement = User::factory()->create([
            'role' => User::ROLE_ANNOUNCEMENT,
            'department_id' => $department->id,
        ]);

        $make = function (string $subject, string $utc) use ($announcement, $department): Ticket {
            $ticket = Ticket::create([
                'subject' => $subject,
                'description' => 'Deskripsi.',
                'status' => Ticket::STATUS_REQUEST,
                'priority' => Ticket::PRIORITY_MEDIUM,
                'requester_id' => $announcement->id,
                'department_id' => $department->id,
            ]);
            $ticket->forceFill(['created_at' => Carbon::parse($utc, 'UTC')])->save();

            return $ticket;
        };

        // 01:00 WIB tanggal 17 = 18:00 UTC tanggal 16.
        $early = $make('Dini hari', '2026-12-16 18:00:00');
        $midday = $make('Siang', '2026-12-17 05:00:00');
        $late = $make('Malam', '2026-12-17 16:59:00');

        $this->actingAs($announcement)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('tickets.0.id', $early->id)
                ->where('tickets.0.number', 1)
                ->where('tickets.1.id', $midday->id)
                ->where('tickets.1.number', 2)
                ->where('tickets.2.id', $late->id)
                ->where('tickets.2.number', 3));
    }

    public function test_queue_is_sorted_by_priority_then_oldest(): void
    {
        $department = Department::create(['name' => 'IT']);
        $user = User::factory()->create([
            'role' => User::ROLE_ANNOUNCEMENT,
            'department_id' => $department->id,
        ]);

        $make = fn (string $subject, string $priority) => Ticket::create([
            'subject' => $subject,
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => $priority,
            'requester_id' => $user->id,
            'department_id' => $department->id,
        ]);

        $low = $make('Low ticket', Ticket::PRIORITY_LOW);
        $high = $make('High ticket', Ticket::PRIORITY_HIGH);
        $medium = $make('Medium ticket', Ticket::PRIORITY_MEDIUM);

        $this->actingAs($user)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Ticketing/Queue')
                ->where('tickets.0.id', $high->id)
                ->where('tickets.1.id', $medium->id)
                ->where('tickets.2.id', $low->id)
                ->where('tickets.0.requester', $user->name));
    }

    public function test_only_announcement_user_and_superuser_can_open_queue(): void
    {
        $department = Department::create(['name' => 'IT']);

        foreach ([User::ROLE_STAFF, User::ROLE_MANAGER, User::ROLE_OPERATOR] as $role) {
            $user = User::factory()->create(['role' => $role, 'department_id' => $department->id]);

            $this->actingAs($user)->get('/ticket-queue')->assertForbidden();
        }

        $this->actingAs(User::factory()->superuser()->create())
            ->get('/ticket-queue')
            ->assertOk();

        $this->actingAs(User::factory()->create(['role' => User::ROLE_ANNOUNCEMENT]))
            ->get('/ticket-queue')
            ->assertOk();
    }

    public function test_announcement_user_can_log_in_and_reaches_the_queue(): void
    {
        $announcement = User::factory()->create([
            'username' => 'kiosk.login',
            'password' => 'Rahasia123!',
            'role' => User::ROLE_ANNOUNCEMENT,
            'status' => User::STATUS_ACTIVE,
        ]);

        $this->post('/login', [
            'username' => 'kiosk.login',
            'password' => 'Rahasia123!',
        ])->assertRedirect('/');

        $this->assertAuthenticatedAs($announcement);
        $this->get('/')->assertRedirect('/ticket-queue');
        $this->get('/ticket-queue')->assertOk();
    }

    public function test_announcement_user_is_limited_to_the_queue_display(): void
    {
        $announcement = User::factory()->create(['role' => User::ROLE_ANNOUNCEMENT]);

        $this->actingAs($announcement)->get('/ticket-queue')->assertOk();
        $this->actingAs($announcement)->get('/projects')->assertRedirect('/ticket-queue');
        $this->actingAs($announcement)->get('/tickets')->assertRedirect('/ticket-queue');
    }

    public function test_now_calling_follows_the_latest_call_until_it_is_done(): void
    {
        $superuser = User::factory()->superuser()->create();

        $first = Ticket::create([
            'subject' => 'Tiket pertama',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_PROGRESS,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $superuser->id,
        ]);
        $firstCall = TicketQueueCall::create([
            'ticket_id' => $first->id,
            'called_by' => $superuser->id,
            'called_at' => now(),
            'status' => 'called',
        ]);

        $this->actingAs($superuser)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('nowCalling.callId', $firstCall->id)
                ->where('nowCalling.ticketId', $first->id)
                ->where('nowCalling.status', Ticket::STATUS_PROGRESS));

        // Hold tetap tampil.
        $first->update(['status' => Ticket::STATUS_HOLD]);

        $this->actingAs($superuser)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('nowCalling.ticketId', $first->id)
                ->where('nowCalling.status', Ticket::STATUS_HOLD));

        // Panggilan baru menimpa yang lama.
        $second = Ticket::create([
            'subject' => 'Tiket kedua',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_PROGRESS,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $superuser->id,
        ]);
        $secondCall = TicketQueueCall::create([
            'ticket_id' => $second->id,
            'called_by' => $superuser->id,
            'called_at' => now()->addMinute(),
            'status' => 'called',
        ]);

        $this->actingAs($superuser)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('nowCalling.callId', $secondCall->id)
                ->where('nowCalling.ticketId', $second->id));

        // Setelah tiket terakhir Done, panel kembali kosong.
        $second->update(['status' => Ticket::STATUS_DONE]);

        $this->actingAs($superuser)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page->where('nowCalling', null));
    }

    public function test_queue_payload_includes_number_code_and_requester_ip(): void
    {
        $department = Department::create(['name' => 'IT']);
        $announcement = User::factory()->create(['role' => User::ROLE_ANNOUNCEMENT]);
        $operator = User::factory()->create([
            'name' => 'Teknisi Queue',
            'role' => User::ROLE_OPERATOR,
            'department_id' => $department->id,
            'status' => User::STATUS_ACTIVE,
        ]);
        $superuser = User::factory()->superuser()->create();
        $ticket = Ticket::create([
            'subject' => 'Troubleshoot Hardware',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_HIGH,
            'category' => 'Troubleshoot Hardware',
            'requester_id' => $announcement->id,
            'assignee_id' => $operator->id,
            'department_id' => $department->id,
            'external_source' => 'trisco',
            'external_id' => 'SIM-IP-1',
            'external_payload' => [
                'PIC_Issue' => 'Nama : Aspuroh, Bagian : PD-FU, Site : 1, IP : 55.14, Keluhan : outlook loading muter - muter',
            ],
        ]);

        $this->actingAs($announcement)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('tickets.0.id', $ticket->id)
                ->where('tickets.0.number', 1)
                ->where('tickets.0.code', 'H')
                ->where('tickets.0.requester', 'Aspuroh')
                ->where('tickets.0.department', 'PD-FU'));

        $this->actingAs($superuser)
            ->post("/tickets/{$ticket->id}/queue-call")
            ->assertRedirect();

        $this->actingAs($announcement)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('nowCalling.code', 'H')
                ->where('nowCalling.number', 1)
                ->where('nowCalling.requester', 'Aspuroh')
                ->where('nowCalling.requesterDepartment', 'PD-FU')
                ->where('nowCalling.requesterSite', '1')
                ->where('nowCalling.requesterIp', '55.14')
                ->where('nowCalling.issue', 'outlook loading muter - muter')
                ->where('technicians.0.busyTicket.code', 'H')
                ->where('technicians.0.busyTicket.number', 1));
    }

    public function test_help_support_ticket_uses_p_queue_code(): void
    {
        $department = Department::create(['name' => 'IT']);
        $announcement = User::factory()->create(['role' => User::ROLE_ANNOUNCEMENT]);
        $ticket = Ticket::create([
            'subject' => 'Help Support',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'category' => 'Help Support',
            'requester_id' => $announcement->id,
            'department_id' => $department->id,
        ]);

        $this->actingAs($announcement)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('tickets.0.id', $ticket->id)
                ->where('tickets.0.code', 'P'));
    }

    public function test_issue_fields_read_multiline_payload_with_ip(): void
    {
        $superuser = User::factory()->superuser()->create();
        $ticket = Ticket::create([
            'subject' => 'Troubleshoot Software',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_PROGRESS,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'category' => 'Troubleshoot Software',
            'requester_id' => $superuser->id,
            'external_source' => 'trisco',
            'external_id' => 'SIM-IP-2',
            'external_payload' => [
                'PIC_Issue' => "Nama : yeye Yati maryati\nBagian :  PD checking\nSite : 1\nIP :  192.168.5.254\nExtension : 301\nKeluhan/Request : ada garis kecil di layar pc",
            ],
        ]);
        TicketQueueCall::create([
            'ticket_id' => $ticket->id,
            'called_by' => $superuser->id,
            'called_at' => now(),
            'status' => 'called',
        ]);

        $this->actingAs($superuser)
            ->get('/ticket-queue')
            ->assertInertia(fn (Assert $page) => $page
                ->where('nowCalling.code', 'S')
                ->where('nowCalling.number', 1)
                ->where('nowCalling.requester', 'yeye Yati maryati')
                ->where('nowCalling.requesterDepartment', 'PD checking')
                ->where('nowCalling.requesterSite', '1')
                ->where('nowCalling.requesterIp', '192.168.5.254')
                ->where('nowCalling.issue', 'ada garis kecil di layar pc'));
    }

    public function test_hold_reminder_audio_requires_kiosk_access(): void
    {
        $staff = User::factory()->create(['role' => User::ROLE_STAFF]);

        $this->actingAs($staff)->get('/ticket-queue/hold-reminder')->assertForbidden();
    }

    public function test_announcement_user_may_authorize_the_tickets_broadcast_channel(): void
    {
        $announcement = User::factory()->create(['role' => User::ROLE_ANNOUNCEMENT]);
        $request = Request::create('/broadcasting/auth', 'POST');
        $request->setUserResolver(fn () => $announcement);

        $response = (new RestrictAnnouncementUser)->handle($request, fn () => response('allowed'));

        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('allowed', $response->getContent());
    }

    public function test_ticket_changes_are_broadcast_to_the_queue(): void
    {
        $superuser = User::factory()->superuser()->create();

        Event::fake([TicketChanged::class]);

        // Tiket baru harus disiarkan: wasChanged() kosong untuk insert.
        $ticket = Ticket::create([
            'subject' => 'Broadcast tes',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $superuser->id,
        ]);
        Event::assertDispatchedTimes(TicketChanged::class, 1);

        // update() tanpa perubahan tidak boleh memicu siaran tambahan.
        $ticket->update(['status' => Ticket::STATUS_REQUEST]);
        Event::assertDispatchedTimes(TicketChanged::class, 1);

        $ticket->update(['status' => Ticket::STATUS_PROGRESS]);
        Event::assertDispatchedTimes(TicketChanged::class, 2);
        Event::assertDispatched(
            TicketChanged::class,
            fn (TicketChanged $event) => $event->ticketId === $ticket->id,
        );
    }

    public function test_guest_cannot_access_queue(): void
    {
        $this->get('/ticket-queue')->assertRedirect(route('login'));
    }
}
