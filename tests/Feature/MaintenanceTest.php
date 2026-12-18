<?php

namespace Tests\Feature;

use App\Models\MaintenanceSchedule;
use App\Models\MaintenanceTask;
use App\Models\MaintenanceUnit;
use App\Models\User;
use App\Support\MaintenanceTypes;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MaintenanceTest extends TestCase
{
    use RefreshDatabase;

    private function superuser(): User
    {
        return User::factory()->superuser()->create();
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function unit(array $overrides = []): MaintenanceUnit
    {
        return MaintenanceUnit::create([
            'type' => MaintenanceTypes::DOORLOCK,
            'code' => 'DL-01',
            'name' => 'Pintu Utama',
            'location' => 'Lobby',
            'active' => true,
            ...$overrides,
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function schedule(array $overrides = []): MaintenanceSchedule
    {
        return MaintenanceSchedule::create([
            'type' => MaintenanceTypes::DOORLOCK,
            'name' => 'Daily doorlock',
            'frequency' => 'daily',
            'checklist' => ['rfid', 'fingerprint', 'battery', 'magnetic_lock'],
            'active' => true,
            ...$overrides,
        ]);
    }

    public function test_overview_page_renders_with_types_and_summary(): void
    {
        $this->actingAs($this->superuser())
            ->get('/maintenance')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Maintenance/Overview')
                ->has('types', 3)
                ->has('summary', 3)
                ->has('todayTasks'));
    }

    public function test_user_without_maintenance_feature_cannot_access(): void
    {
        $user = User::factory()->create(['features' => []]);

        $this->actingAs($user)->get('/maintenance')->assertForbidden();
    }

    public function test_generate_daily_creates_tasks_once_per_unit_and_schedule(): void
    {
        $superuser = $this->superuser();
        $this->unit();
        $this->schedule();

        $this->actingAs($superuser)->post('/maintenance/generate')->assertRedirect();
        $this->assertDatabaseCount('maintenance_tasks', 1);

        // Dijalankan lagi tidak menduplikasi.
        $this->actingAs($superuser)->post('/maintenance/generate')->assertRedirect();
        $this->assertDatabaseCount('maintenance_tasks', 1);
    }

    public function test_scan_asset_redirects_to_its_category_page(): void
    {
        $unit = $this->unit();

        $this->actingAs($this->superuser())
            ->post('/maintenance/scan', ['code' => 'dl-01'])
            ->assertRedirect(route('maintenance.doorlock', ['unit' => $unit->id]));
    }

    public function test_staff_can_check_a_task_and_it_is_logged(): void
    {
        $staff = User::factory()->create(['role' => User::ROLE_STAFF]);
        $unit = $this->unit();
        $schedule = $this->schedule();
        $task = MaintenanceTask::create([
            'maintenance_unit_id' => $unit->id,
            'maintenance_schedule_id' => $schedule->id,
            'due_date' => now('Asia/Jakarta')->toDateString(),
            'status' => MaintenanceTask::STATUS_PENDING,
        ]);

        $this->actingAs($staff)
            ->patch("/maintenance/tasks/{$task->id}", [
                'results' => ['rfid' => 'ok', 'battery' => 'ng'],
                'notes' => 'Baterai lemah',
            ])
            ->assertRedirect();

        $task->refresh();
        $this->assertSame(MaintenanceTask::STATUS_DONE, $task->status);
        $this->assertSame($staff->id, $task->checked_by);
        $this->assertSame('ng', $task->results['battery']);
        $this->assertDatabaseHas('maintenance_change_logs', [
            'maintenance_unit_id' => $unit->id,
            'actor_id' => $staff->id,
            'component' => 'Battery',
            'new_value' => 'ng',
            'reason' => 'Baterai lemah',
        ]);
    }

    public function test_staff_cannot_delete_units_but_manager_can(): void
    {
        $staff = User::factory()->create(['role' => User::ROLE_STAFF]);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER]);
        $unit = $this->unit();

        $this->actingAs($staff)->delete("/maintenance/units/{$unit->id}")->assertForbidden();
        $this->actingAs($manager)->delete("/maintenance/units/{$unit->id}")->assertRedirect();
        $this->assertDatabaseMissing('maintenance_units', ['id' => $unit->id]);
    }

    public function test_schedule_checklist_is_limited_to_the_category_items(): void
    {
        $this->actingAs($this->superuser())
            ->post('/maintenance/schedules', [
                'type' => MaintenanceTypes::CCTV,
                'name' => 'CCTV weekly',
                'frequency' => 'weekly',
                'checklist' => ['lens', 'rfid'],
                'active' => true,
            ])
            ->assertRedirect();

        $schedule = MaintenanceSchedule::query()->firstOrFail();
        $this->assertSame(['lens'], $schedule->checklist);
    }
}
