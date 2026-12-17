<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Department;
use App\Models\User;
use App\Models\WorkActivity;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReportsTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_and_operators_cannot_access_reports(): void
    {
        foreach ([User::ROLE_STAFF, User::ROLE_OPERATOR] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($user)->get('/reports')->assertForbidden();
        }
    }

    public function test_manager_and_superuser_can_access_reports(): void
    {
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER]);
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($manager)->get('/reports')->assertOk();
        $this->actingAs($superuser)->get('/reports')->assertOk();
    }

    public function test_manager_only_sees_their_departments_security_activity(): void
    {
        $own = Department::create(['name' => 'Quality Assurance']);
        $other = Department::create(['name' => 'Production']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $own->id]);

        ActivityLog::create([
            'actor_id' => $manager->id,
            'department_id' => $own->id,
            'action' => 'user.created',
            'description' => 'Own event.',
            'ip_address' => '127.0.0.1',
        ]);
        ActivityLog::create([
            'actor_id' => $manager->id,
            'department_id' => $other->id,
            'action' => 'user.created',
            'description' => 'Other event.',
            'ip_address' => '127.0.0.1',
        ]);

        $this->actingAs($manager)
            ->get('/reports?module=security&period=yearly')
            ->assertInertia(fn (Assert $page) => $page
                ->where('total', 1)
                ->where('scope', 'Quality Assurance')
                ->where('recent.0.detail', 'Own event.'));
    }

    public function test_superuser_sees_all_departments_security_activity(): void
    {
        $superuser = User::factory()->superuser()->create();
        $department = Department::create(['name' => 'Quality Assurance']);

        ActivityLog::create([
            'actor_id' => $superuser->id,
            'department_id' => $department->id,
            'action' => 'user.created',
            'description' => 'Event.',
            'ip_address' => '127.0.0.1',
        ]);

        $this->actingAs($superuser)
            ->get('/reports?module=security&period=yearly')
            ->assertInertia(fn (Assert $page) => $page
                ->where('total', 1)
                ->where('scope', 'All departments'));
    }

    public function test_manager_only_sees_their_departments_project_activity(): void
    {
        $own = Department::create(['name' => 'Quality Assurance']);
        $other = Department::create(['name' => 'Production']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $own->id]);

        WorkActivity::record('project', 'task_completed', null, $manager, null, $own->id);
        WorkActivity::record('project', 'task_completed', null, $manager, null, $other->id);

        $this->actingAs($manager)
            ->get('/reports?module=project&period=yearly')
            ->assertInertia(fn (Assert $page) => $page
                ->where('total', 1)
                ->where('breakdown.0.key', 'task_completed'));
    }

    public function test_old_events_are_excluded_from_daily_reports(): void
    {
        $superuser = User::factory()->superuser()->create();

        $old = ActivityLog::create([
            'actor_id' => $superuser->id,
            'action' => 'old.event',
            'description' => 'Old.',
            'ip_address' => '127.0.0.1',
        ]);
        $old->forceFill(['created_at' => now()->subDay()])->save();

        ActivityLog::create([
            'actor_id' => $superuser->id,
            'action' => 'recent.event',
            'description' => 'Recent.',
            'ip_address' => '127.0.0.1',
        ]);

        $this->actingAs($superuser)
            ->get('/reports?module=security&period=daily')
            ->assertInertia(fn (Assert $page) => $page
                ->where('total', 1)
                ->where('recent.0.event', 'recent.event'));
    }

    public function test_project_report_uses_a_custom_date_range(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);

        $old = WorkActivity::record('project', 'old_event', null, $manager, null, $department->id);
        $old->forceFill(['occurred_at' => now()->subYear()])->save();
        WorkActivity::record('project', 'recent_event', null, $manager, null, $department->id);

        $this->actingAs($manager)
            ->get('/reports?module=project&from='.now()->startOfYear()->toDateString().'&to='.now()->toDateString())
            ->assertInertia(fn (Assert $page) => $page
                ->where('total', 1)
                ->where('breakdown.0.key', 'recent_event'));

        $this->actingAs($manager)
            ->get('/reports?module=project&from='.now()->subYears(2)->toDateString().'&to='.now()->toDateString())
            ->assertInertia(fn (Assert $page) => $page->where('total', 2));
    }
}
