<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Setting;
use App\Models\Ticket;
use App\Models\User;
use App\Services\TicketAnnouncementService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AnnouncementSettingsTest extends TestCase
{
    use RefreshDatabase;

    private string $voicesDir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->voicesDir = storage_path('framework/testing/voices-'.uniqid());
        File::ensureDirectoryExists($this->voicesDir);
        config(['services.piper.voices_dir' => $this->voicesDir]);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->voicesDir);

        parent::tearDown();
    }

    private function installVoice(string $file = 'id_Test-medium.onnx'): void
    {
        File::put($this->voicesDir.DIRECTORY_SEPARATOR.$file, 'model');
        File::put($this->voicesDir.DIRECTORY_SEPARATOR.$file.'.json', '{"phoneme_id_map":{}}');
    }

    public function test_superuser_can_view_announcement_settings(): void
    {
        $this->actingAs(User::factory()->superuser()->create())
            ->get('/user-management/announcement')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('UserManagement/AnnouncementSettings')
                ->where('template', TicketAnnouncementService::DEFAULT_TEMPLATE)
                ->where('defaultTemplate', TicketAnnouncementService::DEFAULT_TEMPLATE)
                ->where('reminderTemplate', TicketAnnouncementService::DEFAULT_REMINDER_TEMPLATE)
                ->where('defaultReminderTemplate', TicketAnnouncementService::DEFAULT_REMINDER_TEMPLATE)
                ->has('placeholderGroups')
                ->has('voices')
                ->has('ttsAvailable'));
    }

    public function test_superuser_can_update_announcement_template(): void
    {
        $template = 'Halo {petugas}. Nomor {nomor} untuk {judul}.';

        $this->actingAs(User::factory()->superuser()->create())
            ->patch('/user-management/announcement', ['template' => "  {$template}  "])
            ->assertRedirect()
            ->assertSessionHas('status');

        $this->assertDatabaseHas('settings', [
            'key' => TicketAnnouncementService::TEMPLATE_KEY,
            'value' => $template,
        ]);
    }

    public function test_superuser_can_update_reminder_template(): void
    {
        $this->actingAs(User::factory()->superuser()->create())
            ->patch('/user-management/announcement', [
                'reminder_template' => 'Ingat {nomor}: {judul} belum diambil.',
            ])
            ->assertRedirect()
            ->assertSessionHas('status');

        $this->assertDatabaseHas('settings', [
            'key' => TicketAnnouncementService::REMINDER_TEMPLATE_KEY,
            'value' => 'Ingat {nomor}: {judul} belum diambil.',
        ]);
    }

    public function test_announcement_text_uses_saved_template_and_placeholders(): void
    {
        Setting::put(TicketAnnouncementService::TEMPLATE_KEY, 'Halo {petugas}, nomor {nomor} untuk {judul}.');

        $department = Department::create(['name' => 'IT']);
        $user = User::factory()->create(['department_id' => $department->id]);
        $ticket = Ticket::create([
            'subject' => 'Printer rusak.',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $user->id,
            'department_id' => $department->id,
        ]);

        $text = app(TicketAnnouncementService::class)->text($ticket, 'Budi');

        $this->assertSame("Halo Budi, nomor {$ticket->id} untuk Printer rusak.", $text);
    }

    public function test_announcement_text_shows_in_progress_status(): void
    {
        Setting::put(TicketAnnouncementService::TEMPLATE_KEY, 'Nomor tiket {nomor}: {status}.');

        $department = Department::create(['name' => 'IT']);
        $user = User::factory()->create(['department_id' => $department->id]);
        $ticket = Ticket::create([
            'subject' => 'Printer rusak',
            'description' => 'Deskripsi.',
            'status' => Ticket::STATUS_PROGRESS,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $user->id,
            'department_id' => $department->id,
        ]);

        $this->assertSame(
            "Nomor tiket {$ticket->id}: In Progress.",
            app(TicketAnnouncementService::class)->text($ticket),
        );
    }

    public function test_announcement_text_reads_trisco_ticket_fields(): void
    {
        Setting::put(TicketAnnouncementService::TEMPLATE_KEY, implode('|', [
            '{trisco}', '{kategori}', '{pemohon}', '{bagian}', '{keluhan}',
            '{extensi}', '{ip}', '{site}', '{device}', '{pic}', '{edp}',
            '{log}', '{tanggal_issue}',
        ]));

        $ticket = Ticket::create([
            'subject' => 'Troubleshoot Hardware',
            'description' => 'Trisco ticket.',
            'status' => Ticket::STATUS_HOLD,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => null,
            'department_id' => null,
            'external_source' => 'trisco',
            'external_id' => '1001',
            'external_payload' => [
                'Activity_Ticket' => '2-071226085403',
                'Activity_CatName' => 'Troubleshoot Hardware',
                'PIC_User' => 'TRISCO 2',
                'PIC_EDP' => 'edp.albiru',
                'Issue_Date' => '2026-12-07T08:54:03.000Z',
                'Device' => 'MOBILE',
                'Site' => 'T2',
                'Activity_log' => 'Done - file belum di extract',
                'PIC_Issue' => "Nama : nita dewi\r\nBagian : produksi sewing\r\nNo Extention : 1234\r\nIp Address : 10.0.0.5\r\nKeluhan : Layar touchscreen error",
            ],
        ]);

        $this->assertSame(
            '2-071226085403|Troubleshoot Hardware|nita dewi|produksi sewing|Layar touchscreen error|1234|10.0.0.5|T2|MOBILE|TRISCO 2|edp.albiru|Done - file belum di extract|7 Desember 2026',
            app(TicketAnnouncementService::class)->text($ticket),
        );
    }

    public function test_announcement_text_reads_issue_fields_from_description(): void
    {
        Setting::put(
            TicketAnnouncementService::TEMPLATE_KEY,
            '{pemohon}|{bagian}|{site}|{extensi}|{ip}|{keluhan}|{trisco}',
        );

        $department = Department::create(['name' => 'IT']);
        $user = User::factory()->create(['name' => 'Nita Dewi', 'department_id' => $department->id]);

        $ticket = Ticket::create([
            'subject' => 'Layar touchscreen error',
            'description' => "Nama : Nita Dewi\nBagian : Produksi Sewing\nSite : T2\nNo Extention : 1234\nIp Address : 10.0.0.5\nKeluhan : Layar touchscreen error",
            'status' => Ticket::STATUS_REQUEST,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $user->id,
            'department_id' => $department->id,
        ]);

        $this->assertSame(
            'Nita Dewi|Produksi Sewing|T2|1234|10.0.0.5|Layar touchscreen error|tidak tersedia',
            app(TicketAnnouncementService::class)->text($ticket),
        );
    }

    public function test_empty_template_falls_back_to_default(): void
    {
        Setting::put(TicketAnnouncementService::TEMPLATE_KEY, '');

        $this->assertSame(
            TicketAnnouncementService::DEFAULT_TEMPLATE,
            app(TicketAnnouncementService::class)->template(),
        );
    }

    public function test_template_is_required_and_limited(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->patch('/user-management/announcement', ['template' => ''])
            ->assertSessionHasErrors('template');

        $this->actingAs($superuser)
            ->patch('/user-management/announcement', ['template' => str_repeat('a', 501)])
            ->assertSessionHasErrors('template');
    }

    public function test_non_superuser_cannot_view_or_change_settings(): void
    {
        foreach ([User::ROLE_MANAGER, User::ROLE_STAFF, User::ROLE_OPERATOR] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($user)->get('/user-management/announcement')->assertForbidden();
            $this->actingAs($user)
                ->patch('/user-management/announcement', ['template' => 'Diubah non-admin.'])
                ->assertForbidden();
        }

        $this->assertDatabaseCount('settings', 0);
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/user-management/announcement')->assertRedirect(route('login'));
    }

    public function test_superuser_can_switch_active_voice(): void
    {
        $this->installVoice();

        $this->actingAs(User::factory()->superuser()->create())
            ->patch('/user-management/announcement/voice', ['voice' => 'id_Test-medium.onnx'])
            ->assertRedirect()
            ->assertSessionHas('status');

        $this->assertDatabaseHas('settings', [
            'key' => TicketAnnouncementService::VOICE_KEY,
            'value' => 'id_Test-medium.onnx',
        ]);
    }

    public function test_switch_voice_rejects_unknown_file(): void
    {
        $this->actingAs(User::factory()->superuser()->create())
            ->patch('/user-management/announcement/voice', ['voice' => '../tidak-ada.onnx'])
            ->assertSessionHasErrors('voice');
    }

    public function test_superuser_can_upload_voice_pack(): void
    {
        $model = UploadedFile::fake()->create('id_Baru-medium.onnx', 8);
        $config = UploadedFile::fake()->createWithContent(
            'id_Baru-medium.onnx.json',
            (string) json_encode(['phoneme_id_map' => ['a' => [1]]]),
        );

        $this->actingAs(User::factory()->superuser()->create())
            ->post('/user-management/announcement/voice', ['model' => $model, 'config' => $config])
            ->assertRedirect()
            ->assertSessionHas('status');

        $this->assertFileExists($this->voicesDir.DIRECTORY_SEPARATOR.'id_Baru-medium.onnx');
        $this->assertFileExists($this->voicesDir.DIRECTORY_SEPARATOR.'id_Baru-medium.onnx.json');
        $this->assertDatabaseHas('settings', [
            'key' => TicketAnnouncementService::VOICE_KEY,
            'value' => 'id_Baru-medium.onnx',
        ]);
    }

    public function test_upload_rejects_invalid_config_file(): void
    {
        $model = UploadedFile::fake()->create('id_Salah.onnx', 8);
        $config = UploadedFile::fake()->createWithContent('id_Salah.onnx.json', '{"bukan": "piper"}');

        $this->actingAs(User::factory()->superuser()->create())
            ->post('/user-management/announcement/voice', ['model' => $model, 'config' => $config])
            ->assertSessionHasErrors('config');

        $this->assertFileDoesNotExist($this->voicesDir.DIRECTORY_SEPARATOR.'id_Salah.onnx');
    }

    public function test_non_superuser_cannot_change_voice(): void
    {
        $this->installVoice();
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER]);

        $this->actingAs($manager)
            ->patch('/user-management/announcement/voice', ['voice' => 'id_Test-medium.onnx'])
            ->assertForbidden();

        $this->actingAs($manager)
            ->post('/user-management/announcement/voice', [])
            ->assertForbidden();
    }

    public function test_preview_requires_voice_and_limits_text(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/announcement/preview')
            ->assertSessionHasErrors('voice');

        $this->actingAs($superuser)
            ->post('/user-management/announcement/preview', [
                'voice' => 'id_Test-medium.onnx',
                'text' => str_repeat('a', 501),
            ])
            ->assertSessionHasErrors('text');
    }

    public function test_preview_returns_not_found_for_unknown_voice(): void
    {
        $this->actingAs(User::factory()->superuser()->create())
            ->post('/user-management/announcement/preview', ['voice' => 'missing.onnx'])
            ->assertNotFound();
    }

    public function test_model_path_prefers_active_voice_over_config(): void
    {
        $this->installVoice();
        config(['services.piper.model' => $this->voicesDir.DIRECTORY_SEPARATOR.'id_Lain.onnx']);
        Setting::put(TicketAnnouncementService::VOICE_KEY, 'id_Test-medium.onnx');

        $this->assertSame(
            $this->voicesDir.DIRECTORY_SEPARATOR.'id_Test-medium.onnx',
            app(TicketAnnouncementService::class)->modelPath(),
        );
    }
}
