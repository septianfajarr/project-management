<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketQueueCall;
use App\Models\User;
use App\Services\TriscoTicketSync;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TriscoSyncTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Jangan bergantung pada .env lokal dan jangan pernah memanggil API Trisco sungguhan.
        config(['trisco.statuses' => ['Hold', 'Solved']]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function record(array $overrides = []): array
    {
        return [
            'Activity_Id' => 1001,
            'Activity_Ticket' => '2-071226085403',
            'Activity_Date' => '2026-12-07T00:00:00.000Z',
            'Activity_CatID' => 2,
            'Activity_CatName' => 'Troubleshoot Hardware',
            'PIC_ID' => 'edp.hani',
            'PIC_User' => 'TRISCO 2',
            'Issue_Date' => '2026-12-07T08:54:03.000Z',
            'PIC_Issue' => "Nama : nita dewi lestari\r\nBagian : produksi sewing\r\nKeluhan : Layar touchscreen error",
            'ID_EDP' => '0419.4446',
            'PIC_EDP' => 'edp.albiru',
            'Respon_Date' => '2026-12-08T08:37:48.903Z',
            'Activity_log' => 'Done - file belum d extract',
            'Solved_Date' => null,
            'Duration' => null,
            'Trouble_Evidence' => null,
            'Solved_Evidence' => null,
            'Status' => 'Hold',
            'Device' => 'MOBILE',
            'Site' => null,
            ...$overrides,
        ];
    }

    /** @var array<int, array<string, mixed>> */
    private array $holdRecords = [];

    /** @var array<int, array<string, mixed>> */
    private array $solvedRecords = [];

    /**
     * @param  array<int, array<string, mixed>>  $hold
     * @param  array<int, array<string, mixed>>  $solved
     */
    private function fakeApi(array $hold, array $solved): void
    {
        $this->holdRecords = $hold;
        $this->solvedRecords = $solved;

        Http::fake([
            '*getTroubleshootIT/Hold/*' => fn () => Http::response(['message' => 'Success Get Troubleshoot', 'data' => $this->holdRecords]),
            '*getTroubleshootIT/Solved/*' => fn () => Http::response(['message' => 'Success Get Troubleshoot', 'data' => $this->solvedRecords]),
        ]);
    }

    public function test_sync_imports_tickets_from_configured_statuses(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $this->fakeApi(
            [$this->record(['Activity_Id' => 1, 'Activity_Ticket' => 'A-1', 'Status' => 'Hold'])],
            [$this->record(['Activity_Id' => 2, 'Activity_Ticket' => 'A-2', 'Status' => 'Solved', 'Solved_Date' => '2026-12-08T10:00:00.000Z'])],
        );

        $this->artisan('tickets:sync-trisco')->assertSuccessful();

        $this->assertDatabaseCount('tickets', 2);
        $this->assertDatabaseHas('tickets', [
            'external_source' => 'trisco',
            'external_id' => '1',
            'external_status' => 'Hold',
            'status' => Ticket::STATUS_HOLD,
        ]);

        $solved = Ticket::query()->where('external_id', '2')->firstOrFail();
        $this->assertSame(Ticket::STATUS_DONE, $solved->status);
        $this->assertNotNull($solved->done_at);
        $this->assertSame('Troubleshoot Hardware', $solved->subject);
        $this->assertSame('Troubleshoot Hardware', $solved->category);
        $this->assertStringContainsString('Layar touchscreen error', $solved->description);
    }

    public function test_sync_updates_existing_ticket_instead_of_duplicating(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $this->fakeApi([$this->record(['Activity_Id' => 10, 'Status' => 'Hold'])], []);
        app(TriscoTicketSync::class)->sync();

        $this->fakeApi(
            [],
            [$this->record([
                'Activity_Id' => 10,
                'Status' => 'Solved',
                'Solved_Date' => '2026-12-08T10:00:00.000Z',
                'Activity_log' => 'Done, sudah diperbaiki',
            ])],
        );
        $second = app(TriscoTicketSync::class)->sync();

        $this->assertSame(1, $second['fetched']);
        $this->assertSame(1, $second['updated']);
        $this->assertDatabaseCount('tickets', 1);

        $ticket = Ticket::query()->firstOrFail();
        $this->assertSame(Ticket::STATUS_DONE, $ticket->status);
        $this->assertSame('Solved', $ticket->external_status);
        $this->assertNotNull($ticket->done_at);
    }

    public function test_same_activity_in_two_statuses_takes_the_last_status(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $this->fakeApi(
            [$this->record(['Activity_Id' => 20, 'Status' => 'Hold'])],
            [$this->record(['Activity_Id' => 20, 'Status' => 'Solved', 'Solved_Date' => '2026-12-08T10:00:00.000Z'])],
        );

        app(TriscoTicketSync::class)->sync();

        $this->assertDatabaseCount('tickets', 1);
        $this->assertSame(Ticket::STATUS_DONE, Ticket::query()->firstOrFail()->status);
    }

    public function test_synced_ticket_has_no_requester(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $this->fakeApi(
            [$this->record(['Activity_Id' => 30, 'PIC_Issue' => 'Nama : Ganjar , Bagian : PPIC , Keluhan : File PST rusak'])],
            [],
        );

        app(TriscoTicketSync::class)->sync();

        $this->assertNull(Ticket::query()->where('external_id', '30')->value('requester_id'));
    }

    public function test_sync_is_skipped_when_api_is_not_configured(): void
    {
        Http::fake();
        config(['trisco.base_url' => null, 'trisco.user' => null]);

        $result = app(TriscoTicketSync::class)->sync();

        $this->assertSame(0, $result['fetched']);
        Http::assertNothingSent();
    }

    public function test_api_failure_does_not_break_the_sync(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        Http::fake([
            '*getTroubleshootIT/Hold/*' => Http::response('error', 500),
            '*getTroubleshootIT/Solved/*' => Http::response([
                'message' => 'Success Get Troubleshoot',
                'data' => [$this->record(['Activity_Id' => 40, 'Status' => 'Solved'])],
            ]),
        ]);

        app(TriscoTicketSync::class)->sync();

        $this->assertDatabaseCount('tickets', 1);
        $this->assertDatabaseHas('tickets', ['external_id' => '40']);
    }

    public function test_sync_assigns_local_user_by_trisco_id(): void
    {
        Department::create(['name' => 'IT']);
        $technician = User::factory()->create(['username' => 'it.septian', 'nik' => '0122.4656']);

        $this->fakeApi(
            [$this->record(['Activity_Id' => 50, 'ID_EDP' => '0122.4656', 'PIC_EDP' => 'edp.septian'])],
            [],
        );

        app(TriscoTicketSync::class)->sync();

        $this->assertSame(
            $technician->id,
            Ticket::query()->where('external_id', '50')->value('assignee_id'),
        );
    }

    public function test_sync_updates_activity_log_on_every_sync(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $this->fakeApi(
            [$this->record([
                'Activity_Id' => 60,
                'Activity_log' => 'Pertama kali diterima',
            ])],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $this->fakeApi(
            [$this->record([
                'Activity_Id' => 60,
                'Activity_log' => 'Baru saja diperiksa teknisi, masih perlu part',
            ])],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $ticket = Ticket::query()->where('external_id', '60')->firstOrFail();
        $this->assertSame('Baru saja diperiksa teknisi, masih perlu part', $ticket->activity_log);
        $this->assertStringContainsString('Baru saja diperiksa teknisi', $ticket->description);
    }

    public function test_sync_keeps_description_current_with_trisco(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $this->fakeApi(
            [$this->record([
                'Activity_Id' => 70,
                'PIC_Issue' => "Nama : Budi Santoso\r\nBagian : IT\r\nKeluhan : Printer mati",
                'Activity_log' => 'Diterima',
            ])],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $this->fakeApi(
            [$this->record([
                'Activity_Id' => 70,
                'PIC_Issue' => "Nama : Budi Santoso\r\nBagian : IT\r\nKeluhan : Printer mati, tinta habis",
                'Activity_log' => 'Tinta diganti, sudah cetak',
            ])],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $ticket = Ticket::query()->where('external_id', '70')->firstOrFail();
        $this->assertStringContainsString('tinta habis', $ticket->description);
        $this->assertStringContainsString('Tinta diganti, sudah cetak', $ticket->description);
    }

    public function test_manual_sync_route_requires_permission(): void
    {
        Department::create(['name' => 'IT']);
        $this->fakeApi([], []);

        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'manage_ticket' => false]);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER]);

        $this->actingAs($staff)->post('/tickets/sync-trisco')->assertForbidden();

        $this->actingAs($manager)->post('/tickets/sync-trisco')->assertRedirect();
    }

    public function test_sync_calculates_csat_from_trisco_status(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        // Solved -> CSAT 5
        $this->fakeApi(
            [$this->record(['Activity_Id' => 80, 'Status' => 'Solved', 'Solved_Date' => '2026-12-08T10:00:00.000Z'])],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $solved = Ticket::query()->where('external_id', '80')->firstOrFail();
        $this->assertSame(5, $solved->csat);
        $this->assertSame('trisco_auto', $solved->csat_source);

        // Hold -> CSAT 3
        $this->fakeApi(
            [$this->record(['Activity_Id' => 81, 'Status' => 'Hold'])],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $hold = Ticket::query()->where('external_id', '81')->firstOrFail();
        $this->assertSame(3, $hold->csat);
        $this->assertSame('trisco_auto', $hold->csat_source);

        // Other status -> null CSAT
        $this->fakeApi(
            [$this->record(['Activity_Id' => 82, 'Status' => 'Pending'])],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $pending = Ticket::query()->where('external_id', '82')->firstOrFail();
        $this->assertNull($pending->csat);
        $this->assertSame('trisco_auto', $pending->csat_source);
    }

    public function test_trisco_ticket_deleted_from_detail_is_not_recreated_by_sync(): void
    {
        Department::create(['name' => 'IT']);
        $superuser = User::factory()->superuser()->create();

        $this->fakeApi([$this->record(['Activity_Id' => 90])], []);
        app(TriscoTicketSync::class)->sync();

        $ticket = Ticket::query()->where('external_id', '90')->firstOrFail();

        $this->actingAs($superuser)
            ->delete("/tickets/{$ticket->id}")
            ->assertRedirect(route('tickets.index'));

        $this->assertDatabaseMissing('tickets', ['external_id' => '90']);
        $this->assertDatabaseHas('deleted_trisco_tickets', ['external_id' => '90']);

        $this->fakeApi([$this->record(['Activity_Id' => 90])], []);
        $second = app(TriscoTicketSync::class)->sync();

        $this->assertSame(1, $second['skipped']);
        $this->assertDatabaseMissing('tickets', ['external_id' => '90']);
    }

    public function test_bulk_deleted_trisco_tickets_are_not_recreated_by_sync(): void
    {
        Department::create(['name' => 'IT']);
        $superuser = User::factory()->superuser()->create();

        $this->fakeApi(
            [
                $this->record(['Activity_Id' => 91]),
                $this->record(['Activity_Id' => 92]),
            ],
            [],
        );
        app(TriscoTicketSync::class)->sync();

        $ids = Ticket::query()->pluck('id')->all();

        $this->actingAs($superuser)
            ->delete('/tickets', ['ids' => $ids])
            ->assertRedirect(route('tickets.index'));

        $this->assertDatabaseCount('tickets', 0);
        $this->assertDatabaseCount('deleted_trisco_tickets', 2);

        $this->fakeApi(
            [
                $this->record(['Activity_Id' => 91]),
                $this->record(['Activity_Id' => 92]),
            ],
            [],
        );
        $second = app(TriscoTicketSync::class)->sync();

        $this->assertSame(2, $second['skipped']);
        $this->assertDatabaseCount('tickets', 0);
    }

    public function test_trisco_timestamps_are_read_as_jakarta_time(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $this->fakeApi([$this->record(['Activity_Id' => 70])], []);
        app(TriscoTicketSync::class)->sync();

        $ticket = Ticket::query()->where('external_id', '70')->firstOrFail();

        // API mengirim 08:54 berlabel Z, tetapi itu jam lokal Jakarta.
        $this->assertSame('2026-12-07 08:54', $ticket->created_at->timezone('Asia/Jakarta')->format('Y-m-d H:i'));
        $this->assertSame('2026-12-07 01:54', $ticket->created_at->utc()->format('Y-m-d H:i'));
    }

    public function test_sync_keeps_done_at_when_solved_date_is_missing(): void
    {
        Department::create(['name' => 'IT']);
        User::factory()->superuser()->create();

        $record = $this->record([
            'Activity_Id' => 56,
            'Status' => 'Solved',
            'Solved_Date' => null,
        ]);
        $this->fakeApi([], [$record]);
        app(TriscoTicketSync::class)->sync();

        $ticket = Ticket::query()->where('external_id', '56')->firstOrFail();
        $doneAt = $ticket->done_at;
        $updatedAt = $ticket->updated_at;

        $this->travel(3)->seconds();
        app(TriscoTicketSync::class)->sync();
        $ticket->refresh();

        // Tanpa Solved_Date, done_at tidak boleh ditulis ulang tiap sync.
        $this->assertTrue($doneAt->equalTo($ticket->done_at));
        $this->assertTrue($updatedAt->equalTo($ticket->updated_at));
    }

    public function test_sync_does_not_downgrade_a_called_ticket_back_to_request(): void
    {
        Department::create(['name' => 'IT']);
        $superuser = User::factory()->superuser()->create();
        $ticket = Ticket::create([
            'subject' => 'Antrian dipanggil',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_PROGRESS,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $superuser->id,
            'external_source' => 'trisco',
            'external_id' => '77',
        ]);
        $call = TicketQueueCall::create([
            'ticket_id' => $ticket->id,
            'called_by' => $superuser->id,
            'called_at' => now(),
            'status' => 'called',
        ]);

        config(['trisco.statuses' => ['Request']]);
        Http::fake([
            '*getTroubleshootIT/Request/*' => Http::response([
                'message' => 'Success Get Troubleshoot',
                'data' => [$this->record(['Activity_Id' => 77, 'Status' => 'Request'])],
            ]),
        ]);

        app(TriscoTicketSync::class)->sync();

        // Masih dipanggil di antrian: status lokal Progress dipertahankan.
        $this->assertSame(Ticket::STATUS_PROGRESS, $ticket->fresh()->status);

        // Setelah panggilan selesai, status dari Trisco berlaku lagi.
        $call->update(['status' => 'served']);
        app(TriscoTicketSync::class)->sync();

        $this->assertSame(Ticket::STATUS_REQUEST, $ticket->fresh()->status);
    }
}
